-- Synthetic cases only. Run against a migrated local database.
begin;
do $$
declare
  owner_id uuid := gen_random_uuid();
  other_owner uuid := gen_random_uuid();
  patient_id uuid := gen_random_uuid();
  workspace_id uuid := gen_random_uuid();
  original_id uuid := gen_random_uuid();
  revision_id uuid;
  actor jsonb := jsonb_build_object('owner',owner_id,'patientId',patient_id);
  input jsonb := actor || jsonb_build_object('versionId',original_id,'editKey',gen_random_uuid(),
    'days','{"0":"Menú corregido"}'::jsonb,'instructions','Indicación actualizada');
  session_data jsonb := jsonb_build_object('sessionHash',repeat('b',64));
  result jsonb;
begin
  insert into auth.users(id,email) values
    (owner_id,'professional-'||owner_id||'@example.invalid'),
    (other_owner,'other-'||other_owner||'@example.invalid');
  insert into private.professional_access(professional_id,plan_id,status,source)
  select professional,id,'active','manual' from private.plans cross join unnest(array[owner_id,other_owner]) professional
  where code='profesional';
  insert into public.patients(id,professional_id,full_name,email,portal_access_enabled)
  values(patient_id,owner_id,'Paciente de prueba','patient@example.invalid',true);
  insert into public.nutrition_plans(id,patient_id,professional_id,title)
  values(workspace_id,patient_id,owner_id,'Plan del historial');
  insert into public.nutrition_plan_versions(id,plan_id,professional_id,patient_id,version_number,draft_revision,
    snapshot_schema_version,validation_rules_version,content_hash,idempotency_key,snapshot,published_at,published_by)
  values(original_id,workspace_id,owner_id,patient_id,1,1,1,'test',repeat('0',64),gen_random_uuid(),
    '{"plan":{"title":"Plan del historial"},"calendar":[{"day":"mon","assignments":[]}],"prescription":{"target_calories":1800}}',now()-interval '1 day',owner_id);
  update public.nutrition_plans set current_version_id=original_id where id=workspace_id;
  insert into private.patient_portals(patient_id,link_hash,encrypted_link,link_expires_at,recipient_email,shared_plan_id)
  values(patient_id,repeat('a',64),'test-only',now()+interval '1 day','patient@example.invalid',workspace_id);
  insert into private.portal_sessions(token_hash,patient_id,link_hash,email,expires_at)
  values(repeat('b',64),patient_id,repeat('a',64),'patient@example.invalid',now()+interval '1 day');

  if has_function_privilege('authenticated','private.edit_published_patient_plan(public.patients,text,jsonb)','execute')
    or has_function_privilege('anon','public.patient_portal(text,jsonb)','execute') then raise exception 'unexpected_edit_access'; end if;
  set local role service_role;
  if public.patient_portal('revise_plan_version',input||jsonb_build_object('owner',other_owner))->>'error' is distinct from 'portal_unavailable'
    or public.patient_portal('revise_plan_version',input||'{"days":{"8":"Invalid"}}')->>'error' is distinct from 'invalid_input'
    or public.patient_portal('revise_plan_version',session_data)->>'error' is distinct from 'invalid_action'
    then raise exception 'unauthorized_or_invalid_edit_accepted'; end if;
  result := public.patient_portal('revise_plan_version',input);
  revision_id := (result#>>'{version,id}')::uuid;
  if revision_id is null or (result#>>'{version,version_number}')::integer<>2 then raise exception 'revision_not_created'; end if;
  if public.patient_portal('revise_plan_version',input) is distinct from result
    or public.patient_portal('revise_plan_version',input||'{"instructions":"different"}')->>'error' is distinct from 'idempotency_mismatch'
    then raise exception 'edit_retry_not_idempotent'; end if;
  if public.patient_portal('plan',session_data)#>>'{plan,versionNumber}' is distinct from '1'
    or public.patient_portal('plan_version',actor||jsonb_build_object('versionId',original_id))#>'{plan,snapshot,history_edit}' is not null
    then raise exception 'edit_changed_published_original'; end if;
  if public.patient_portal('plan_version',actor||jsonb_build_object('versionId',revision_id))#>>'{plan,snapshot,prescription,target_calories}' is distinct from '1800'
    or public.patient_portal('plan_version',actor||jsonb_build_object('versionId',revision_id))#>>'{plan,snapshot,history_edit,days,0}' is distinct from 'Menú corregido'
    then raise exception 'revision_content_incorrect'; end if;
  if public.patient_portal('share_plan_version',actor||jsonb_build_object('versionId',revision_id))->>'ok' is distinct from 'true'
    or public.patient_portal('plan',session_data)#>>'{plan,snapshot,history_edit,instructions}' is distinct from 'Indicación actualizada'
    then raise exception 'explicit_share_did_not_switch_version'; end if;
  result := public.patient_portal('plan_history',actor);
  if not exists(select 1 from jsonb_array_elements(result->'versions') item
    where item->>'id'=revision_id::text and item->>'is_shared'='true' and item->>'corrected'='true')
    or not exists(select 1 from jsonb_array_elements(result->'versions') item
    where item->>'id'=original_id::text and item->>'is_shared'='false')
    then raise exception 'incorrect_history_flags'; end if;
end $$;
rollback;
