begin;
-- Purchased and monthly balances retain their original units and history.
create table private.ai_bonus_lots (
  professional_id uuid not null references private.ai_accounts(professional_id),
  operation_key uuid not null,
  source text not null check(source in ('welcome','promotion','reward')),
  campaign_id uuid,
  amount numeric(14,3) not null check(amount>0 and amount<=1000000),
  remaining numeric(14,3) not null check(remaining between 0 and amount),
  reserved numeric(14,3) not null default 0 check(reserved between 0 and remaining),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null check(isfinite(expires_at) and expires_at>created_at),
  primary key(professional_id,operation_key)
);
create index ai_bonus_expiry on private.ai_bonus_lots(professional_id,expires_at) where remaining>0;
alter table private.ai_bonus_lots enable row level security;
revoke all on private.ai_bonus_lots from public,anon,authenticated,service_role;
alter table private.ai_credit_ledger
  add column bonus_delta numeric(14,3) not null default 0,
  add column reserved_bonus_delta numeric(14,3) not null default 0,
  add column wallet_parts jsonb,
  drop constraint ai_credit_ledger_type_check,
  add constraint ai_credit_ledger_type_check check(type in
   ('PLAN_ALLOCATION','PURCHASE','USAGE','REFUND','REFUND_REVERSAL','ADMIN_ADJUSTMENT','RESERVE','RELEASE','BONUS','AI_COMPENSATION'));

-- Internal only. Callers must use a stable key and expiry from the qualifying event.
create function private.grant_ai_bonus(p_owner uuid,p_key uuid,p_source text,p_amount numeric,p_expiry timestamptz,p_campaign uuid default null)
returns boolean language plpgsql security definer set search_path='' as $$
declare prior private.ai_bonus_lots;
begin
  if p_amount is null or p_amount<>round(p_amount,3) then raise exception 'invalid_bonus'; end if;
  insert into private.ai_accounts(professional_id) values(p_owner) on conflict do nothing;
  perform 1 from private.ai_accounts where professional_id=p_owner for update;
  select * into prior from private.ai_bonus_lots where professional_id=p_owner and operation_key=p_key;
  if found then
    if (prior.source,prior.amount,prior.expires_at,prior.campaign_id) is distinct from
       (p_source,p_amount,p_expiry,p_campaign) then raise exception 'idempotency_conflict'; end if;
    return false;
  end if;
  if exists(select 1 from private.ai_credit_ledger where professional_id=p_owner and operation_key=p_key)
    then raise exception 'idempotency_conflict'; end if;
  insert into private.ai_bonus_lots(professional_id,operation_key,source,amount,remaining,expires_at,campaign_id)
    values(p_owner,p_key,p_source,p_amount,p_amount,p_expiry,p_campaign);
  insert into private.ai_credit_ledger(professional_id,operation_key,type,bonus_delta,wallet_parts)
    values(p_owner,p_key,'BONUS',p_amount,jsonb_build_array(jsonb_build_object('source',p_source,'lot',p_key,'amount',p_amount,'expires_at',p_expiry)));
  return true;
end $$;

create function private.ai_bonus_available(p_owner uuid) returns numeric language sql stable set search_path='' as $$
  select coalesce(sum(remaining-reserved),0) from private.ai_bonus_lots
  where professional_id=p_owner and remaining>0 and expires_at>now()
$$;

-- ai_server holds the account lock across reservation, dispatch checks and ledger writes.
create function private.ai_hold_expiring(p_owner uuid,p_needed numeric)
returns jsonb language plpgsql set search_path='' as $$
declare item record; take numeric; parts jsonb:='[]'; plan numeric:=0; bonus numeric:=0;
begin
  for item in
    select operation_key,source,expires_at,remaining-reserved as available from private.ai_bonus_lots
      where professional_id=p_owner and expires_at>now() and remaining>reserved
    union all
    select null,'membership',billing_period_end,included_credits-reserved_included from private.ai_accounts
      where professional_id=p_owner and billing_period_end>now() and included_credits>reserved_included
    order by expires_at,operation_key
  loop
    exit when p_needed<=0;
    take:=least(p_needed,item.available);
    if item.operation_key is null then plan:=take;
    else
      update private.ai_bonus_lots set reserved=reserved+take where professional_id=p_owner and operation_key=item.operation_key;
      bonus:=bonus+take;
    end if;
    parts:=parts||jsonb_build_object('lot',item.operation_key,'source',item.source,'amount',take,'expires_at',item.expires_at);
    p_needed:=p_needed-take;
  end loop;
  return jsonb_build_object('plan',plan,'bonus',bonus,'parts',parts);
