-- Stage the v2 commercial catalogue without exposing it to checkout yet.
-- Existing plans, prices, subscriptions and credit balances are left intact.
begin;

do $$
begin
  if to_regclass('private.plans') is null
    or to_regclass('private.plan_entitlements') is null
    or to_regclass('private.ai_credit_packages') is null
    or to_regclass('private.entitlement_catalog') is null then
    raise exception 'business_model_catalog_prerequisites_missing';
  end if;
  if not exists(select 1 from private.plans where code='gratis') then
    raise exception 'free_access_catalog_prerequisite_missing';
  end if;
  if not exists(select 1 from information_schema.columns where table_schema='private' and table_name='plans' and column_name='billing_rank') then
    raise exception 'billing_rank_prerequisite_missing';
  end if;
end $$;

insert into private.plans(
  id,code,name,description,active,display_order,monthly_price,annual_price,
  currency,internal_only,credits_provisional,billing_rank
)
values
  ('dd1e1cdc-4483-4ad1-90a3-459d1d051c96','v2_expansion','Expansión','Pacientes ilimitados. La inteligencia artificial se compra mediante recargas.',false,10,39,null,'MXN',false,false,30),
  ('655e4d1b-c6f8-4f24-b0d5-3c4d96ee6236','v2_plus','AI Plus','Pacientes ilimitados y 25 créditos de IA al mes.',false,20,149,null,'MXN',false,false,30),
  ('d13b71a9-bca6-44c5-8eb7-a813b1e7c527','v2_esencial','AI Esencial','Pacientes ilimitados y 65 créditos de IA al mes.',false,30,349,null,'MXN',false,false,30),
  ('18f76fa9-1547-4756-843e-bae3268d23c7','v2_profesional','AI Profesional','Pacientes ilimitados y 100 créditos de IA al mes.',false,40,449,null,'MXN',false,false,30)
on conflict(id) do nothing;

do $$
begin
  if exists(
    select 1
    from (values
      ('dd1e1cdc-4483-4ad1-90a3-459d1d051c96'::uuid,'v2_expansion',39::numeric),
      ('655e4d1b-c6f8-4f24-b0d5-3c4d96ee6236'::uuid,'v2_plus',149::numeric),
      ('d13b71a9-bca6-44c5-8eb7-a813b1e7c527'::uuid,'v2_esencial',349::numeric),
      ('18f76fa9-1547-4756-843e-bae3268d23c7'::uuid,'v2_profesional',449::numeric)
    ) expected(id,code,monthly_price)
    left join private.plans p on p.id=expected.id
    where p.id is null or p.code<>expected.code or p.monthly_price<>expected.monthly_price
      or p.annual_price is not null or p.currency<>'MXN' or p.internal_only or p.active
  ) then
    raise exception 'business_model_plan_catalog_conflict';
  end if;
  if exists(
    select 1 from private.plans p where p.code in ('v2_expansion','v2_plus','v2_esencial','v2_profesional')
      and p.id not in (
        'dd1e1cdc-4483-4ad1-90a3-459d1d051c96'::uuid,
        '655e4d1b-c6f8-4f24-b0d5-3c4d96ee6236'::uuid,
        'd13b71a9-bca6-44c5-8eb7-a813b1e7c527'::uuid,
        '18f76fa9-1547-4756-843e-bae3268d23c7'::uuid
      )
  ) then
    raise exception 'business_model_plan_code_conflict';
  end if;
end $$;

insert into private.plan_entitlements(plan_id,entitlement_key,value)
select p.id,c.key,
  case
    when c.key='patients.limit' then '"unlimited"'::jsonb
    when c.key='ai.monthly_credits' then to_jsonb(case p.code
      when 'v2_plus' then 25
      when 'v2_esencial' then 65
      when 'v2_profesional' then 100
      else 0 end)
    else free.value
  end
from private.plans p
cross join private.entitlement_catalog c
left join private.plan_entitlements free
  on free.plan_id=(select id from private.plans where code='gratis')
  and free.entitlement_key=c.key
where p.code in ('v2_expansion','v2_plus','v2_esencial','v2_profesional')
  and (c.key in ('patients.limit','ai.monthly_credits') or free.value is not null)
on conflict(plan_id,entitlement_key) do nothing;

do $$
begin
  if exists(
    select 1
    from private.plan_entitlements free
    cross join private.plans p
    left join private.plan_entitlements v on v.plan_id=p.id and v.entitlement_key=free.entitlement_key
    where p.code in ('v2_expansion','v2_plus','v2_esencial','v2_profesional')
      and free.plan_id=(select id from private.plans where code='gratis')
      and v.plan_id is null
  ) or exists(
    select 1 from private.plans p
    left join private.plan_entitlements cap on cap.plan_id=p.id and cap.entitlement_key='patients.limit'
    where p.code in ('v2_expansion','v2_plus','v2_esencial','v2_profesional')
      and cap.value is distinct from '"unlimited"'::jsonb
  ) or exists(
    select 1 from (values
      ('v2_expansion',0),('v2_plus',25),('v2_esencial',65),('v2_profesional',100)
    ) expected(code,credits)
    join private.plans p on p.code=expected.code
    left join private.plan_entitlements monthly on monthly.plan_id=p.id and monthly.entitlement_key='ai.monthly_credits'
    where monthly.value is distinct from to_jsonb(expected.credits)
  ) then raise exception 'business_model_plan_entitlements_incomplete'; end if;
end $$;

insert into private.ai_credit_packages(
  id,code,name,description,credits,bonus_credits,price_amount,currency,
  active,internal_only,test_only,display_order,version
)
values
  ('d8001eb7-3f7c-4153-99ed-b77038aad234','V2_MINI','Mini','Recarga única de 4 créditos de IA.',4,0,49,'MXN',false,false,false,10,1),
  ('0d7b5d80-836f-41be-b7f3-2a3b606a167d','V2_SMART','Smart','Recarga única de 10 créditos de IA.',10,0,99,'MXN',false,false,false,20,1),
  ('0dc830bb-ecfc-476c-a995-bab64014e881','V2_PLUS','Plus','Recarga única de 20 créditos de IA.',20,0,149,'MXN',false,false,false,30,1)
on conflict(id) do nothing;

do $$
begin
  if exists(
    select 1
    from (values
      ('d8001eb7-3f7c-4153-99ed-b77038aad234'::uuid,'V2_MINI',4,49::numeric),
      ('0d7b5d80-836f-41be-b7f3-2a3b606a167d'::uuid,'V2_SMART',10,99::numeric),
      ('0dc830bb-ecfc-476c-a995-bab64014e881'::uuid,'V2_PLUS',20,149::numeric)
    ) expected(id,code,credits,price_amount)
    left join private.ai_credit_packages p on p.id=expected.id
    where p.id is null or p.code<>expected.code or p.credits<>expected.credits
      or p.price_amount<>expected.price_amount or p.bonus_credits<>0 or p.currency<>'MXN'
      or p.internal_only or p.test_only or p.active
  ) then
    raise exception 'business_model_credit_package_conflict';
  end if;
  if exists(
    select 1 from private.ai_credit_packages p where p.code in ('V2_MINI','V2_SMART','V2_PLUS')
      and p.id not in (
        'd8001eb7-3f7c-4153-99ed-b77038aad234'::uuid,
        '0d7b5d80-836f-41be-b7f3-2a3b606a167d'::uuid,
        '0dc830bb-ecfc-476c-a995-bab64014e881'::uuid
      )
  ) then
    raise exception 'business_model_credit_package_code_conflict';
  end if;
end $$;

commit;
