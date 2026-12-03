-- The portal has already authenticated the owner and locked the patient and portal rows.
grant insert (plan_id,professional_id,patient_id,consultation_id,version_number,draft_revision,
  snapshot_schema_version,validation_rules_version,content_hash,idempotency_key,snapshot,published_by)
on public.nutrition_plan_versions to service_role;

create function private.edit_published_patient_plan(patient public.patients, action text, input jsonb)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare
  source public.nutrition_plan_versions;
  workspace public.nutrition_plans;
  saved public.nutrition_plan_versions;
  next_snapshot jsonb;
  next_number integer;
  days jsonb := input->'days';
  original_days jsonb;
  day_count integer;
  edit_key uuid;
begin
  select * into source from public.nutrition_plan_versions
  where id=(input->>'versionId')::uuid and professional_id=patient.professional_id
    and patient_id=patient.id and retired_at is null;
  if not found then return '{"error":"invalid_plan"}'; end if;

  -- The Workshop uses the same plan lock when allocating a version number.
  select * into workspace from public.nutrition_plans
  where id=source.plan_id and professional_id=patient.professional_id and patient_id=patient.id
    and deleted_at is null and status<>'archived' for update;
  if not found then return '{"error":"invalid_plan"}'; end if;
  if not exists(select 1 from public.nutrition_plan_versions where id=source.id and retired_at is null) then
    return '{"error":"invalid_plan"}';
  end if;

  if action='share_plan_version' then
    if jsonb_typeof(source.snapshot->'history_edit') is distinct from 'object' then return '{"error":"invalid_plan"}'; end if;
    if not coalesce(patient.portal_access_enabled,false) or not exists(
      select 1 from private.patient_portals
      where patient_id=patient.id and link_hash is not null
        and recipient_email=nullif(lower(btrim(patient.email)),'')
    ) then return '{"error":"plan_link_inactive"}'; end if;

    -- Only an explicit share switches the version visible through the existing link.
    update public.nutrition_plans set current_version_id=source.id where id=workspace.id;
    update private.patient_portals set shared_plan_id=workspace.id where patient_id=patient.id;
    return '{"ok":true}';
  end if;

  perform private.require_entitlement(patient.professional_id,'diet_workshop');
  edit_key := (input->>'editKey')::uuid;
  if edit_key is null or jsonb_typeof(days) is distinct from 'object'
    or jsonb_typeof(input->'instructions') is distinct from 'string'
    or char_length(input->>'instructions')>12000 then return '{"error":"invalid_input"}'; end if;
  original_days := coalesce(nullif(source.snapshot#>'{text_diet,diets}','null'::jsonb),source.snapshot->'calendar','[]'::jsonb);
  day_count := jsonb_array_length(original_days);
  if exists(select 1 from jsonb_each(days) as entry(key,value) where
    not (case when key ~ '^[0-6]$' then key::integer<day_count else false end)
    or jsonb_typeof(value)<>'string' or btrim(value#>>'{}',' '||chr(9)||chr(10)||chr(13))=''
    or char_length(value#>>'{}')>12000) then return '{"error":"invalid_input"}'; end if;

  next_snapshot := source.snapshot || jsonb_build_object('history_edit',jsonb_build_object(
    'source_version_id',source.id,
    'clinical_reference_at',coalesce(source.snapshot#>>'{history_edit,clinical_reference_at}',to_jsonb(source.published_at)#>>'{}'),
    'instructions',input->>'instructions',
    'days',coalesce(source.snapshot#>'{history_edit,days}','{}'::jsonb) || days
  ));
  select * into saved from public.nutrition_plan_versions where plan_id=workspace.id and idempotency_key=edit_key;
  if found then
    if saved.snapshot<>next_snapshot then return '{"error":"idempotency_mismatch"}'; end if;
    if saved.retired_at is not null then return '{"error":"invalid_plan"}'; end if;
  else
    select coalesce(max(version_number),0)+1 into next_number from public.nutrition_plan_versions where plan_id=workspace.id;
    insert into public.nutrition_plan_versions (
      plan_id,professional_id,patient_id,consultation_id,version_number,draft_revision,
      snapshot_schema_version,validation_rules_version,content_hash,idempotency_key,snapshot,published_by
    ) values (
      workspace.id,patient.professional_id,patient.id,source.consultation_id,next_number,source.draft_revision,
      source.snapshot_schema_version,source.validation_rules_version,
      encode(extensions.digest(next_snapshot::text,'sha256'),'hex'),edit_key,next_snapshot,patient.professional_id
    ) returning * into saved;
  end if;
  return jsonb_build_object('version',jsonb_build_object(
    'id',saved.id,'title',saved.snapshot#>>'{plan,title}','version_number',saved.version_number,
    'published_at',saved.published_at,'corrected',true,
    'is_shared',workspace.current_version_id=saved.id and exists(
      select 1 from private.patient_portals where patient_id=patient.id and shared_plan_id=workspace.id
    )
  ));
end;
$$;
revoke all on function private.edit_published_patient_plan(public.patients,text,jsonb) from public,anon,authenticated;
grant execute on function private.edit_published_patient_plan(public.patients,text,jsonb) to service_role;

do $migration$
declare
  definition text := pg_get_functiondef('public.patient_portal(text,jsonb)'::regprocedure);
  actions_marker text := 'if p_action=''clinical_candidates'' and actor=''professional'' then';
  history_marker text := 'v.id, v.snapshot->''plan''->>''title'' title,v.version_number,v.published_at';
begin
  if position(actions_marker in definition)=0 or position(history_marker in definition)=0 then
    raise exception 'Expected plan history actions and projection in patient_portal';
  end if;
  definition := replace(definition,actions_marker,$actions$
  if p_action in ('revise_plan_version','share_plan_version') then
    if actor<>'professional' then return '{"error":"invalid_action"}'; end if;
    return private.edit_published_patient_plan(p,p_action,p_data);
  end if;
  if p_action='clinical_candidates' and actor='professional' then
  $actions$);
  definition := replace(definition,history_marker,$history$
    v.id, v.snapshot->'plan'->>'title' title,v.version_number,v.published_at,
    v.snapshot ? 'history_edit' corrected,
    coalesce(p.portal_access_enabled and space.shared_plan_id=np.id and np.current_version_id=v.id,false) is_shared
  $history$);
  execute definition;
end;
$migration$;