end $$;

-- Settle strictly against the original holds, even across an expiration boundary.
create function private.ai_use_expiring(p_owner uuid,p_generation uuid,p_reserved numeric,p_charge numeric)
returns jsonb language plpgsql set search_path='' as $$
declare held private.ai_credit_ledger; part jsonb; used jsonb:='[]'; take numeric; plan numeric:=0; bonus numeric:=0;
begin
  select * into strict held from private.ai_credit_ledger where professional_id=p_owner and generation_id=p_generation and type='RESERVE';
  if held.wallet_parts is null then plan:=least(p_reserved,p_charge);
  else
    for part in select value from jsonb_array_elements(held.wallet_parts) loop
      take:=least(p_charge,(part->>'amount')::numeric);
      if part->>'lot' is null then plan:=take;
      else
        update private.ai_bonus_lots set reserved=reserved-(part->>'amount')::numeric,remaining=remaining-take
          where professional_id=p_owner and operation_key=(part->>'lot')::uuid;
        if not found then raise exception 'missing_credit_lot'; end if;
        bonus:=bonus+take;
      end if;
      if take>0 then used:=used||(part||jsonb_build_object('amount',take)); end if;
      p_charge:=p_charge-take;
    end loop;
  end if;
  return jsonb_build_object('plan',plan,'bonus',bonus,'parts',used,'held',held.wallet_parts,'held_bonus',held.reserved_bonus_delta);
end $$;

revoke all on function private.grant_ai_bonus(uuid,uuid,text,numeric,timestamptz,uuid),
 private.ai_bonus_available(uuid), private.ai_hold_expiring(uuid,numeric),
 private.ai_use_expiring(uuid,uuid,numeric,numeric) from public,anon,authenticated,service_role;

-- Patch only the accounting expressions. Abort on drift rather than replacing clinical or provider checks.
create function pg_temp.wallet_patch(fn regprocedure,needle text,replacement text) returns void language plpgsql as $$
declare body text:=pg_get_functiondef(fn);
begin
 if position(needle in body)=0 then raise exception 'wallet_base_changed % %',fn,needle; end if;
 execute replace(body,needle,replacement);
end $$;

