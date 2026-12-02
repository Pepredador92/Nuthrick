create table public.prenatal_weekly_weights (
  professional_id uuid not null,
  patient_id uuid not null,
  pregnancy_id uuid not null,
  gestation_days smallint not null check (gestation_days between 7 and 307),
  days_known boolean not null,
  weight numeric not null check (weight between 0.1 and 1000),
  primary key (professional_id, patient_id, pregnancy_id, gestation_days),
  foreign key (professional_id, patient_id)
    references public.patients (professional_id, id) on delete cascade,
  check (days_known or gestation_days % 7 = 0)
);

alter table public.prenatal_weekly_weights enable row level security;
revoke all on public.prenatal_weekly_weights from public, anon, authenticated;
grant select on public.prenatal_weekly_weights to authenticated;
create policy prenatal_weekly_weights_read on public.prenatal_weekly_weights for select to authenticated
  using (professional_id = (select auth.uid()) and (select private.my_read_feature('consultations')) and exists (
    select 1 from public.consultation_prenatal_measurements p
    join public.consultations c on c.id = p.consultation_id
    join public.patients patient on patient.id = p.patient_id and patient.professional_id = p.professional_id
    where p.professional_id = prenatal_weekly_weights.professional_id and p.patient_id = prenatal_weekly_weights.patient_id
      and p.pregnancy_id = prenatal_weekly_weights.pregnancy_id and patient.deleted_at is null
      and c.deleted_at is null and c.status in ('draft', 'completed')
  ));

update public.measurement_types
set name = 'Pesos por semana de gestación', display_name = 'Pesos por semana de gestación', clinical_name = 'Pesos por semana de gestación',
  description = 'Registra pesos del mismo embarazo por semana y, si se conocen, días adicionales.'
where id = 'prenatal_previous_weight';

create or replace function public.load_prenatal_measurements(p_consultation_id uuid)
returns jsonb language sql stable security invoker set search_path = '' as $$
  select jsonb_build_object(
    'records', coalesce((
      select jsonb_agg((to_jsonb(p) - 'professional_id' - 'patient_id' - 'updated_at') || jsonb_build_object(
        'date', (c.consultation_date at time zone patient.timezone)::date, 'weight', weight.value, 'height', height.value
      ) order by c.consultation_date desc, c.id)
      from public.consultation_prenatal_measurements p
      join public.consultations c on c.id = p.consultation_id
      left join public.consultation_measurements weight on weight.consultation_id = c.id
        and weight.professional_id = c.professional_id and weight.measurement_type_id = 'weight' and weight.device_session_id is null
      left join public.consultation_measurements height on height.consultation_id = c.id
        and height.professional_id = c.professional_id and height.measurement_type_id = 'height' and height.device_session_id is null
      where p.professional_id = target.professional_id and p.patient_id = target.patient_id
        and c.deleted_at is null and c.status in ('draft', 'completed')
    ), '[]'::jsonb),
    'measurements', coalesce((
      select jsonb_object_agg(m.measurement_type_id, m.value)
      from public.consultation_measurements m
      where m.consultation_id = target.id and m.professional_id = target.professional_id and m.device_session_id is null
        and m.measurement_type_id in ('weight', 'height', 'relaxed_arm_circumference', 'systolic_blood_pressure', 'diastolic_blood_pressure')
    ), '{}'::jsonb),
    'weekly_weights', coalesce((
      select jsonb_agg(to_jsonb(w) - 'professional_id' - 'patient_id' order by w.pregnancy_id, w.gestation_days)
      from public.prenatal_weekly_weights w
      where w.professional_id = target.professional_id and w.patient_id = target.patient_id
    ), '[]'::jsonb)
  )
  from public.consultations target
  join public.patients patient on patient.id = target.patient_id and patient.professional_id = target.professional_id
  where target.id = p_consultation_id and target.professional_id = (select auth.uid()) and target.deleted_at is null;
$$;

-- This function has the only write access to the history. Its public wrapper also saves the visit in the same transaction.
create function private.replace_prenatal_weekly_weights(p_consultation_id uuid, p_expected jsonb, p_weights jsonb)
returns void language plpgsql security definer set search_path = '' as $$
declare
  episode public.consultation_prenatal_measurements;
  stored jsonb;
