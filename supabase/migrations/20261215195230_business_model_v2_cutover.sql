-- Switch the application catalog to the approved v2 products while keeping
-- every Live payment path closed. Historical mappings and purchases remain.
begin;

do $$
begin
  if not exists(select 1 from private.plans where code='v2_expansion' and monthly_price=39 and annual_price is null and currency='MXN')
    or not exists(select 1 from private.plans where code='v2_plus' and monthly_price=149 and annual_price is null and currency='MXN')
    or not exists(select 1 from private.plans where code='v2_esencial' and monthly_price=349 and annual_price is null and currency='MXN')
    or not exists(select 1 from private.plans where code='v2_profesional' and monthly_price=449 and annual_price is null and currency='MXN') then
    raise exception 'business_model_v2_plan_catalog_incomplete';
  end if;

  if not exists(select 1 from private.ai_credit_packages where code='V2_MINI' and credits=4 and price_amount=49 and currency='MXN')
    or not exists(select 1 from private.ai_credit_packages where code='V2_SMART' and credits=10 and price_amount=99 and currency='MXN')
    or not exists(select 1 from private.ai_credit_packages where code='V2_PLUS' and credits=20 and price_amount=149 and currency='MXN') then
    raise exception 'business_model_v2_credit_catalog_incomplete';
  end if;

  if not exists(select 1 from private.billing_live_configuration where id)
    or not exists(select 1 from private.ai_live_pilot_configuration where id) then
    raise exception 'business_model_live_configuration_missing';
  end if;

  if exists(select 1 from private.billing_checkout_intents where mode='live' and state in ('reserved','open') and expires_at>now())
    or exists(select 1 from private.ai_credit_purchases where mode='live' and closed_at is null) then
    raise exception 'business_model_live_checkout_in_progress';
  end if;
end $$;

-- Disable both subscription sales and credit top-ups before exposing the new
-- catalog. A later, separately reviewed operation can reopen each path.
update private.billing_live_configuration
set checkout_enabled=false,
    public_sales_enabled=false,
    updated_at=now()
where id;

update private.ai_live_pilot_configuration
set credit_purchase_enabled=false
where id;

-- Hide legacy offers from new checkouts while retaining their rows and
-- entitlements for historical billing records and already-active access.
update private.plans
set internal_only=true,
    updated_at=now()
where code in ('esencial','profesional')
  and internal_only=false;

update private.ai_credit_packages
set internal_only=true,
    updated_at=now()
where code in ('CREDITOS_100_TEST','CREDITOS_500_TEST','CREDITOS_1000_TEST')
  and internal_only=false;

-- The v2 rows were seeded inactive. They become the only public offers; Live
-- checkout remains disabled until Stripe and operational readiness are checked.
update private.plans
set active=true,
    internal_only=false,
    updated_at=now()
where code in ('v2_expansion','v2_plus','v2_esencial','v2_profesional');

update private.ai_credit_packages
set active=true,
    internal_only=false,
    updated_at=now()
where code in ('V2_MINI','V2_SMART','V2_PLUS');

do $$
begin
  if (select count(*) from private.plans where active and not internal_only)<>4
    or exists(
      select 1 from (values
        ('v2_expansion',39::numeric),('v2_plus',149::numeric),
        ('v2_esencial',349::numeric),('v2_profesional',449::numeric)
      ) expected(code,monthly_price)
      left join private.plans p on p.code=expected.code and p.active and not p.internal_only
      where p.id is null or p.monthly_price<>expected.monthly_price
        or p.annual_price is not null or p.currency<>'MXN'
    ) then
    raise exception 'business_model_v2_public_plan_cutover_failed';
  end if;

  if (select count(*) from private.ai_credit_packages where active and not internal_only)<>3
    or exists(
      select 1 from (values
        ('V2_MINI',4,49::numeric),('V2_SMART',10,99::numeric),('V2_PLUS',20,149::numeric)
      ) expected(code,credits,price_amount)
      left join private.ai_credit_packages p on p.code=expected.code and p.active and not p.internal_only
      where p.id is null or p.credits<>expected.credits
        or p.price_amount<>expected.price_amount or p.currency<>'MXN'
    ) then
    raise exception 'business_model_v2_public_credit_cutover_failed';
  end if;

  if exists(select 1 from private.billing_live_configuration where id and (checkout_enabled or public_sales_enabled))
    or exists(select 1 from private.ai_live_pilot_configuration where id and credit_purchase_enabled) then
    raise exception 'business_model_live_checkout_not_closed';
  end if;
end $$;

commit;
