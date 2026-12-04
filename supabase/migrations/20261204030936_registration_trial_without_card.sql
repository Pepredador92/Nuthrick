begin;

create table private.registration_trial_release (
  id boolean primary key default true check (id),
  launched_at timestamptz not null default now()
);
insert into private.registration_trial_release default values;
alter table private.registration_trial_release enable row level security;
revoke all on private.registration_trial_release from public, anon, authenticated, service_role;

-- An optional welcome email can be disabled without preventing Auth from
-- creating its professional profile. Verification emails use Supabase Auth.
create or replace function private.professional_welcome_email_trigger()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if exists(select 1 from private.transactional_email_templates where key='welcome' and active) then
    perform private.enqueue_transactional_email('welcome:'||new.id::text,new.id,'welcome','{"mode":"live"}');
  end if;
  return new;
end $$;

-- The historical funnel assumes that plan selection precedes account creation.
do $$
declare definition text; marker text := 'from events where kind = ''landing'' group by session_hash';
begin
  definition := pg_get_functiondef('private.admin_registration_journey(integer,integer)'::regprocedure);
  if position(marker in definition)=0 then raise exception 'registration_trial_funnel_patch_missing'; end if;
  execute replace(definition,marker,$patch$
    from events where kind = 'landing'
      and occurred_at < (select launched_at from private.registration_trial_release where id)
    group by session_hash
  $patch$);
end $$;

create table private.registration_trials (
  id uuid primary key references private.access_grants(id) on delete restrict,
  professional_id uuid not null unique references public.professional_profiles(id) on delete restrict,
  email_digest text not null unique,
  starts_at timestamptz not null,
  ends_at timestamptz not null check (ends_at > starts_at),
  credits numeric not null check (credits >= 0),
  session_hash text,
  campaign jsonb not null default '{}'::jsonb,
  first_started_at timestamptz,
  first_completed_at timestamptz
);
create index registration_trials_starts_at on private.registration_trials(starts_at);
alter table private.registration_trials enable row level security;
revoke all on private.registration_trials from public, anon, authenticated, service_role;

create table private.registration_trial_activity (
  professional_id uuid references private.registration_trials(professional_id) on delete cascade,
  activity_day date,
  primary key (professional_id, activity_day)
);
create index registration_trial_activity_day on private.registration_trial_activity(activity_day);
alter table private.registration_trial_activity enable row level security;
revoke all on private.registration_trial_activity from public, anon, authenticated, service_role;

-- Use the standard access resolver for all write and read gates. A later paid
-- or administrative grant takes precedence over the welcome trial.
do $$
declare definition text; marker text := 'cap:=vals->''patients.limit'';';
begin
  definition := pg_get_functiondef('private.resolve_effective_entitlements(uuid)'::regprocedure);
  if position(marker in definition) = 0 then raise exception 'registration_trial_access_patch_missing'; end if;
  definition := replace(definition,marker,$patch$
  if a.professional_id is null and arrangement = 'courtesy'
     and exists(select 1 from private.registration_trials t where t.id = g.id) then
    arrangement := 'registration_trial';
  elsif a.professional_id is null and g.id is null then
    select v.plan_id, t.starts_at, t.ends_at into pid, start_time, end_time
    from private.registration_trials t join private.access_grants v on v.id = t.id
    where t.professional_id = p_owner and t.ends_at <= now() and v.revoked_at is null;
    if found then
      st := 'expired'; allowed := true; read_only := true; arrangement := 'registration_trial_expired';
      select jsonb_object_agg(c.key, case
        when c.key in ('patients','patients.limit','consultations','consultation_design','diet_workshop','exports','exports.advanced')
          then coalesce(pe.value,case when c.value_type='boolean' then 'false'::jsonb else '0'::jsonb end)
        when c.value_type='boolean' then 'false'::jsonb else '0'::jsonb end),
        jsonb_object_agg(c.key,'registration_trial_expired'::text)
      into vals,sources from private.entitlement_catalog c
      left join private.plan_entitlements pe on pe.plan_id=pid and pe.entitlement_key=c.key;
    end if;
  end if;
  cap:=vals->'patients.limit';$patch$);
  execute definition;
end $$;

