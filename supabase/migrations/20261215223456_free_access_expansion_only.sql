begin;
set local lock_timeout = '5s';

-- The public model is permanent free access + the capacity add-on + separate
-- AI credit packs. Do not expose monthly AI memberships or a welcome trial.
do $$
begin
  if exists (
    select 1
    from private.billing_subscriptions s
    join private.billing_price_mappings m on m.id=s.price_mapping_id and m.mode=s.mode
    join private.plans p on p.id=m.plan_id
    where s.mode='live' and s.state in ('active','trial','grace')
      and (p.code<>'v2_expansion' or s.state='trial')
  ) then
    raise exception 'active_live_memberships_or_trials_require_customer_transition';
  end if;
  if exists (
    select 1
    from private.billing_checkout_intents i
    join private.billing_price_mappings m on m.id=i.price_mapping_id and m.mode=i.mode
    join private.plans p on p.id=m.plan_id
    where i.mode='live' and i.state in ('reserved','open')
      and p.code<>'v2_expansion'
  ) then
    raise exception 'pending_live_membership_checkout_requires_resolution';
  end if;
  if not exists (
    select 1 from private.plans
    where code='v2_expansion' and monthly_price=39 and annual_price is null
      and currency='MXN' and active and not internal_only
  ) then
    raise exception 'expansion_package_not_ready';
  end if;
  if not exists (
    select 1 from private.billing_price_mappings m
    join private.plans p on p.id=m.plan_id
    where p.code='v2_expansion' and m.mode='live' and m.interval='monthly'
      and m.amount=3900 and m.currency='MXN'
      and m.provider_price_id is not null and m.provider_product_id is not null
  ) then
    raise exception 'expansion_live_price_not_ready';
  end if;
end $$;

update private.plans
set active=false, internal_only=true
where code in ('v2_plus','v2_esencial','v2_profesional');

update private.plans
set name='Paquete de expansión',
    description='Amplía tu capacidad a más de 10 pacientes activos. La IA se paga mediante créditos.',
    active=true, internal_only=false
where code='v2_expansion';

update private.free_access_release set enabled=true where singleton;
update private.billing_settings set welcome_trial_enabled=false, updated_at=now();

-- Existing professionals adopt the same permanent-free access as new signups.
-- Keep historical access/subscription rows intact for audit, but make the new
-- free entitlement the effective baseline for every professional profile.
insert into private.free_enrollments(professional_id)
select p.id from public.professional_profiles p
on conflict (professional_id) do nothing;

do $$
declare definition text; marker text; replacement text;
begin
  definition := pg_get_functiondef('private.resolve_effective_entitlements(uuid)'::regprocedure);
  marker := $marker$  if a.professional_id is null and g.id is null and
     exists(select 1 from private.free_enrollments where professional_id=p_owner) then
    select p.id,f.starts_at into pid,start_time from private.plans p
      cross join private.free_enrollments f where p.code='gratis' and f.professional_id=p_owner;
    st:='active'; arrangement:='free'; allowed:=true;
  end if;$marker$;
  replacement := $replacement$  if exists(select 1 from private.free_enrollments where professional_id=p_owner)
     and st<>'suspended'
     and not (st in ('active','trial','grace') and exists(
       select 1 from private.plans where id=a.plan_id and code='v2_expansion'
     )) then
    select p.id,f.starts_at into pid,start_time from private.plans p
      cross join private.free_enrollments f where p.code='gratis' and f.professional_id=p_owner;
    st:='active'; arrangement:='free'; allowed:=true; read_only:=false; end_time:=null;
  end if;$replacement$;
  if position(marker in definition)=0 then raise exception 'free_entitlement_precedence_patch_missing'; end if;
  definition := replace(definition,marker,replacement);

  marker := $marker$ if exists(select 1 from private.plans where id=a.plan_id and code='respaldo') then$marker$;
  replacement := $replacement$  if not exists(select 1 from private.free_enrollments where professional_id=p_owner)
     and exists(select 1 from private.plans where id=a.plan_id and code='respaldo') then$replacement$;
  if position(marker in definition)=0 then raise exception 'legacy_retention_override_patch_missing'; end if;
  definition := replace(definition,marker,replacement);

  marker := $marker$  if a.professional_id is null and arrangement = 'courtesy'$marker$;
  replacement := $replacement$  if not exists(select 1 from private.free_enrollments where professional_id=p_owner)
     and a.professional_id is null and arrangement = 'courtesy'$replacement$;
  if position(marker in definition)=0 then raise exception 'legacy_trial_override_patch_missing'; end if;
  definition := replace(definition,marker,replacement);

  marker := $marker$  elsif a.professional_id is null and g.id is null then$marker$;
  replacement := $replacement$  elsif not exists(select 1 from private.free_enrollments where professional_id=p_owner)
     and a.professional_id is null and g.id is null then$replacement$;
  if position(marker in definition)=0 then raise exception 'expired_trial_override_patch_missing'; end if;
  execute replace(definition,marker,replacement);
