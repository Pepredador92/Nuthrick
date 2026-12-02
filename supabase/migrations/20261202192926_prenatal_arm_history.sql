-- Keep the manual arm measurements available on each prenatal visit in the same pregnancy.
create or replace function public.load_prenatal_measurements(p_consultation_id uuid)
returns jsonb language sql stable security invoker set search_path = '' as $$
  select jsonb_build_object(
    'records', coalesce((
      select jsonb_agg((to_jsonb(p) - 'professional_id' - 'patient_id' - 'updated_at') || jsonb_build_object(
        'date', (c.consultation_date at time zone patient.timezone)::date, 'weight', weight.value, 'height', height.value,
        'arm_circumference', arm.value
      ) order by c.consultation_date desc, c.id)
      from public.consultation_prenatal_measurements p
      join public.consultations c on c.id = p.consultation_id
      left join public.consultation_measurements weight on weight.consultation_id = c.id
        and weight.professional_id = c.professional_id and weight.measurement_type_id = 'weight' and weight.device_session_id is null
      left join public.consultation_measurements height on height.consultation_id = c.id
        and height.professional_id = c.professional_id and height.measurement_type_id = 'height' and height.device_session_id is null
      left join public.consultation_measurements arm on arm.consultation_id = c.id
        and arm.professional_id = c.professional_id and arm.measurement_type_id = 'relaxed_arm_circumference' and arm.device_session_id is null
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
