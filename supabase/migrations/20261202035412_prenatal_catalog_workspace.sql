insert into public.measurement_types (
  id, code, name, display_name, clinical_name, category, subcategory, unit, data_type,
  min_value, max_value, decimal_places, description, synonyms, display_order, choice_options
) values
  ('prenatal_weeks', 'prenatal_weeks', 'Semanas de gestación', 'Semanas de gestación', 'Semanas de gestación',
   'clinical', 'prenatal', 'sem', 'number', 1, 43, 0, 'Semanas completas de gestación en la consulta.', array['edad gestacional', 'embarazo'], 94, '[]'),
  ('prenatal_days', 'prenatal_days', 'Días adicionales de gestación', 'Días adicionales de gestación', 'Días adicionales de gestación',
   'clinical', 'prenatal', 'días', 'number', 0, 6, 0, 'Días adicionales a las semanas completas.', array['edad gestacional', 'embarazo'], 95, '[]'),
  ('prenatal_type', 'prenatal_type', 'Tipo de embarazo', 'Tipo de embarazo', 'Tipo de embarazo',
   'clinical', 'prenatal', null, 'choice', 0, 1, 0, 'Embarazo único o múltiple para seleccionar la referencia.', array['gestación', 'gemelar'], 96, '["Único","Múltiple"]'),
  ('prenatal_weight_kg', 'prenatal_weight_kg', 'Peso pregestacional', 'Peso pregestacional', 'Peso pregestacional',
   'clinical', 'prenatal', 'kg', 'number', 0.1, 1000, 2, 'Peso antes del embarazo. Sirve de referencia para el IMC y la ganancia.', array['peso inicial', 'embarazo'], 97, '[]'),
  ('prenatal_weight_source', 'prenatal_weight_source', 'Origen del peso pregestacional', 'Origen del peso pregestacional', 'Origen del peso pregestacional',
   'clinical', 'prenatal', null, 'choice', 0, 1, 0, 'Identifica si fue registrado, referido o estimado.', array['procedencia', 'embarazo'], 98,
   '["Registro previo","Referido por la paciente","Estimado a partir de un registro temprano","Origen sin verificar"]'),
  ('prenatal_previous_weight', 'prenatal_previous_weight', 'Peso anterior del mismo embarazo', 'Peso anterior del mismo embarazo', 'Peso anterior del mismo embarazo',
   'clinical', 'prenatal', 'kg', 'number', 0.1, 1000, 2, 'Peso anterior con su fecha para completar la evolución de este embarazo.', array['peso previo', 'seguimiento gestacional'], 99, '[]'),
  ('physical_activity_level', 'physical_activity_level', 'Actividad física habitual', 'Actividad física habitual', 'Nivel de actividad física habitual',
   'clinical', 'generales', null, 'choice', 0, 1, 0, 'Nivel de movimiento habitual durante el día.', array['actividad', 'ejercicio'], 117, '["Inactiva","Poco activa","Activa","Muy activa"]'),
  ('presence_of_edema', 'presence_of_edema', 'Edema', 'Edema', 'Presencia de edema',
   'clinical', 'generales', null, 'choice', 0, 1, 0, 'Presencia o ausencia de edema observada en consulta.', array['hinchazón', 'líquidos'], 118, '["Presente","Ausente"]')
on conflict (id) do nothing;

alter table public.consultations
  add column prenatal_workspace_ids text[],
  add constraint consultations_prenatal_workspace_size check (cardinality(prenatal_workspace_ids) <= 20);

create function public.save_prenatal_workspace(p_consultation_id uuid, p_measurement_type_ids text[])
returns text[] language plpgsql security invoker set search_path = '' as $$
declare
  saved_ids text[];
begin
  if p_measurement_type_ids is null or cardinality(p_measurement_type_ids) > 20
    or cardinality(p_measurement_type_ids) <> (select count(distinct id) from unnest(p_measurement_type_ids) selected(id))
    or exists (
      select 1 from unnest(p_measurement_type_ids) selected(id)
      where not exists (
        select 1 from public.measurement_types catalog where catalog.id = selected.id and catalog.is_active
        and (catalog.subcategory = 'prenatal' or catalog.code in (
          'weight', 'height', 'physical_activity_level', 'presence_of_edema', 'relaxed_arm_circumference',
          'systolic_blood_pressure', 'diastolic_blood_pressure'
        ))
      )
    ) then
    raise check_violation using message = 'Invalid prenatal workspace';
  end if;

  update public.consultations
  set prenatal_workspace_ids = p_measurement_type_ids
  where id = p_consultation_id and professional_id = (select auth.uid())
    and status = 'draft' and deleted_at is null
  returning prenatal_workspace_ids into saved_ids;
  if not found then
    raise insufficient_privilege using message = 'Prenatal workspace unavailable';
  end if;
  return saved_ids;
end;
$$;

revoke all on function public.save_prenatal_workspace(uuid, text[]) from public, anon;
grant execute on function public.save_prenatal_workspace(uuid, text[]) to authenticated;

-- Only the personal prenatal interview gets the optional activity question.
with added_activity as (
  insert into public.consultation_template_questions (
    section_id, question_key, label, help_text, question_type, response_area, is_required, display_order, configuration
  )
  select section.id, 'prenatal_activity', '¿Cuál es tu nivel de actividad física habitual?',
    'Considera el movimiento de todo el día, incluido el trabajo, los traslados y el ejercicio.',
    'select', 'patient_reported', false,
    (select coalesce(max(q.display_order), -1) + 1 from public.consultation_template_questions q where q.section_id = section.id),
    '{"options":["Inactiva","Poco activa","Activa","Muy activa"]}'
  from public.consultation_templates template
  join public.consultation_template_sections section on section.template_id = template.id
  where template.template_key = 'personal-initial-prenatal-10-56a02bbb' and not template.is_system
    and section.section_key = 'health_history' and section.is_active
    and not exists (
      select 1 from public.consultation_template_questions q
      join public.consultation_template_sections s on s.id = q.section_id
      where s.template_id = template.id and q.is_active
        and q.question_key in ('prenatal_activity', 'physical_activity_level')
    )
  returning section_id
)
update public.consultation_templates template set version = template.version + 1
from public.consultation_template_sections section
join added_activity on added_activity.section_id = section.id
where template.id = section.template_id;
