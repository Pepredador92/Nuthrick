begin;
-- Disposable local DB only. Synthetic pricing, no network or external provider.
update private.free_access_release set enabled=true;
update private.ai_live_pilot_configuration set production_enabled=true;
update private.ai_feature_config set enabled=true,model='synthetic-model',pricing_version='synthetic',
 input_usd_per_million=1,cached_usd_per_million=0.1,output_usd_per_million=2,credits_per_usd=100,credit_multiplier=1,
 max_input_tokens=8000,max_output_tokens=2000,token_policy='fixed' where feature='recall_24h';
insert into auth.users(id,email,email_confirmed_at) values('db770000-0000-4000-8000-000000000011','wallet@example.test',now());
set local request.jwt.claim.sub='db770000-0000-4000-8000-000000000011';
select public.activate_registration_trial();
insert into private.ai_processing_consents(professional_id,notice_version,patient_authorization_confirmed)
 select auth.uid(),consent_version,true from private.ai_live_pilot_configuration where id;
insert into private.ai_pilot_limits(professional_id,enabled,max_total_generations,max_daily_generations,max_daily_credits,ends_at)
 values(auth.uid(),true,100,100,100,null);
do $$
declare owner uuid:=auth.uid(); key uuid:=gen_random_uuid(); expiry timestamptz:=now()+interval '1 day';
  payload jsonb; gen uuid; result jsonb; bal jsonb;
