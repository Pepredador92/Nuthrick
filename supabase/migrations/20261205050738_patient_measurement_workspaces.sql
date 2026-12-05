begin;

create table public.patient_measurement_workspaces (
  patient_id uuid primary key,
  professional_id uuid not null default auth.uid(),
  profile text not null check (profile in ('prenatal','weight','sport','glp1','chronic','geriatric','pediatric','oncology','neurological')),
  measurement_ids text[] not null check (cardinality(measurement_ids) <= 100 and array_position(measurement_ids, null) is null),
  foreign key (professional_id, patient_id) references public.patients(professional_id, id) on delete cascade
);
alter table public.patient_measurement_workspaces enable row level security;
revoke all on public.patient_measurement_workspaces from public, anon, authenticated;
grant select, insert, update on public.patient_measurement_workspaces to authenticated;
create policy patient_measurement_workspace_owner on public.patient_measurement_workspaces
  for all to authenticated using ((select auth.uid()) = professional_id)
  with check ((select auth.uid()) = professional_id);

insert into public.measurement_types
  (id, code, name, display_name, category, subcategory, unit, data_type, min_value, max_value, decimal_places, is_active)
select code, code, label, label, 'clinical', section, unit, kind, minimum, maximum, decimals, true
from (values
  ('grip_right_kg','Fuerza de prensión derecha','functional','kg','number',0,150,1),
  ('grip_left_kg','Fuerza de prensión izquierda','functional','kg','number',0,150,1),
  ('walk_distance_m','Distancia de la prueba de marcha','functional','m','number',0.01,1000,2),
  ('walk_seconds','Tiempo de la prueba de marcha','functional','s','number',0.01,3600,2),
  ('chair_rise_seconds','Tiempo en la prueba de levantarse de la silla','functional','s','number',0.01,3600,2),
  ('recumbent_length_cm','Longitud acostada','pediatric','cm','number',20,150,1),
  ('birth_weight_kg','Peso al nacer','pediatric','kg','number',0.1,15,2),
  ('birth_length_cm','Longitud al nacer','pediatric','cm','number',15,100,1),
  ('knee_height_cm','Altura de rodilla','clinical_additional','cm','number',5,120,1),
  ('ulna_length_cm','Longitud cubital','clinical_additional','cm','number',5,75,1),
  ('edema_present','Edema observado','clinical_additional',null,'boolean',0,1,0),
  ('ascites_present','Ascitis observada','clinical_additional',null,'boolean',0,1,0)
) as fields(code,label,section,unit,kind,minimum,maximum,decimals)
on conflict (id) do nothing;

commit;
