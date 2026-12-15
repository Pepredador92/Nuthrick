begin;
-- No billing contract or temporary grant. Enrollment is opt-in at the server.
create table private.free_access_release (
  singleton boolean primary key default true check(singleton),
  enabled boolean not null default false
);
insert into private.free_access_release default values;
create table private.free_enrollments (
  professional_id uuid primary key references public.professional_profiles(id) on delete cascade,
  starts_at timestamptz not null default now(),
  session_hash text,
  campaign jsonb not null default '{}'
);
alter table private.free_access_release enable row level security;
alter table private.free_enrollments enable row level security;
revoke all on private.free_access_release, private.free_enrollments from public,anon,authenticated,service_role;

-- Not offered as a Stripe product. Explicit allowlist, no future permissions by default.
insert into private.plans(code,name,description,active,internal_only,monthly_price,annual_price)
values('gratis','Nuthrick Gratis','Acceso permanente con 10 pacientes activos.',false,true,0,0);
insert into private.plan_entitlements(plan_id,entitlement_key,value)
select p.id,c.key,case c.key
  when 'patients.limit' then '10'::jsonb
  when 'consultations.monthly_limit' then '"unlimited"'::jsonb
  when 'ai.monthly_credits' then '0'::jsonb
  else 'true'::jsonb end
from private.plans p cross join private.entitlement_catalog c
where p.code='gratis' and c.key in (
  'patients','consultations','consultation_design','diet_workshop','diet_library',
  'public_profile','agenda','patient_superlink','exports','exports.advanced','exports.tex',
  'diet_library.full','patients.limit','consultations.monthly_limit','ai.monthly_credits',
  'ai.recall_24h','ai.pes','ai.diet_draft','ai.credit_purchase','ai.consultation_support','ai.patient_instructions'
);

-- Preserve the existing resolver including explicit holds, overrides and old trials.
do $$
declare
  resolver text:=pg_get_functiondef('private.resolve_effective_entitlements(uuid)'::regprocedure);
  activation text:=pg_get_functiondef('private.activate_registration_trial(text,jsonb)'::regprocedure);
  marker text:='select jsonb_object_agg(c.key,case when allowed';
  existing text:='select * into trial from private.registration_trials t where t.professional_id=owner;';
  signup text:='-- Keep a stable digest';
begin
  if position(marker in resolver)=0 or position(existing in activation)=0 or position(signup in activation)=0 then
    raise exception 'unexpected_free_access_base';
  end if;
  execute replace(resolver,marker,$patch$
  if a.professional_id is null and g.id is null and
     exists(select 1 from private.free_enrollments where professional_id=p_owner) then
    select p.id,f.starts_at into pid,start_time from private.plans p
      cross join private.free_enrollments f where p.code='gratis' and f.professional_id=p_owner;
    st:='active'; arrangement:='free'; allowed:=true;
  end if;
  select jsonb_object_agg(c.key,case when allowed$patch$);
  activation:=replace(activation,existing,$patch$
  if exists(select 1 from private.free_enrollments where professional_id=owner) then
    if private.resolve_effective_entitlements(owner)->>'arrangement'<>'free' then
      return '{"state":"ineligible"}';
    end if;
    return jsonb_build_object('state','existing','access','free','starts_at',
      (select starts_at from private.free_enrollments where professional_id=owner));
  end if;
  $patch$||existing);
  -- Already under the registration lock, after verified identity and eligibility checks.
  execute replace(activation,signup,$patch$
  if exists(select 1 from private.free_access_release where enabled) then
    insert into private.free_enrollments(professional_id,session_hash,campaign)
    values(owner,case when p_session_id ~ '^[a-f0-9]{32}$' then encode(extensions.digest(p_session_id,'sha256'),'hex') end,
      coalesce((select jsonb_object_agg(k,v) from jsonb_each_text(
        case when jsonb_typeof(p_campaign)='object' and octet_length(p_campaign::text)<=640 then p_campaign else '{}'::jsonb end
      ) f(k,v) where k in ('source','campaign','ad','creative') and v ~ '^[a-zA-Z0-9_-]{1,72}$'),'{}'));
    update public.professional_profiles set onboarding_completed=true,is_public=false where id=owner and not onboarding_completed;
    return jsonb_build_object('state','activated','access','free','starts_at',start_time);
  end if;
  $patch$||signup);
end $$;

create function private.free_patient_activity_guard()
returns trigger language plpgsql security definer set search_path='' as $$
begin
  if new.patient_id is not null
    and exists(select 1 from private.free_enrollments where professional_id=new.professional_id)
    and private.resolve_effective_entitlements(new.professional_id)->>'arrangement'='free' then
    perform 1 from public.patients where id=new.patient_id and professional_id=new.professional_id
      and status='active' and archived_at is null and deleted_at is null for share;
    if not found then raise exception 'patient_reactivation_required' using errcode='42501'; end if;
  end if;
  return new;
end $$;
revoke all on function private.free_patient_activity_guard() from public,anon,authenticated,service_role;
create trigger free_active_patient before insert or update of patient_id on public.consultations
for each row execute function private.free_patient_activity_guard();
create trigger free_active_patient before insert or update of patient_id on public.nutrition_plans
for each row execute function private.free_patient_activity_guard();
create trigger free_active_patient before insert or update of patient_id on public.agenda_entries
for each row execute function private.free_patient_activity_guard();
create trigger free_active_patient before insert or update of patient_id on private.ai_generations
for each row execute function private.free_patient_activity_guard();
commit;