begin
  select p.* into episode from public.consultation_prenatal_measurements p
  join public.consultations c on c.id = p.consultation_id
  join public.patients patient on patient.id = p.patient_id and patient.professional_id = p.professional_id
  where p.consultation_id = p_consultation_id and p.professional_id = (select auth.uid())
    and private.my_feature('consultations') and c.status = 'draft' and c.deleted_at is null and patient.deleted_at is null
  for update of c;
  if not found then raise insufficient_privilege using message = 'Prenatal workspace unavailable'; end if;

  if jsonb_typeof(p_expected) is distinct from 'array' or jsonb_typeof(p_weights) is distinct from 'array' then
    raise check_violation using message = 'Invalid prenatal weight history';
  end if;
  if jsonb_array_length(p_expected) > 301 or jsonb_array_length(p_weights) > 301 then
    raise check_violation using message = 'Invalid prenatal weight history';
  end if;
  if exists (
    select 1 from jsonb_array_elements(p_weights) entry
    where jsonb_typeof(entry) is distinct from 'object'
      or jsonb_typeof(entry->'gestation_days') is distinct from 'number'
      or jsonb_typeof(entry->'days_known') is distinct from 'boolean'
      or jsonb_typeof(entry->'weight') is distinct from 'number'
      or (entry->>'gestation_days') !~ '^[0-9]{1,3}$'
  ) then raise check_violation using message = 'Invalid prenatal weight history'; end if;

  perform pg_advisory_xact_lock(hashtextextended(episode.pregnancy_id::text, 0));
  select coalesce(jsonb_agg(to_jsonb(w) - 'professional_id' - 'patient_id' - 'pregnancy_id' order by w.gestation_days), '[]'::jsonb)
  into stored from public.prenatal_weekly_weights w
  where w.professional_id = episode.professional_id and w.patient_id = episode.patient_id and w.pregnancy_id = episode.pregnancy_id;
  if stored = p_weights then return; end if;
  if stored <> p_expected then raise serialization_failure using message = 'Prenatal weight history changed'; end if;
  if exists (
    select 1 from jsonb_array_elements(p_weights) entry
    where (entry->>'gestation_days')::smallint > episode.gestation_days and not stored @> jsonb_build_array(entry)
  ) then raise check_violation using message = 'Weight must correspond to the current or an earlier gestational age'; end if;

  delete from public.prenatal_weekly_weights w
  where w.professional_id = episode.professional_id and w.patient_id = episode.patient_id and w.pregnancy_id = episode.pregnancy_id
    and not exists (select 1 from jsonb_to_recordset(p_weights) entry(gestation_days smallint) where entry.gestation_days = w.gestation_days);

  insert into public.prenatal_weekly_weights (professional_id, patient_id, pregnancy_id, gestation_days, days_known, weight)
  select episode.professional_id, episode.patient_id, episode.pregnancy_id, entry.gestation_days, entry.days_known, entry.weight
  from jsonb_to_recordset(p_weights) entry(gestation_days smallint, days_known boolean, weight numeric)
  on conflict (professional_id, patient_id, pregnancy_id, gestation_days) do update
  set days_known = excluded.days_known, weight = excluded.weight;
end;
$$;
revoke all on function private.replace_prenatal_weekly_weights(uuid, jsonb, jsonb) from public, anon, authenticated;
grant execute on function private.replace_prenatal_weekly_weights(uuid, jsonb, jsonb) to authenticated;

create function public.save_prenatal_measurements_with_weights(
  p_consultation_id uuid, p_pregnancy_id uuid, p_context jsonb, p_measurements jsonb, p_expected jsonb, p_weights jsonb
) returns jsonb language plpgsql security invoker set search_path = '' as $$
begin
  perform public.save_prenatal_measurements(p_consultation_id, p_pregnancy_id, p_context, p_measurements);
  perform private.replace_prenatal_weekly_weights(p_consultation_id, p_expected, p_weights);
  return public.load_prenatal_measurements(p_consultation_id);
end;
$$;
revoke all on function public.save_prenatal_measurements_with_weights(uuid, uuid, jsonb, jsonb, jsonb, jsonb) from public, anon;
grant execute on function public.save_prenatal_measurements_with_weights(uuid, uuid, jsonb, jsonb, jsonb, jsonb) to authenticated;
