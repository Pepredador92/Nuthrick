begin;
\i scripts/phase3-local.sql
-- Disposable local fixture. No provider calls, real identities or clinical records.
create function pg_temp.assert_true(ok boolean,label text) returns void language plpgsql as $$begin if ok is distinct from true then raise exception 'ASSERTION: %',label; end if;end$$;
insert into auth.users(id,email,email_confirmed_at) values
 ('ba000000-0000-4000-8000-000000000001','billing-admin@example.test',now()),
 ('ba000000-0000-4000-8000-000000000002','billing-a@example.test',now()),
 ('ba000000-0000-4000-8000-000000000003','billing-b@example.test',now());
insert into private.platform_admins(user_id) values('ba000000-0000-4000-8000-000000000001');
set local request.jwt.claim.sub='ba000000-0000-4000-8000-000000000002';
select public.activate_registration_trial();
select pg_temp.assert_true(jsonb_array_length(public.plan_catalog())=4,'monthly catalog');
set local request.jwt.claim.sub='ba000000-0000-4000-8000-000000000003';
select public.activate_registration_trial();
update public.professional_profiles set onboarding_completed=true where id=auth.uid();
set local request.jwt.claim.sub='ba000000-0000-4000-8000-000000000002';
insert into private.billing_test_accounts(professional_id) values('ba000000-0000-4000-8000-000000000002'),('ba000000-0000-4000-8000-000000000003');
select pg_temp.assert_true(not has_function_privilege('authenticated','public.billing_server(text,jsonb)','EXECUTE'),'service RPC is not callable by professional');
select pg_temp.assert_true(not has_function_privilege('anon','public.my_billing()','EXECUTE'),'anonymous billing denied');
select pg_temp.assert_true(not has_table_privilege('authenticated','private.billing_payments','SELECT'),'direct private payments denied');

do $$declare owner uuid:='ba000000-0000-4000-8000-000000000002'; lk uuid:=gen_random_uuid(); op uuid:='bc000000-0000-4000-8000-000000000001'; ctx jsonb; es uuid:=(select id from private.plans where code='v2_plus'); begin
 perform private.billing_server('lock',jsonb_build_object('owner',owner,'lock_key',lk));
 ctx:=private.billing_server('prepare_checkout',jsonb_build_object('owner',owner,'lock_key',lk,'operation_key',op,'plan_id',es,'interval','monthly'));
 perform pg_temp.assert_true(ctx->'intent'->>'state'='reserved','checkout reserves usage');
 perform private.billing_server('customer_saved',jsonb_build_object('owner',owner,'lock_key',lk,'customer_id','cus_fixture_a'));
 perform private.billing_server('price_saved',jsonb_build_object('owner',owner,'lock_key',lk,'price_mapping_id',ctx->'price'->>'id','price_id','price_fixture_es_month'));
 perform private.billing_server('checkout_saved',jsonb_build_object('owner',owner,'lock_key',lk,'intent_id',op,'session_id','cs_fixture_a','url','https://checkout.stripe.com/c/pay/cs_fixture_a','expires_at',extract(epoch from now()+interval '35 minutes')));
 ctx:=private.billing_server('prepare_checkout',jsonb_build_object('owner',owner,'lock_key',lk,'operation_key',gen_random_uuid(),'plan_id',es,'interval','monthly'));
 perform pg_temp.assert_true(ctx->'intent'->>'id'=op::text,'checkout retry reuses reserved intent');
 perform pg_temp.assert_true(not exists(select 1 from private.professional_access where professional_id=owner),'checkout URL cannot activate access');
 perform private.billing_server('unlock',jsonb_build_object('owner',owner,'lock_key',lk));
end $$;

-- Monthly-only plans appear exactly once in the provider sync catalogue.
do $$declare
  owner uuid:='ba000000-0000-4000-8000-000000000002';
  actor uuid:='ba000000-0000-4000-8000-000000000001';
  lk uuid:=gen_random_uuid();
  catalog jsonb;