create function private.guard_expired_trial_publication()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.is_public and not old.is_public
    and private.resolve_effective_entitlements(new.id)->>'arrangement'='registration_trial_expired' then
    raise exception 'account_read_only' using errcode='42501';
  end if;
  return new;
end $$;
revoke all on function private.guard_expired_trial_publication() from public,anon,authenticated,service_role;
create trigger registration_trial_profile_publication before update of is_public on public.professional_profiles
for each row execute function private.guard_expired_trial_publication();

create function private.activate_registration_trial(p_session_id text, p_campaign jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  owner uuid := auth.uid();
  identity_email text;
  v_email_digest text;
  access_arrangement text;
  credit_amount numeric;
  plan uuid;
  trial private.registration_trials;
  grant_id uuid := gen_random_uuid();
  start_time timestamptz := now();
  end_time timestamptz := start_time + interval '720 hours';
begin
  select lower(btrim(u.email)) into identity_email from auth.users u
  where u.id=owner and u.email_confirmed_at is not null and not coalesce(u.is_anonymous,false)
    and (u.banned_until is null or u.banned_until <= now());
  if identity_email is null or identity_email='' then raise exception 'registration_not_verified' using errcode='42501'; end if;
  if private.is_simulation(owner) then return '{"state":"ineligible"}'; end if;

  -- Share the lock with Checkout's final database checks and serialize retries.
  perform pg_advisory_xact_lock(hashtextextended('registration-trial:'||owner::text,0));
  perform 1 from public.professional_profiles where id=owner for update;
  if not found then raise exception 'registration_profile_pending'; end if;
  select * into trial from private.registration_trials t where t.professional_id=owner;
  if found then
    access_arrangement := private.resolve_effective_entitlements(owner)->>'arrangement';
    return jsonb_build_object(
      'state',case access_arrangement when 'registration_trial' then 'existing'
        when 'registration_trial_expired' then 'expired' else 'ineligible' end,
      'starts_at',trial.starts_at,'ends_at',trial.ends_at
    );
  end if;
  if exists(select 1 from private.platform_admins where user_id=owner)
    or exists(select 1 from private.professional_access where professional_id=owner)
    or exists(select 1 from private.access_grants where professional_id=owner)
    or exists(select 1 from private.access_code_redemptions where professional_id=owner)
    or exists(select 1 from private.billing_subscriptions where professional_id=owner)
    or exists(select 1 from private.billing_checkout_intents where professional_id=owner and state in ('reserved','open'))
    or exists(select 1 from private.billing_test_accounts where professional_id=owner)
    or exists(select 1 from private.ai_credit_ledger where professional_id=owner and type='PLAN_ALLOCATION') then
    return '{"state":"ineligible"}';
  end if;

  -- Keep a stable digest of the verified mailbox to reject a repeated welcome
  -- grant after an identity is replaced. Raw email is never stored here.
  if identity_email ~ '@(gmail[.]com|googlemail[.]com)$' then
    identity_email := replace(split_part(split_part(identity_email,'@',1),'+',1),'.','') || '@gmail.com';
  end if;
  v_email_digest := encode(extensions.digest('nuthrick:registration-trial:' || identity_email,'sha256'),'hex');
  perform pg_advisory_xact_lock(hashtextextended('registration-mailbox:'||v_email_digest,0));
  if exists(select 1 from private.registration_trials t where t.email_digest=v_email_digest) then
    return '{"state":"ineligible"}';
  end if;

  select p.id, (e.value #>> '{}')::numeric into plan, credit_amount from private.plans p
  left join private.plan_entitlements e on e.plan_id=p.id and e.entitlement_key='ai.monthly_credits'
  where p.code='profesional' and p.active and not p.internal_only;
  if plan is null then raise exception 'registration_trial_not_configured'; end if;
  credit_amount := coalesce(credit_amount,0);

  insert into private.access_grants(id,professional_id,plan_id,starts_at,ends_at,grant_kind)
  values(grant_id,owner,plan,start_time,end_time,'courtesy');
  insert into private.registration_trials(id,professional_id,email_digest,starts_at,ends_at,credits,session_hash,campaign)
  values(grant_id,owner,v_email_digest,start_time,end_time,credit_amount,
    case when p_session_id ~ '^[a-f0-9]{32}$' then encode(extensions.digest(p_session_id,'sha256'),'hex') end,
    coalesce((select jsonb_object_agg(k,v) from jsonb_each_text(case when jsonb_typeof(p_campaign)='object' and octet_length(p_campaign::text)<=640 then p_campaign else '{}'::jsonb end) f(k,v)
      where k in ('source','campaign','ad','creative') and v ~ '^[a-zA-Z0-9_-]{1,72}$'),'{}'::jsonb));
  if credit_amount>0 then
    perform private.grant_credits_for_period(owner,grant_id,'PLAN_ALLOCATION',credit_amount,start_time,end_time,start_time);
  end if;
  -- This flag records workspace readiness. Profile fields and publication are
  -- edited separately, and the trial never changes the public profile setting.
  update public.professional_profiles set onboarding_completed=true,is_public=false where id=owner and not onboarding_completed;
  return jsonb_build_object('state','activated','starts_at',start_time,'ends_at',end_time);
end $$;
revoke all on function private.activate_registration_trial(text,jsonb) from public,anon,authenticated,service_role;
grant execute on function private.activate_registration_trial(text,jsonb) to authenticated;
create function public.activate_registration_trial(p_session_id text default null, p_campaign jsonb default '{}'::jsonb)
returns jsonb language sql security invoker set search_path = '' as $$
  select private.activate_registration_trial(p_session_id,p_campaign)
$$;
revoke all on function public.activate_registration_trial(text,jsonb) from public,anon,authenticated,service_role;
grant execute on function public.activate_registration_trial(text,jsonb) to authenticated;

-- From launch onward regular paid Checkout does not offer a second free period.
-- A 30-day session previously issued by Stripe can still be resumed.
do $$
declare definition text; marker text := 'and p_mode in (''test'',''live'')';
begin
  definition := pg_get_functiondef('private.welcome_trial_eligible(uuid,text)'::regprocedure);
  if position(marker in definition)=0 then raise exception 'registration_trial_billing_patch_missing'; end if;
  execute replace(definition,marker,marker||$patch$
    and (p_mode='test' or exists(
      select 1 from private.billing_checkout_intents i
      where i.professional_id=p_owner and i.mode=p_mode and i.state in ('reserved','open') and i.trial_days=30
      and i.expires_at>now() and i.created_at<(select launched_at from private.registration_trial_release where id)
    ))$patch$);
end $$;

alter function private.billing_checkout_guard(uuid) rename to billing_checkout_guard_before_registration_trial;
create function private.billing_checkout_guard(p_owner uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform pg_advisory_xact_lock(hashtextextended('registration-trial:'||p_owner::text,0));
  if exists(select 1 from private.registration_trials t join private.access_grants g on g.id=t.id
    where t.professional_id=p_owner and t.ends_at>now() and g.revoked_at is null) then
    raise exception 'registration_trial_active';
  end if;
  perform private.billing_checkout_guard_before_registration_trial(p_owner);
end $$;
revoke all on function private.billing_checkout_guard(uuid) from public,anon,authenticated,service_role;

-- Genuine clinical milestones are measured at the database boundary. Only
-- timestamps and the professional are stored, never the patient or consultation.
create function private.record_registration_trial_consultation()
returns trigger language plpgsql security definer set search_path = '' as $$
declare event_at timestamptz := clock_timestamp();
begin
  if tg_op='INSERT' or (new.status='completed' and old.status is distinct from new.status) then
    update private.registration_trials t set
      first_started_at=coalesce(t.first_started_at,event_at),
      first_completed_at=case when new.status='completed' then coalesce(t.first_completed_at,event_at) else t.first_completed_at end
    where t.professional_id=new.professional_id and event_at>=t.starts_at and event_at<t.ends_at
      and new.created_at>=t.starts_at
      and (t.first_started_at is null or (new.status='completed' and t.first_completed_at is null))
      and exists(select 1 from private.access_grants g where g.id=t.id and g.revoked_at is null);
  end if;
  return null;
end $$;
revoke all on function private.record_registration_trial_consultation() from public,anon,authenticated,service_role;
create trigger registration_trial_consultation after insert or update of status on public.consultations
for each row execute function private.record_registration_trial_consultation();

create function private.record_registration_trial_activity()
returns void language sql security definer set search_path = '' as $$
  insert into private.registration_trial_activity(professional_id,activity_day)
  select t.professional_id, (now() at time zone 'America/Mexico_City')::date
  from private.registration_trials t join private.access_grants g on g.id=t.id
  where t.professional_id=auth.uid() and t.starts_at<=now() and t.ends_at>now() and g.revoked_at is null
  on conflict do nothing
$$;
revoke all on function private.record_registration_trial_activity() from public,anon,authenticated,service_role;
grant execute on function private.record_registration_trial_activity() to authenticated;
create function public.record_registration_trial_activity()
returns void language sql security invoker set search_path = '' as $$select private.record_registration_trial_activity()$$;
revoke all on function public.record_registration_trial_activity() from public,anon,authenticated,service_role;
grant execute on function public.record_registration_trial_activity() to authenticated;

create function private.admin_registration_trial_metrics(p_days integer)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  days integer := least(90,greatest(1,coalesce(p_days,30)));
  launch timestamptz := (select launched_at from private.registration_trial_release where id);
  day_start date := (now() at time zone 'America/Mexico_City')::date - (days-1);
  selected_since timestamptz := greatest(launch,day_start::timestamp at time zone 'America/Mexico_City');
  result jsonb;
begin
  perform private.require_platform_admin();
  with events as (
    select kind,session_hash from private.registration_journey_events
    where occurred_at>=selected_since and (kind<>'registration_open' or plan_id is null)
  ), cohort as (
    select * from private.registration_trials where starts_at>=selected_since
  ), attribution as (
    select campaign,count(*) as registrations,count(first_completed_at) as consultations
    from cohort where campaign<>'{}'::jsonb group by campaign order by registrations desc limit 30
  )
  select jsonb_build_object(
    'launched_at',launch,
    'landing_sessions',(select count(distinct session_hash) from events where kind='landing'),
    'start_clicks',(select count(*) from events where kind='start_free'),
    'start_sessions',(select count(distinct session_hash) from events where kind='start_free'),
    'registration_sessions',(select count(distinct session_hash) from events where kind='registration_open'),
    'verified',(select count(*) from cohort),
    'trials',(select count(*) from cohort),
    'consultations_started',(select count(first_started_at) from cohort),
    'consultations_completed',(select count(first_completed_at) from cohort),
    'active',(select count(distinct professional_id) from private.registration_trial_activity where activity_day>=day_start),
    'plan_clicks',(select count(*) from events where kind='plan_click'),
    'paid',(select count(distinct t.professional_id) from private.registration_trials t
      join private.billing_checkout_intents i on i.professional_id=t.professional_id
      join private.billing_subscriptions s on s.professional_id=t.professional_id and s.mode=i.mode and s.provider_subscription_id=i.provider_subscription_id
      where i.mode='live' and i.state='completed' and i.created_at>=selected_since and i.created_at>=t.ends_at and s.paid_through is not null),
    'campaigns',(select coalesce(jsonb_agg(to_jsonb(x) order by registrations desc),'[]'::jsonb) from attribution x)
  ) into result;
  return result;
end $$;
revoke all on function private.admin_registration_trial_metrics(integer) from public,anon,authenticated,service_role;
grant execute on function private.admin_registration_trial_metrics(integer) to authenticated;
create function public.admin_registration_trial_metrics(p_days integer default 30)
returns jsonb language sql stable security invoker set search_path = '' as $$select private.admin_registration_trial_metrics(p_days)$$;
revoke all on function public.admin_registration_trial_metrics(integer) from public,anon,authenticated,service_role;
grant execute on function public.admin_registration_trial_metrics(integer) to authenticated;

update private.prospect_guide_copy set body = case step
  when 'plans' then 'Puedes conocer los precios y las funciones de cada plan. Empieza gratis con una cuenta verificada y elige un plan cuando termine tu prueba.'
  when 'register' then 'Pulsa Comenzar gratis y crea tu cuenta con Google o correo. Al verificarla se activa tu prueba sin tarjeta. El equipo puede ayudarte si tienes dudas.'
end, revision=revision+1
where step in ('plans','register') and revision=1;

commit;