begin
  if has_function_privilege('authenticated','private.grant_ai_bonus(uuid,uuid,text,numeric,timestamptz,uuid)','execute')
    or has_table_privilege('authenticated','private.ai_bonus_lots','select') then raise exception 'client access'; end if;
  perform private.grant_credits_for_period(owner,gen_random_uuid(),'PURCHASE',10,null,null,now());
  perform private.grant_credits_for_period(owner,gen_random_uuid(),'PLAN_ALLOCATION',0.03,now(),now()+interval '2 days',now());
  -- A queued generation created before wallet_parts existed must settle unchanged.
  gen:=gen_random_uuid();
  insert into private.ai_generations(id,professional_id,idempotency_key,request_hash,feature,provider,model,
    prompt_version,config_snapshot,status,reserved_included,reserved_purchased,estimated_cost,started_at)
  select gen,owner,gen_random_uuid(),repeat('b',64),feature,provider,model,prompt_version,to_jsonb(c),
    'reserved',0.03,1.17,0.012,now() from private.ai_feature_config c where feature='recall_24h';
  update private.ai_accounts set reserved_included=0.03,reserved_purchased=1.17 where professional_id=owner;
  insert into private.ai_credit_ledger(professional_id,type,reserved_included_delta,reserved_purchased_delta,feature,generation_id,operation_key)
    values(owner,'RESERVE',0.03,1.17,'recall_24h',gen,gen);
  perform public.ai_server('settle',owner,jsonb_build_object('generation_id',gen,'status','failed','input_tokens',0,'output_tokens',0,'cached_tokens',0));
  if not (public.ai_balance() @> '{"available_credits":10.03,"reserved_credits":0}') then raise exception 'legacy hold lost'; end if;
  perform private.grant_ai_bonus(owner,key,'welcome',0.04,expiry);
  if private.grant_ai_bonus(owner,key,'welcome',0.04,expiry) then raise exception 'duplicate'; end if;
  begin perform private.grant_ai_bonus(owner,key,'welcome',1,expiry); raise exception 'mismatch accepted';
  exception when others then if sqlerrm<>'idempotency_conflict' then raise; end if; end;
  perform private.grant_ai_bonus(owner,gen_random_uuid(),'reward',0.1,expiry+interval '3 days');
  perform private.grant_ai_bonus(owner,gen_random_uuid(),'promotion',0.2,expiry+interval '4 days');
  bal:=public.my_ai_credits()->'balances';
  if not coalesce(bal @> '{"bonus":0.34,"available":10.37,"reserved":0}',false)
    or public.my_billing()->'credits' is distinct from bal then raise exception 'bad balances %',bal; end if;
  payload:=jsonb_build_object('feature','recall_24h','idempotency_key',gen_random_uuid(),'request_hash',repeat('a',64),
    'config',(select to_jsonb(c) from private.ai_feature_config c where feature='recall_24h'));
  result:=public.ai_server('reserve',owner,payload);
  gen:=(result->'generation'->>'id')::uuid;
  if public.ai_server('reserve',owner,payload)->>'created'<>'false' then raise exception 'double hold'; end if;
  if not (public.ai_balance() @> '{"available_credits":9.17,"reserved_credits":1.2}') then raise exception 'reservation %',public.ai_balance(); end if;
  perform public.ai_server('claim',owner,jsonb_build_object('generation_id',gen));
  result:=jsonb_build_object('generation_id',gen,'status','succeeded','input_tokens',1000,'output_tokens',100,'cached_tokens',500);
  perform public.ai_server('settle',owner,result);
  perform public.ai_server('settle',owner,result);
  bal:=public.my_ai_credits()->'balances';
  if not (bal @> '{"available":10.295,"reserved":0,"additional":10,"included":0,"bonus":0.295}')
    or (select remaining from private.ai_bonus_lots where professional_id=owner and source='reward')<>0.095
    then raise exception 'wrong settlement %',bal; end if;
  key:=gen_random_uuid();
  perform private.restore_ai_usage(owner,key,gen,0.075);
  perform private.restore_ai_usage(owner,key,gen,0.075);
  if not (public.ai_balance() @> '{"available_credits":10.37,"reserved_credits":0}') then raise exception 'refund'; end if;
  result:=public.ai_server('reserve',owner,payload||jsonb_build_object('idempotency_key',gen_random_uuid()));
  gen:=(result->'generation'->>'id')::uuid;
  update private.ai_bonus_lots set created_at=now()-interval '5 days',expires_at=now()-interval '1 hour'
    where professional_id=owner and source='welcome';
  perform public.ai_server('settle',owner,jsonb_build_object('generation_id',gen,'status','failed','input_tokens',0,'output_tokens',0,'cached_tokens',0));
  if not (public.ai_balance() @> '{"available_credits":10.33,"reserved_credits":0}') then raise exception 'expired lot restored'; end if;
  -- Old purchased credits pay only the portion above all expiring sources.
  result:=public.ai_server('reserve',owner,payload||jsonb_build_object('idempotency_key',gen_random_uuid()));
  gen:=(result->'generation'->>'id')::uuid;
  perform public.ai_server('claim',owner,jsonb_build_object('generation_id',gen));
  perform public.ai_server('settle',owner,jsonb_build_object('generation_id',gen,'status','succeeded','input_tokens',8000,'output_tokens',2000,'cached_tokens',0));
  if not (public.my_ai_credits()->'balances' @> '{"available":9.13,"additional":9.13,"included":0,"bonus":0,"reserved":0}')
    then raise exception 'purchase remainder %',public.ai_balance(); end if;
  perform private.adjust_ai_credits(owner,gen_random_uuid(),-9.13);
  perform private.grant_ai_bonus(owner,gen_random_uuid(),'promotion',1,expiry);
  begin
    perform public.ai_server('reserve',owner,payload||jsonb_build_object('idempotency_key',gen_random_uuid()));
    raise exception 'overspent';
  exception when others then if sqlerrm<>'insufficient_credits' then raise; end if; end;
  if not (public.ai_balance() @> '{"available_credits":1,"reserved_credits":0}') then raise exception 'hold leaked'; end if;
  perform private.grant_ai_bonus(owner,gen_random_uuid(),'promotion',0.2,expiry);
  result:=public.ai_server('reserve',owner,payload||jsonb_build_object('idempotency_key',gen_random_uuid()));
  if not (public.ai_balance() @> '{"available_credits":0,"reserved_credits":1.2}') then raise exception 'bonus only'; end if;
  if not (private.admin_ai_summary(owner) @> '{"available":0,"bonus":0}') then raise exception 'admin totals'; end if;
  if not exists(select 1 from private.ai_credit_ledger where professional_id=owner and type='USAGE' and purchased_delta=-0.87 and bonus_delta=-0.3)
    then raise exception 'ledger out of sync'; end if;
end $$;
set local role authenticated;
do $$begin
  if not (public.my_ai_credits()->'balances' @> '{"available":0,"reserved":1.2}') then raise exception 'owner permissions'; end if;
end$$;
set local request.jwt.claim.sub='db770000-0000-4000-8000-000000000099';
do $$begin
  if exists(select 1 from jsonb_array_elements(public.my_ai_credits()->'balances'->'lots')) then raise exception 'cross-account lots'; end if;
end$$;
rollback;
\echo PASS wallet credit sources, FEFO, retry, charge, release, refund and expiration