end $$;

-- Administrative overview separates the new free baseline and the only paid
-- capacity product; no dashboard tile suggests a welcome trial or membership.
do $$
declare definition text; old_overview text; new_overview text;
begin
  definition := pg_get_functiondef('private.admin_api(text,jsonb)'::regprocedure);
  old_overview := $old$ if p_action='overview' then
  return (select jsonb_build_object('registered',count(*),'active',count(*) filter(where e->>'status'='active'),'trial',count(*) filter(where e->>'status'='trial'),'suspended',count(*) filter(where e->>'status'='suspended')) from (select private.resolve_effective_entitlements(id) e from public.professional_profiles where not private.is_simulation(id)) x);$old$;
  new_overview := $new$ if p_action='overview' then
  return (select jsonb_build_object(
    'registered',count(*),
    'free',count(*) filter(where e->>'arrangement'='free' and e->>'status'='active'),
    'expansion',count(*) filter(where e->>'plan_id'=(select id::text from private.plans where code='v2_expansion') and e->>'status' in ('active','trial','grace')),
    'suspended',count(*) filter(where e->>'status'='suspended')
  ) from (select private.resolve_effective_entitlements(id) e from public.professional_profiles) x);$new$;
  if position(old_overview in definition)=0 then raise exception 'admin_commercial_overview_patch_missing'; end if;
  execute replace(definition,old_overview,new_overview);
end $$;

-- The public catalog exposes only the expansion package and safe display data.
-- Its code is required by the app to distinguish expansion from old products;
-- provider product/price IDs remain private.
create or replace function private.public_plan_catalog()
returns jsonb language sql stable security definer set search_path='' as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'id',p.id,'code',p.code,'name',p.name,'description',p.description,
    'monthly_price',p.monthly_price,'annual_price',p.annual_price,
    'currency',p.currency,'credits_provisional',p.credits_provisional,
    'values',(select jsonb_object_agg(entitlement_key,value)
      from private.plan_entitlements where plan_id=p.id)
  ) order by p.display_order,p.name),'[]'::jsonb)
  from private.plans p where p.active and not p.internal_only
$$;
revoke all on function private.public_plan_catalog() from public,anon,authenticated,service_role;
grant execute on function private.public_plan_catalog() to anon,authenticated;

-- Replace public prospect copy left over from the retired trial/subscription flow.
update private.prospect_guide_copy set
  label=case when step='plans' then 'Acceso y costos' else label end,
  body=case step
    when 'about' then 'Nuthrick reúne tus entrevistas, evaluación, objetivos, estrategias, planes y seguimiento en un mismo espacio. Puedes usar todas las funciones de consulta gratis con hasta 10 pacientes activos. ¿Te cuento cómo funciona o quieres conocer el costo de la expansión?'
    when 'plans' then 'Todas las funciones de consulta son gratuitas de forma permanente para hasta 10 pacientes activos. Si necesitas atender a más, puedes activar el paquete de expansión. Los créditos de IA se recargan por separado.'
    when 'register' then 'Crea tu cuenta con Google o correo. Al verificarla tendrás acceso permanente a todas las funciones de consulta y hasta 10 pacientes activos. No necesitas elegir un paquete ni registrar una tarjeta. La expansión y los créditos de IA se pagan por separado.'
    else body end,
  revision=revision+1
where step in ('about','plans','register');

update private.prospect_faqs set
  question='¿Qué cuesta usar Nuthrick?',
  answer='Todas las funciones de consulta son gratuitas de forma permanente para hasta 10 pacientes activos. Si necesitas atender a más, puedes activar el paquete de expansión. Los créditos de IA se recargan por separado.'
where question='¿Dónde puedo comparar los planes?';

update private.prospect_faqs set
  answer='Crea tu cuenta con Google o correo. Al verificarla tendrás acceso permanente a las funciones de consulta y hasta 10 pacientes activos; no necesitas elegir un paquete ni registrar una tarjeta.'