begin
  perform private.billing_server('lock',jsonb_build_object('owner',owner,'lock_key',lk));
  catalog:=private.billing_server('price_catalog',jsonb_build_object('owner',owner,'lock_key',lk,'actor',actor));
  perform pg_temp.assert_true(jsonb_array_length(catalog)=4,'monthly-only plans sync one price each');
  perform pg_temp.assert_true(not exists(select 1 from jsonb_array_elements(catalog) x where x->>'interval'<>'monthly'),'no annual price is requested for v2 plans');
  perform private.billing_server('unlock',jsonb_build_object('owner',owner,'lock_key',lk));
end$$;

create function pg_temp.snapshot(p_status text,p_invoice_status text,p_start timestamptz,p_end timestamptz,p_invoice text default 'in_fixture_a') returns jsonb language sql as $$
 select jsonb_build_object('id','sub_fixture_a','intent_id','bc000000-0000-4000-8000-000000000001','customer_id','cus_fixture_a','price_id','price_fixture_es_month','livemode',false,'status',p_status,'provider_status',p_status,'period_start',p_start,'period_end',p_end,'anchor',now()-interval '1 day','cancel_at_period_end',false,'pending_update',false,'latest_invoice',jsonb_build_object('id',p_invoice,'subscription_id','sub_fixture_a','customer_id','cus_fixture_a','price_id','price_fixture_es_month','status',p_invoice_status,'amount_due',14900,'amount_paid',case when p_invoice_status='paid' then 14900 else 0 end,'currency','MXN','created',p_start,'paid_at',case when p_invoice_status='paid' then p_start else null end,'period_start',p_start,'period_end',p_end,'hosted_url','https://invoice.stripe.com/i/fixture'))
$$;
create function pg_temp.event(p_id text,p_snapshot jsonb) returns jsonb language plpgsql as $$declare lk uuid:=gen_random_uuid(); ctx jsonb; begin
 ctx:=private.billing_server('claim_event',jsonb_build_object('event_id',p_id,'type','customer.subscription.updated','customer_id','cus_fixture_a','subscription_id','sub_fixture_a','created',extract(epoch from now()),'livemode',false,'lock_key',lk));
 if ctx->>'replay'='true' then return ctx; end if;
 return private.billing_server('apply',jsonb_build_object('event_id',p_id,'owner',ctx->>'owner','lock_key',lk,'subscription',p_snapshot)); end $$;
select pg_temp.event('evt_initial_incomplete',pg_temp.snapshot('incomplete','open',now()-interval '1 day',now()+interval '29 days'));
select pg_temp.assert_true(not exists(select 1 from private.professional_access where professional_id='ba000000-0000-4000-8000-000000000002'),'unpaid subscription cannot activate');
select pg_temp.event('evt_paid',pg_temp.snapshot('active','paid',now()-interval '1 day',now()+interval '29 days'));
select pg_temp.event('evt_paid',pg_temp.snapshot('active','paid',now()-interval '1 day',now()+interval '29 days'));
select pg_temp.assert_true((select included_credits=25 from private.ai_accounts where professional_id=auth.uid()),'monthly credits exactly once');
-- Test Clock can put Stripe's next period in the future relative to the local
-- database wall clock. In this disposable transaction only, pass the provider
-- period start to the allocator so the webhook apply path can be tested at renewal.
do $$declare definition text:=pg_get_functiondef('private.billing_apply(jsonb)'::regprocedure); marker text:='private.allocate_plan_month(owner,now())'; begin
 if position(marker in definition)=0 then raise exception 'unexpected billing allocator call'; end if;
 execute replace(definition,marker,'private.allocate_plan_month(owner,period_start)');
