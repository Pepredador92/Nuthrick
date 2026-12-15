begin;
set local lock_timeout = '5s';

-- The v2 catalogue intentionally contains monthly-only public plans. Update
-- the older PRE-LIVE predicate so it accepts the exact approved v2 catalogue
-- while keeping the legacy plan validation intact.
do $$
declare
  definition text;
  old_check text := $old$case when exists(select 1 from private.plans where active and not internal_only) and not exists(select 1 from private.plans where active and not internal_only and (monthly_price is null or monthly_price<=0 or annual_price is null or annual_price<=0 or currency<>'MXN')) then 'ready' else 'blocked' end$old$;
  new_check text := $new$case
      when (select count(*) from private.plans where active and not internal_only)=2
        and exists(select 1 from private.plans where code='esencial' and active and not internal_only and monthly_price=349 and annual_price=3490 and currency='MXN')
        and exists(select 1 from private.plans where code='profesional' and active and not internal_only and monthly_price=499 and annual_price=4990 and currency='MXN') then 'ready'
      when (select count(*) from private.plans where active and not internal_only)=4
        and not exists(
          select 1 from (values
            ('v2_expansion',39::numeric),('v2_plus',149::numeric),
            ('v2_esencial',349::numeric),('v2_profesional',449::numeric)
          ) expected(code,monthly_price)
          left join private.plans p on p.code=expected.code and p.active and not p.internal_only
          where p.id is null or p.monthly_price<>expected.monthly_price
            or p.annual_price is not null or p.currency<>'MXN'
        ) then 'ready'
      else 'blocked' end$new$;
begin
  definition := pg_get_functiondef('private.pre_live_evidence()'::regprocedure);
  if position(new_check in definition) = 0 then
    if position(old_check in definition) = 0 then
      raise exception 'v2_pre_live_commercial_check_patch_missing';
    end if;
    execute replace(definition, old_check, new_check);
  end if;
end $$;

-- Do not open Live sales unless the complete operational evidence, catalog,
-- Stripe mappings, legal review and all other Live readiness checks pass.
do $$
declare
  evidence jsonb;
  live_readiness jsonb;
begin
  if (select count(*) from private.plans where active and not internal_only) <> 4
     or exists(
       select 1 from (values
         ('v2_expansion',39::numeric),('v2_plus',149::numeric),
         ('v2_esencial',349::numeric),('v2_profesional',449::numeric)
       ) expected(code,monthly_price)
       left join private.plans p on p.code=expected.code and p.active and not p.internal_only
       where p.id is null or p.monthly_price<>expected.monthly_price
         or p.annual_price is not null or p.currency<>'MXN'
     ) then
    raise exception 'v2_public_plan_catalog_not_ready';
  end if;

  if (select count(*) from private.ai_credit_packages where active and not internal_only) <> 3
     or exists(
       select 1 from (values
         ('V2_MINI',4,49::numeric),('V2_SMART',10,99::numeric),('V2_PLUS',20,149::numeric)
       ) expected(code,credits,price_amount)
       left join private.ai_credit_packages p on p.code=expected.code and p.active and not p.internal_only
       where p.id is null or p.credits<>expected.credits
         or p.price_amount<>expected.price_amount or p.currency<>'MXN'
         or not exists(
           select 1 from private.ai_credit_price_mappings m
           where m.package_id=p.id and m.package_version=p.version and m.mode='live'
             and m.amount=round(p.price_amount*100) and m.credits=p.credits
             and m.currency='MXN' and m.provider_price_id is not null
         )
     ) then
    raise exception 'v2_live_credit_prices_not_ready';
  end if;

  evidence := private.pre_live_evidence();
  if (evidence->'summary'->>'ready')::integer <> 15
     or (evidence->'summary'->>'pending')::integer <> 0
     or (evidence->'summary'->>'blocked')::integer <> 0 then
    raise exception 'live_readiness_incomplete: %', evidence->'summary';
  end if;

  live_readiness := private.billing_live_readiness();
  if exists(select 1 from jsonb_array_elements(live_readiness->'checks') c where c->>'status'<>'ready') then
    raise exception 'live_billing_readiness_incomplete';
  end if;

  if exists(select 1 from private.billing_checkout_intents where mode='live' and state in ('reserved','open') and expires_at>now())
     or exists(select 1 from private.ai_credit_purchases where mode='live' and closed_at is null) then
    raise exception 'live_checkout_in_progress';
  end if;
end $$;

update private.billing_live_configuration
set checkout_enabled=true,
    public_sales_enabled=true,
    updated_at=now()
where id and preparation_enabled;

do $$
begin
  if not exists(select 1 from private.billing_live_configuration where id and checkout_enabled and public_sales_enabled and preparation_enabled) then
    raise exception 'live_checkout_controls_not_enabled';
  end if;
end $$;

update private.ai_live_pilot_configuration
set credit_purchase_enabled=true,
    updated_at=now()
where id and production_enabled;

do $$
begin
  if not exists(select 1 from private.ai_live_pilot_configuration where id and credit_purchase_enabled and production_enabled) then
    raise exception 'live_credit_purchase_control_not_enabled';
  end if;
  perform set_config('nuthrick.billing_environment','live',true);
  perform private.billing_audit(
    'v2_live_sales_enabled', null, null,
    jsonb_build_object(
      'checkout_enabled', true,
      'public_sales_enabled', true,
      'credit_purchase_enabled', true,
      'plan_catalog', 'v2_monthly',
      'readiness_ready', 15
    ),
    null,
    'Autorización del propietario para abrir ventas y recargas Live después de superar PRE-LIVE.'
  );
end $$;

-- Exercise the complete subscription gate against the existing Live account;
-- this verifies eligibility without creating a Checkout session or charge.
do $$
declare owner_id uuid;
begin
  select professional_id into owner_id from private.billing_subscriptions where mode='live' order by created_at desc limit 1;
  if owner_id is null then raise exception 'live_account_for_gate_verification_missing'; end if;
  perform private.billing_live_guard(owner_id,true);
end $$;

commit;