do $$
declare fn regprocedure:='public.ai_server_before_simulator(text,uuid,jsonb)';
begin
 perform pg_temp.wallet_patch(fn,'snapshot jsonb;','wallet jsonb; rb numeric; hb numeric; snapshot jsonb;');
 perform pg_temp.wallet_patch(fn,'+a.purchased_credits-a.reserved_purchased);',
   '+a.purchased_credits-a.reserved_purchased+private.ai_bonus_available(p_owner));');
 perform pg_temp.wallet_patch(fn,'ri := least(needed,case when a.billing_period_end > now() then a.included_credits-a.reserved_included else 0 end);',
   $p$wallet:=private.ai_hold_expiring(p_owner,needed);
   ri:=(wallet->>'plan')::numeric; rb:=(wallet->>'bonus')::numeric;$p$);
 perform pg_temp.wallet_patch(fn,'rp := needed-ri;', 'rp := needed-ri-rb;');
 -- Generations preserve the combined expiring ceiling for daily limits and cost caps.
 perform pg_temp.wallet_patch(fn,'''reserved'',ri,rp,cost,reservation_time','''reserved'',ri+rb,rp,cost,reservation_time');
 perform pg_temp.wallet_patch(fn,'reserved_purchased_delta,feature,generation_id,operation_key) values(p_owner,''RESERVE'',ri,rp,',
   'reserved_purchased_delta,reserved_bonus_delta,wallet_parts,feature,generation_id,operation_key) values(p_owner,''RESERVE'',ri,rp,rb,wallet->''parts'',');
 perform pg_temp.wallet_patch(fn,'ri := least(charge,g.reserved_included); rp := charge-ri;',
   $p$wallet:=private.ai_use_expiring(p_owner,g.id,g.reserved_included,charge);
   ri:=(wallet->>'plan')::numeric; rb:=(wallet->>'bonus')::numeric;
   hb:=(wallet->>'held_bonus')::numeric; rp:=charge-ri-rb;$p$);
 perform pg_temp.wallet_patch(fn,'reserved_included=reserved_included-g.reserved_included,','reserved_included=reserved_included-g.reserved_included+hb,');
 perform pg_temp.wallet_patch(fn,'purchased_delta,feature,generation_id,operation_key) values(p_owner,''USAGE'',-ri,-rp,',
   'purchased_delta,bonus_delta,wallet_parts,feature,generation_id,operation_key) values(p_owner,''USAGE'',-ri,-rp,-rb,wallet->''parts'',');
 perform pg_temp.wallet_patch(fn,'reserved_purchased_delta,feature,generation_id,operation_key) values(p_owner,''RELEASE'',-g.reserved_included,-g.reserved_purchased,',
   'reserved_purchased_delta,reserved_bonus_delta,wallet_parts,feature,generation_id,operation_key) values(p_owner,''RELEASE'',hb-g.reserved_included,-g.reserved_purchased,-hb,wallet->''held'',');
end $$;

-- Honor historical refunds and restore each new temporary credit to its original lot.
create function private.restore_ai_usage(p_owner uuid,p_key uuid,p_generation uuid,p_debit numeric)
returns void language plpgsql set search_path='' as $$
declare usage_row private.ai_credit_ledger; part jsonb; period_end timestamptz; plan numeric:=0;
begin
 select billing_period_end into strict period_end from private.ai_accounts where professional_id=p_owner for update;
 select * into strict usage_row from private.ai_credit_ledger where professional_id=p_owner and generation_id=p_generation and type='USAGE';
 if exists(select 1 from private.ai_credit_ledger where professional_id=p_owner and operation_key=p_key and type in ('ADMIN_ADJUSTMENT','AI_COMPENSATION')) then return; end if;
 if usage_row.wallet_parts is null then
   perform private.adjust_ai_credits(p_owner,p_key,p_debit);
   return;
 end if;
 for part in select value from jsonb_array_elements(usage_row.wallet_parts) loop
   if part->>'lot' is null then
     if (part->>'expires_at')::timestamptz=period_end then plan:=(part->>'amount')::numeric; end if;
   else
     update private.ai_bonus_lots set remaining=remaining+(part->>'amount')::numeric
       where professional_id=p_owner and operation_key=(part->>'lot')::uuid;
     if not found then raise exception 'missing_credit_lot'; end if;
   end if;
 end loop;
 update private.ai_accounts set included_credits=included_credits+plan,
   purchased_credits=purchased_credits-usage_row.purchased_delta where professional_id=p_owner;
 insert into private.ai_credit_ledger(professional_id,type,operation_key,generation_id,included_delta,purchased_delta,bonus_delta,wallet_parts)
 values(p_owner,'AI_COMPENSATION',p_key,p_generation,plan,-usage_row.purchased_delta,-usage_row.bonus_delta,usage_row.wallet_parts);
end $$;
revoke all on function private.restore_ai_usage(uuid,uuid,uuid,numeric) from public,anon,authenticated,service_role;

do $$
declare fn regprocedure;
begin
 foreach fn in array array['private.ai_refund_invalid_pes(uuid,uuid)'::regprocedure,'private.ai_refund_objective_output(uuid,uuid)'::regprocedure] loop
   perform pg_temp.wallet_patch(fn,'sum(included_delta+purchased_delta)','sum(included_delta+purchased_delta+bonus_delta)');
   perform pg_temp.wallet_patch(fn,'private.adjust_ai_credits(p_owner,refund_key,debit)','private.restore_ai_usage(p_owner,refund_key,g.id,debit)');
 end loop;
end $$;

create function private.ai_wallet(p_owner uuid) returns jsonb language sql stable set search_path='' as $$
 with extras as (
   select source,expires_at,remaining-reserved as available,reserved
   from private.ai_bonus_lots where professional_id=p_owner and remaining>0
 ), totals as (
   select coalesce(sum(available) filter(where expires_at>now()),0) as bonus,
     coalesce(sum(reserved),0) as held,
     coalesce(jsonb_agg(jsonb_build_object('source',source,'available',available,'expires_at',expires_at)
       order by expires_at,source) filter(where expires_at>now() and available>0),'[]') as lots
   from extras
 ), account as (
   select case when billing_period_end>now() then included_credits-reserved_included else 0 end as plan,
     purchased_credits-reserved_purchased as additional, reserved_purchased+reserved_included as held_base,
     enabled, billing_period_end from private.ai_accounts where professional_id=p_owner
 )
 select jsonb_build_object(
   'bonus',bonus,'lots',lots,'reserved',coalesce(held_base,0)+held,
   'available',case when enabled and additional>=0 and not exists(
      select 1 from private.ai_credit_purchases where professional_id=p_owner and status='in_review')
      then plan+additional+bonus else 0 end)
 from totals left join account on true
$$;
revoke all on function private.ai_wallet(uuid) from public,anon,authenticated,service_role;
-- Only own successful requests inform estimates. Never expose model prices or clinical content.
create function private.ai_credit_estimates(p_owner uuid) returns jsonb language sql stable set search_path='' as $$
 select coalesce(jsonb_agg(jsonb_build_object(
   'feature',c.feature,'average',recent.average,
   'ceiling',case when c.token_policy='fixed' then greatest(0.001,
     ceil((c.max_input_tokens*c.input_usd_per_million+c.max_output_tokens*c.output_usd_per_million)
       *c.credits_per_usd*c.credit_multiplier/1000)/1000) end
 ) order by c.feature),'[]')
 from private.ai_feature_config c left join lateral (
   select case when count(*)>=3 then round(avg(charged_credits),3) end as average
   from private.ai_generations where professional_id=p_owner and feature=c.feature and status='succeeded'
     and started_at>=now()-interval '30 days' and charged_credits>0 and model=c.model
 ) recent on true
 where c.enabled and c.execution_mode='real' and private.ai_feature_allowed(p_owner,c.feature)
$$;
revoke all on function private.ai_credit_estimates(uuid) from public,anon,authenticated,service_role;

create or replace function private.ai_balance() returns jsonb language sql security definer set search_path='' as $$
 select jsonb_build_object('available_credits',w->'available','reserved_credits',w->'reserved','estimates',private.ai_credit_estimates(auth.uid()))
 from (select private.ai_wallet(auth.uid()) w) a
$$;

do $$
declare fn regprocedure:='private.credit_purchase_summary(uuid)';
begin
 perform pg_temp.wallet_patch(fn,$p$"in_review":false}'),$p$,$p$"in_review":false}')||private.ai_wallet(p_owner)||jsonb_build_object('estimates',private.ai_credit_estimates(p_owner)),$p$);
 perform pg_temp.wallet_patch(fn,'included_delta,purchased_delta,credit_purchase_id','included_delta,purchased_delta,bonus_delta,wallet_parts->0->>''source'' as source,credit_purchase_id');
 fn:='private.admin_ai_summary(uuid)';
 perform pg_temp.wallet_patch(fn,$p$'available',coalesce((select (case when billing_period_end>now() then included_credits-reserved_included else 0 end)+purchased_credits-reserved_purchased from private.ai_accounts where professional_id=p_owner),0)$p$,
   $p$'available',private.ai_wallet(p_owner)->'available','bonus',private.ai_bonus_available(p_owner)$p$);
 perform pg_temp.wallet_patch(fn,'select type,included_delta,purchased_delta,created_at','select type,included_delta,purchased_delta,bonus_delta,created_at');
 perform pg_temp.wallet_patch('private.admin_professional_row(uuid)',
   'coalesce((select (case when billing_period_end>now() then included_credits-reserved_included else 0 end)+purchased_credits-reserved_purchased from private.ai_accounts where professional_id=p.id),0)',
   'private.ai_wallet(p.id)->''available''');
 perform pg_temp.wallet_patch('private.admin_ai_operations(text,jsonb)',
   '''reserved'',coalesce((select sum(reserved_included',
   '''bonus'',coalesce((select sum(remaining) from private.ai_bonus_lots where expires_at>now()),0),''reserved'',coalesce((select sum(reserved_included');
 perform pg_temp.wallet_patch('private.admin_ai_operations(text,jsonb)',
   'coalesce((select sum(reserved_included+reserved_purchased) from private.ai_accounts),0)',
   'coalesce((select sum(reserved_included+reserved_purchased) from private.ai_accounts),0)+coalesce((select sum(reserved) from private.ai_bonus_lots),0)');
end $$;
drop function pg_temp.wallet_patch(regprocedure,text,text);
commit;