end$$;
select pg_temp.event(
 'evt_paid_renewal',
 pg_temp.snapshot(
  'active','paid',
  (select credit_anchor_at+interval '1 month' from private.billing_subscriptions where provider_subscription_id='sub_fixture_a'),
  (select credit_anchor_at+interval '2 months' from private.billing_subscriptions where provider_subscription_id='sub_fixture_a'),
  'in_fixture_renewal'
 )
);
select pg_temp.assert_true(
 (select included_credits=25 and billing_period_start=(select credit_anchor_at+interval '1 month' from private.billing_subscriptions where provider_subscription_id='sub_fixture_a') from private.ai_accounts where professional_id='ba000000-0000-4000-8000-000000000002'),
 'renewal webhook allocates the next period once'
);
select pg_temp.event(
 'evt_paid_renewal_duplicate',
 pg_temp.snapshot(
  'active','paid',
  (select credit_anchor_at+interval '1 month' from private.billing_subscriptions where provider_subscription_id='sub_fixture_a'),
  (select credit_anchor_at+interval '2 months' from private.billing_subscriptions where provider_subscription_id='sub_fixture_a'),
  'in_fixture_renewal_duplicate'
 )
);
select pg_temp.assert_true(
 (select count(*)=2 from private.ai_credit_ledger where professional_id='ba000000-0000-4000-8000-000000000002' and type='PLAN_ALLOCATION'),
 'duplicate renewal event does not allocate another monthly period'
);
-- A paid account can already have more than the later Gratis limit. Cancellation
-- must preserve those records, keep them usable, and prevent a new patient until
-- the account is back under its ten active-patient cap.
insert into public.patients(professional_id,full_name)
select auth.uid(),'Fixture patient '||n from generate_series(1,11) n;
select pg_temp.assert_true((select count(*)=11 from public.patients where professional_id=auth.uid() and status='active' and deleted_at is null and archived_at is null),'paid account has eleven active patients before cancellation');
do $$declare
  owner uuid:=auth.uid(); lk uuid:=gen_random_uuid(); ctx jsonb; offer private.plans;
begin
  perform pg_temp.assert_true(private.resolve_effective_entitlements(owner)->'values' @> '{"patients.limit":"unlimited","ai.monthly_credits":25}', 'AI Plus rights');
  perform private.billing_server('lock',jsonb_build_object('owner',owner,'lock_key',lk));
  for offer in select * from private.plans where code in ('v2_expansion','v2_esencial','v2_profesional') loop
    ctx:=private.billing_server('prepare_operation',jsonb_build_object(
      'owner',owner,'lock_key',lk,'operation_key',gen_random_uuid(),'actor',owner,'action','change',
      'request',jsonb_build_object('plan_id',offer.id,'interval','monthly')));
    perform pg_temp.assert_true(ctx->'current_price'->>'rank'=ctx->'target_price'->>'rank','no immediate charge');
    perform pg_temp.assert_true((ctx->'target_price'->>'amount')::numeric=offer.monthly_price*100,'monthly amount');
  end loop;
  perform private.billing_server('unlock',jsonb_build_object('owner',owner,'lock_key',lk));
end$$;
select pg_temp.event('evt_end',pg_temp.snapshot('ended','paid',now()-interval '1 day',now()+interval '29 days')||'{"provider_status":"canceled"}'::jsonb);
select pg_temp.assert_true(private.resolve_effective_entitlements(auth.uid()) @> '{"arrangement":"free","read_only":false,"allowed":true}', 'return to free');
select pg_temp.assert_true((private.resolve_effective_entitlements(auth.uid())->'values'->>'patients.limit')::integer=10,'free patient limit after cancellation');
select pg_temp.assert_true((select count(*)=11 from public.patients where professional_id=auth.uid() and status='active' and deleted_at is null and archived_at is null),'cancellation preserves eleven active patient records');
do $$declare blocked boolean:=false; begin
 begin
   insert into public.patients(professional_id,full_name) values(auth.uid(),'Fixture patient over limit');
 exception when others then
   if sqlerrm='patients_limit_reached' then blocked:=true; else raise; end if;
 end;
 perform pg_temp.assert_true(blocked,'cannot add a twelfth patient while over free limit');
