-- Only for an synthetic disposable clone. Caller controls the transaction.
do $$begin
 if current_database() !~ '^nuth_phase3_' or exists(select from private.billing_subscriptions where mode='live' and provider_subscription_id <> 'sub_synthetic_bootstrap')
 or private.billing_environment() is distinct from 'test' then raise exception 'requires empty local phase 3 sandbox'; end if;
end$$;
update private.billing_settings set enabled=true,welcome_trial_enabled=false;
update private.free_access_release set enabled=true;
update private.plans set active=false where active and not internal_only;
update private.ai_credit_packages set active=false;
-- Equal ranks schedule all monthly switches at renewal.
-- Stable fixture IDs also make repeated runs reuse the same Stripe TEST prices.
insert into private.plans(id,code,name,monthly_price,display_order,billing_rank,description,active,internal_only) values
('dd1e1cdc-4483-4ad1-90a3-459d1d051c96','v2_expansion','Expansión',39,1,30,'Pacientes ilimitados sin cuota de IA.',true,false),
('655e4d1b-c6f8-4f24-b0d5-3c4d96ee6236','v2_plus','AI Plus',149,2,30,'Pacientes ilimitados y 25 créditos al mes.',true,false),
('d13b71a9-bca6-44c5-8eb7-a813b1e7c527','v2_esencial','AI Esencial',349,3,30,'Pacientes ilimitados y 65 créditos al mes.',true,false),
('18f76fa9-1547-4756-843e-bae3268d23c7','v2_profesional','AI Profesional',449,4,30,'Pacientes ilimitados y 100 créditos al mes.',true,false)
on conflict(id) do update set code=excluded.code,name=excluded.name,monthly_price=excluded.monthly_price,
 display_order=excluded.display_order,billing_rank=excluded.billing_rank,description=excluded.description,
 active=excluded.active,internal_only=excluded.internal_only,annual_price=null,currency='MXN',credits_provisional=false;
insert into private.plan_entitlements(plan_id,entitlement_key,value)
select p.id,e.entitlement_key,case e.entitlement_key
when 'patients.limit' then '"unlimited"'::jsonb
when 'ai.monthly_credits' then to_jsonb((array[0,25,65,100])[p.display_order])
else e.value end from private.plans p cross join private.plan_entitlements e
where p.code like 'v2\_%' and e.plan_id=(select id from private.plans where code='gratis')
on conflict(plan_id,entitlement_key) do update set value=excluded.value;
insert into private.ai_credit_packages(id,code,name,credits,price_amount,display_order,test_only) values
('d8001eb7-3f7c-4153-99ed-b77038aad234','V2_MINI','Mini',4,49,1,true),
('0d7b5d80-836f-41be-b7f3-2a3b606a167d','V2_SMART','Smart',10,99,2,true),
('0dc830bb-ecfc-476c-a995-bab64014e881','V2_PLUS','Plus',20,149,3,true)
on conflict(id) do update set code=excluded.code,name=excluded.name,credits=excluded.credits,
 bonus_credits=0,price_amount=excluded.price_amount,currency='MXN',active=true,internal_only=false,
 test_only=true,display_order=excluded.display_order;
alter function private.public_plan_catalog() rename to phase3_base_catalog;
create function private.public_plan_catalog() returns jsonb language sql security definer set search_path='' as $$
 select jsonb_agg(item||jsonb_build_object('code',p.code) order by p.display_order)
 from jsonb_array_elements(private.phase3_base_catalog()) item join private.plans p on p.id=(item->>'id')::uuid
$$;
do $$declare src text:=pg_get_functiondef('private.resolve_effective_entitlements(uuid)'::regprocedure);
 marker text:='if a.professional_id is null and g.id is null and';
begin
 if position(marker in src)=0 then raise exception 'unexpected access resolver'; end if;
 execute replace(replace(src,marker,$patch$
 if (a.professional_id is null or (
 a.source='billing' and a.billing_mode='test' and st in ('expired','cancelled','suspended')
 and exists(select from private.plans where id=a.plan_id and code like 'v2\_%')
 and exists(select from private.billing_subscriptions b where b.professional_id=p_owner
   and b.mode='test' and b.state in ('cancelled','suspended') and not b.manual_hold)
 and not exists(select from private.billing_subscriptions b where b.professional_id=p_owner and (b.manual_hold or b.state in ('active','trial','grace')))
 )) and g.id is null and$patch$),$a$arrangement:='free';$a$,$b$arrangement:='free'; read_only:=false; end_time:=null;$b$);
end$$;

-- Sync only configured prices. Direct annual requests still fail closed.
do $$declare src text:=pg_get_functiondef('private.billing_subscription_before_retention(text,jsonb)'::regprocedure);
 marker text:='where p.active and not p.internal_only order by p.id,v.interval';
begin
 if position(marker in src)=0 then raise exception 'unexpected price sync'; end if;
 execute replace(src,marker,$patch$where p.active and not p.internal_only
 and (v.interval='monthly' or p.annual_price is not null) order by p.id,v.interval$patch$);
end$$;