where question='¿Cómo empiezo mi registro?';

create or replace function private.welcome_trial_eligible(p_owner uuid,p_mode text)
returns boolean language sql stable security definer set search_path='' as $$
  select false
$$;

-- Keep the existing RPC name for clients already deployed, but make it enroll
-- verified users in permanent free access. It never creates a trial,
-- subscription or promotional AI credit grant.
create or replace function private.activate_registration_trial(p_session_id text,p_campaign jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
  owner uuid:=auth.uid();
  identity_email text;
  start_time timestamptz;
  campaign_value jsonb;
begin
  select lower(btrim(u.email)) into identity_email from auth.users u
  where u.id=owner and u.email_confirmed_at is not null and not coalesce(u.is_anonymous,false)
    and (u.banned_until is null or u.banned_until<=now());
  if identity_email is null or identity_email='' then
    raise exception 'registration_not_verified' using errcode='42501';
  end if;
  if private.is_simulation(owner)
    or exists(select 1 from private.platform_admins where user_id=owner)
    or exists(select 1 from private.billing_test_accounts where professional_id=owner) then
    return '{"state":"ineligible"}';
  end if;

  perform pg_advisory_xact_lock(hashtextextended('registration-trial:'||owner::text,0));
  perform 1 from public.professional_profiles where id=owner for update;
  if not found then raise exception 'registration_profile_pending'; end if;

  -- A deliberate administrative suspension remains authoritative.
  if exists(select 1 from private.professional_access
    where professional_id=owner and status='suspended') then
    return '{"state":"ineligible"}';
  end if;

  if exists(select 1 from private.free_enrollments where professional_id=owner) then
    if private.resolve_effective_entitlements(owner)->>'arrangement'<>'free' then
      return '{"state":"ineligible"}';
    end if;
    return jsonb_build_object('state','existing','access','free','starts_at',
      (select starts_at from private.free_enrollments where professional_id=owner));
  end if;
  if not exists(select 1 from private.free_access_release where singleton and enabled) then
    raise exception 'free_access_not_enabled' using errcode='55000';
  end if;

  campaign_value:=case when jsonb_typeof(p_campaign)='object' and octet_length(p_campaign::text)<=640
    then p_campaign else '{}'::jsonb end;
  select coalesce(jsonb_object_agg(k,v),'{}'::jsonb) into campaign_value
  from jsonb_each_text(campaign_value) f(k,v)
  where k in ('source','campaign','ad','creative') and v ~ '^[a-zA-Z0-9_-]{1,72}$';

  insert into private.free_enrollments(professional_id,session_hash,campaign)
  values(owner,case when p_session_id ~ '^[a-f0-9]{32}$'
    then encode(extensions.digest(p_session_id,'sha256'),'hex') end,campaign_value)
  on conflict(professional_id) do nothing
  returning starts_at into start_time;
  if start_time is null then
    if private.resolve_effective_entitlements(owner)->>'arrangement'<>'free' then
      return '{"state":"ineligible"}';
    end if;
    return jsonb_build_object('state','existing','access','free','starts_at',
      (select starts_at from private.free_enrollments where professional_id=owner));
  end if;

  update public.professional_profiles set onboarding_completed=true,is_public=false
  where id=owner and not onboarding_completed;
  return jsonb_build_object('state','activated','access','free','starts_at',start_time);
end $$;

-- PRE-LIVE must validate the one public capacity package, not require the
-- obsolete three AI memberships. Preserve every other readiness check.
do $$
declare definition text; old_catalog text; new_catalog text;
begin
  old_catalog := $old$
      when (select count(*) from private.plans where active and not internal_only)=4
        and not exists(
          select 1 from (values
            ('v2_expansion',39::numeric),('v2_plus',149::numeric),
            ('v2_esencial',349::numeric),('v2_profesional',449::numeric)
          ) expected(code,monthly_price)
          left join private.plans p on p.code=expected.code and p.active and not p.internal_only
          where p.id is null or p.monthly_price<>expected.monthly_price
            or p.annual_price is not null or p.currency<>'MXN'
        ) then 'ready'$old$;
  new_catalog := $new$
      when (select count(*) from private.plans where active and not internal_only)=1
        and exists(select 1 from private.plans where code='v2_expansion' and active
          and not internal_only and monthly_price=39 and annual_price is null and currency='MXN')
        and exists(select 1 from private.billing_price_mappings m
          join private.plans p on p.id=m.plan_id
          where p.code='v2_expansion' and m.mode='live' and m.interval='monthly'
            and m.amount=3900 and m.currency='MXN'
            and m.provider_price_id is not null and m.provider_product_id is not null)
        then 'ready'$new$;

  definition := pg_get_functiondef('private.pre_live_evidence()'::regprocedure);
  if position(old_catalog in definition)=0 then raise exception 'pre_live_catalog_patch_missing'; end if;
  execute replace(definition,old_catalog,new_catalog);

  definition := pg_get_functiondef('private.billing_pilot_readiness()'::regprocedure);
  if position(old_catalog in definition)=0 then raise exception 'pilot_catalog_patch_missing'; end if;
  definition := replace(definition,old_catalog,new_catalog);
  definition := replace(definition,'Catálogo legado validado o catálogo v2 mensual validado.','Acceso gratuito, paquete de expansión Live y recargas de IA validados.');
  execute definition;
end $$;

-- The current acquisition funnel follows permanent access enrollment, not the
-- retired registration_trials table. Historical trials remain untouched.
do $$
declare definition text; old_cte text; new_cte text;
begin
  definition := pg_get_functiondef('private.admin_landing_entry_metrics(integer)'::regprocedure);
  old_cte := $old$  ), activated as (
    select t.session_hash, min(t.starts_at) as activated_at,
      bool_or(t.first_completed_at < period_end) as completed
    from private.registration_trials t join intents i using (session_hash)
    where t.starts_at >= i.started_at and t.starts_at < period_end
    group by t.session_hash
  ), channels as ($old$;
  new_cte := $new$  ), activated as (
    select f.session_hash, min(f.starts_at) as activated_at,
      bool_or(c.first_completed_at < period_end) as completed
    from private.free_enrollments f join intents i using (session_hash)
    left join lateral (
      select min(c.completed_at) as first_completed_at
      from public.consultations c
      where c.professional_id=f.professional_id and c.created_at>=f.starts_at
        and c.completed_at is not null and c.deleted_at is null
    ) c on true
    where f.session_hash is not null and f.starts_at >= i.started_at and f.starts_at < period_end
    group by f.session_hash
  ), channels as ($new$;
  if position(old_cte in definition)=0 then raise exception 'landing_access_activation_metrics_patch_missing'; end if;
  execute replace(definition,old_cte,new_cte);
end $$;

-- Update daily and recent-session registration timestamps to permanent free
-- access activations. The baseline enrollments have null session hashes and do
-- not inflate acquisition metrics.
do $$
declare definition text; old_daily text; new_daily text; old_recent text; new_recent text;
begin
  definition := pg_get_functiondef('private.admin_registration_journey(integer,integer)'::regprocedure);
  old_daily := $old$select count(distinct t.session_hash)
        from private.registration_trials t
        where t.starts_at >= (g.day::date::timestamp at time zone 'America/Mexico_City')
          and t.starts_at < ((g.day::date + 1)::timestamp at time zone 'America/Mexico_City')$old$;
  new_daily := $new$select count(distinct f.session_hash)
        from private.free_enrollments f
        where f.session_hash is not null
          and f.starts_at >= (g.day::date::timestamp at time zone 'America/Mexico_City')
          and f.starts_at < ((g.day::date + 1)::timestamp at time zone 'America/Mexico_City')$new$;
  old_recent := $old$'registeredAt', (select min(t.starts_at) from private.registration_trials t
        where t.session_hash=r.session_hash and t.starts_at >= period_start and t.starts_at < period_end),$old$;
  new_recent := $new$'registeredAt', (select min(f.starts_at) from private.free_enrollments f
        where f.session_hash=r.session_hash and f.starts_at >= period_start and f.starts_at < period_end),$new$;
  if position(old_daily in definition)=0 or position(old_recent in definition)=0 then
    raise exception 'registration_activity_metrics_patch_missing';
  end if;
  definition := replace(definition,old_daily,new_daily);
  execute replace(definition,old_recent,new_recent);
end $$;

-- Require the 10-patient threshold in the server transaction as well as the
-- interface. Exactly 10 active patients may buy the add-on before adding #11.
do $$
declare definition text; marker text; replacement text;
begin
  definition := pg_get_functiondef('private.billing_subscription_before_retention(text,jsonb)'::regprocedure);
  marker := $marker$  m:=private.billing_price((p_data->>'plan_id')::uuid,p_data->>'interval');$marker$;
  replacement := $replacement$  m:=private.billing_price((p_data->>'plan_id')::uuid,p_data->>'interval');
  if m.plan_id=(select id from private.plans where code='v2_expansion')
    and (select count(*) from public.patients where professional_id=owner and status='active'
      and archived_at is null and deleted_at is null)<10 then
    raise exception 'expansion_not_needed';
  end if;$replacement$;
  if position(marker in definition)=0 then raise exception 'expansion_checkout_limit_patch_missing'; end if;
  execute replace(definition,marker,replacement);
end $$;

do $$
begin
  if exists(select 1 from private.plans where active and not internal_only and code<>'v2_expansion') then
    raise exception 'unexpected_public_membership_remains';
  end if;
  if not exists(select 1 from private.free_access_release where singleton and enabled) then
    raise exception 'permanent_free_access_not_enabled';
  end if;
  if (select count(*) from private.free_enrollments)<>
     (select count(*) from public.professional_profiles) then
    raise exception 'existing_professionals_not_enrolled_free';
  end if;
  if exists(select 1 from public.professional_profiles p
    where not (
      private.resolve_effective_entitlements(p.id)->>'arrangement'='free'
      and private.resolve_effective_entitlements(p.id)->>'status'='active'
      and coalesce((private.resolve_effective_entitlements(p.id)->'values'->>'patients.limit')::integer,0)=10
      and coalesce((private.resolve_effective_entitlements(p.id)->'values'->>'ai.monthly_credits')::integer,0)=0
    ) and not (
      private.resolve_effective_entitlements(p.id)->>'plan_id'=
        (select id::text from private.plans where code='v2_expansion')
      and private.resolve_effective_entitlements(p.id)->>'status' in ('active','trial','grace')
    ) and not (
      private.resolve_effective_entitlements(p.id)->>'status'='suspended'
      and private.resolve_effective_entitlements(p.id)->>'read_only'='true'
    )) then
    raise exception 'permanent_free_access_entitlements_mismatch';
  end if;
  if exists(select 1 from private.billing_settings where welcome_trial_enabled) then
    raise exception 'welcome_trial_still_enabled';
  end if;
  if (select count(*) from private.plans where active and not internal_only)<>1
    or not exists(select 1 from jsonb_array_elements(public.plan_catalog()) p
      where p->>'code'='v2_expansion' and (p->>'welcome_trial_days') is null) then
    raise exception 'public_catalog_not_expansion_only';
  end if;
  if exists(select 1 from public.professional_profiles p
    where private.resolve_effective_entitlements(p.id)->>'arrangement'<>'free'
      and private.resolve_effective_entitlements(p.id)->>'status'<>'suspended'
      and not (private.resolve_effective_entitlements(p.id)->>'plan_id'=
        (select id::text from private.plans where code='v2_expansion')
        and private.resolve_effective_entitlements(p.id)->>'status' in ('active','trial','grace'))) then
    raise exception 'professional_missing_permanent_free_access';
  end if;
  if exists(
    select 1 from private.entitlement_catalog c
    left join private.plan_entitlements e
      on e.plan_id=(select id from private.plans where code='gratis') and e.entitlement_key=c.key
    where (c.value_type='boolean' and e.value is distinct from 'true'::jsonb)
      or (c.key='patients.limit' and e.value is distinct from '10'::jsonb)
      or (c.key='consultations.monthly_limit' and e.value is distinct from '"unlimited"'::jsonb)
      or (c.key='ai.monthly_credits' and e.value is distinct from '0'::jsonb)
  ) then raise exception 'free_catalog_features_incomplete'; end if;
  if (private.pre_live_evidence()->'summary'->>'blocked')::integer<>0
    or (private.pre_live_evidence()->'summary'->>'pending')::integer<>0 then
    raise exception 'free_expansion_live_readiness_incomplete';
  end if;
  if exists(select 1 from jsonb_array_elements(private.billing_live_readiness()->'checks') c where c->>'status'<>'ready') then
    raise exception 'free_expansion_live_pilot_readiness_incomplete';
  end if;
end $$;

select set_config('nuthrick.billing_environment','live',true);
select private.billing_audit(
  'free_access_expansion_only_enabled', null, null,
  jsonb_build_object(
    'permanent_free_access',true,
    'welcome_trial_enabled',false,
    'public_subscription_product','v2_expansion',
    'ai_credit_purchases_enabled',(select credit_purchase_enabled from private.ai_live_pilot_configuration where id)
  ),
  null,
  'Ajuste del modelo comercial: acceso permanente gratuito, expansión por capacidad y créditos IA por separado.'
);

commit;