end$$;
create function pg_temp.ok(v boolean,label text) returns void language plpgsql as $$begin if v is distinct from true then raise exception 'ASSERTION: %',label;end if;end$$;
create function pg_temp.prepare(owner uuid,pkg uuid,code text default '',operation uuid default gen_random_uuid()) returns uuid language plpgsql as $$declare lk uuid:=gen_random_uuid();ctx jsonb;pid uuid;begin
 perform public.billing_server('lock',jsonb_build_object('owner',owner,'lock_key',lk));
 ctx:=public.billing_server('credit_prepare',jsonb_build_object('owner',owner,'lock_key',lk,'package_id',pkg,'code',code,'operation_key',operation));pid:=(ctx->'purchase'->>'id')::uuid;
 perform public.billing_server('customer_saved',jsonb_build_object('owner',owner,'lock_key',lk,'customer_id','cus_credit_'||owner));
 perform public.billing_server('credit_price_saved',jsonb_build_object('owner',owner,'lock_key',lk,'price_mapping_id',ctx->'price'->>'id','price_id','price_credit_'||(ctx->'price'->>'id')));
 perform public.billing_server('credit_checkout_saved',jsonb_build_object('owner',owner,'lock_key',lk,'purchase_id',pid,'checkout_id','cs_credit_'||pid,'url','https://checkout.stripe.com/c/pay/fixture','expires_at',extract(epoch from now()+interval '35 minutes')));
 perform public.billing_server('unlock',jsonb_build_object('owner',owner,'lock_key',lk));return pid;end$$;
create function pg_temp.snapshot(pid uuid) returns jsonb language sql as $$select jsonb_build_object('mode','payment','checkout_id',p.provider_checkout_id,'checkout_status','complete','purchase_id',p.id,'owner',p.professional_id,'customer_id',c.provider_customer_id,'payment_id','pi_credit_'||p.id,'charge_id','ch_credit_'||p.id,'price_id',m.provider_price_id,'quantity',1,'currency',p.currency,'amount_total',p.expected_amount,'amount_paid',p.expected_amount,'paid',true,'paid_at',now(),'payment_failed',false,'amount_refunded',0,'refund_pending',false,'dispute_id',null,'dispute_status',null,'livemode',false) from private.ai_credit_purchases p join private.billing_customers c using(professional_id) join private.ai_credit_price_mappings m on m.id=p.price_mapping_id where p.id=pid$$;
create function pg_temp.event(pid uuid,eid text,overrides jsonb default '{}') returns jsonb language plpgsql as $$declare lk uuid:=gen_random_uuid();s jsonb:=pg_temp.snapshot(pid)||overrides;ctx jsonb;begin
 ctx:=public.billing_server('claim_event',jsonb_build_object('event_id',eid,'type','checkout.session.completed','customer_id',s->>'customer_id','checkout_id',s->>'checkout_id','payment_id',s->>'payment_id','created',extract(epoch from now()),'livemode',false,'lock_key',lk));
 if ctx->>'replay'='true' then return ctx;end if;
 perform pg_temp.ok(ctx->'credit_purchase'->>'id'=pid::text,'gateway finds bound purchase');
 return public.billing_server('credit_apply',jsonb_build_object('owner',ctx->>'owner','lock_key',lk,'purchase_id',pid,'event_id',eid,'payment',s));end$$;

set local request.jwt.claim.sub='ba000000-0000-4000-8000-000000000003';
do $$declare purchase uuid; begin
 perform pg_temp.ok(private.resolve_effective_entitlements(auth.uid())->>'arrangement'='free','free buyer');
 purchase:=pg_temp.prepare(auth.uid(),(select id from private.ai_credit_packages where code='V2_SMART'));
 perform pg_temp.ok((select expected_amount=9900 from private.ai_credit_purchases where id=purchase),'MXN 99');
 perform pg_temp.event(purchase,'evt_smart');
 perform pg_temp.event(purchase,'evt_smart_dup');
 perform pg_temp.ok((select purchased_credits=10 from private.ai_accounts where professional_id=auth.uid()),'only ten credits');
 perform pg_temp.ok(private.resolve_effective_entitlements(auth.uid())->>'arrangement'='free','purchase preserves free');
end$$;
rollback;
