create function public.save_prenatal_supplementary_measurements(p_consultation_id uuid, p_values jsonb)
returns void language plpgsql security invoker set search_path = '' as $$
declare
  visit public.consultations;
  item record;
begin
  if p_values is null or jsonb_typeof(p_values) <> 'object' then
    raise check_violation using message = 'Invalid supplementary measurements';
  end if;

  select * into visit from public.consultations where id = p_consultation_id
    and professional_id = (select auth.uid()) and status = 'draft' and deleted_at is null
    for update;
  if not found then raise insufficient_privilege using message = 'Consultation unavailable'; end if;

  for item in select key, value from jsonb_each(p_values) loop
    if not exists (
      select 1 from public.patient_measurement_workspaces w
      join public.measurement_types m on m.id = item.key and m.id = any(w.measurement_ids)
      where w.patient_id = visit.patient_id and w.profile = 'prenatal' and m.is_active
        and m.category not in ('laboratory','bioimpedance') and m.subcategory <> 'prenatal'
        and m.code not in ('weight','height','physical_activity_level','presence_of_edema',
          'relaxed_arm_circumference','systolic_blood_pressure','diastolic_blood_pressure')
    ) then raise check_violation using message = 'Measurement unavailable in this workspace'; end if;

    if item.value = 'null'::jsonb then
      delete from public.consultation_measurements where consultation_id = visit.id
        and professional_id = visit.professional_id and measurement_type_id = item.key and device_session_id is null;
    else
      insert into public.consultation_measurements
        (professional_id,patient_id,consultation_id,measurement_type_id,value,unit,data_type,measured_at,device_session_id)
      select visit.professional_id,visit.patient_id,visit.id,m.id,item.value,m.unit,m.data_type,visit.consultation_date,null
      from public.measurement_types m where m.id = item.key
      on conflict (professional_id,consultation_id,measurement_type_id) where device_session_id is null
      do update set value=excluded.value, unit=excluded.unit, data_type=excluded.data_type,
        measured_at=excluded.measured_at, updated_at=now();
    end if;
  end loop;
end;
$$;
revoke all on function public.save_prenatal_supplementary_measurements(uuid,jsonb) from public, anon, authenticated;
grant execute on function public.save_prenatal_supplementary_measurements(uuid,jsonb) to authenticated;
