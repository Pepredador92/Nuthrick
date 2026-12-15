-- Allow public plans without annual pricing while preserving legacy annual plans.
begin;

do $$
declare
  definition text;
  old_catalog text:= $old$from private.plans p cross join (values('monthly'),('annual'))v(interval) where p.active and not p.internal_only order by p.id,v.interval loop$old$;
  new_catalog text:= $new$from private.plans p cross join lateral (
    select 'monthly'::text as interval
    union all select 'annual'::text where p.annual_price is not null
  ) v where p.active and not p.internal_only order by p.id,v.interval loop$new$;
  old_sales_inspection text:= $old$for p in select plan.id,v.interval from private.plans plan cross join (values('monthly'),('annual')) v(interval)
    where plan.active and not plan.internal_only order by plan.id,v.interval loop$old$;
  new_sales_inspection text:= $new$for p in select plan.id,v.interval from private.plans plan cross join lateral (
    select 'monthly'::text as interval
    union all select 'annual'::text where plan.annual_price is not null
  ) v where plan.active and not plan.internal_only order by plan.id,v.interval loop$new$;
  old_commercial_check text:= $old$case when (select count(*) from private.plans where active and not internal_only)=2 and (select count(*) from private.plans where code='esencial' and monthly_price=349 and annual_price=3490 and currency='MXN')=1 and (select count(*) from private.plans where code='profesional' and monthly_price=499 and annual_price=4990 and currency='MXN')=1 then 'ready' else 'blocked' end$old$;
  new_commercial_check text:= $new$case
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
  commercial_marker text:= $marker$checks:=jsonb_build_array($marker$;
  commercial_object text:= $entry$jsonb_build_object('key','commercial_plans','label','Planes comerciales','status',$entry$||new_commercial_check||$entry$,'detail','Catálogo legado validado o catálogo v2 mensual validado.')$entry$;
  old_live_count text:= $old$(select count(*)=2 from private.plans where active and not internal_only) and not exists$old$;
  new_live_count text:= $new$exists(select 1 from private.plans where active and not internal_only) and not exists$new$;
  old_readiness text:= $old$and exists(select 1 from private.plans where active and not internal_only) and not exists(select 1 from private.plans p cross join(values('monthly'),('annual'))i(interval) where p.active and not p.internal_only and not exists(select 1 from private.billing_price_mappings m where m.mode='live' and m.plan_id=p.id and m.interval=i.interval and m.amount=round(100*case i.interval when 'monthly' then p.monthly_price else p.annual_price end) and m.currency=p.currency and m.provider_price_id is not null and m.provider_product_id is not null and c.last_inspection->'price_mapping_ids' ? m.id::text)$old$;
  new_readiness text:= $new$and exists(select 1 from private.plans where active and not internal_only) and not exists(
    select 1 from private.plans p
    cross join lateral (
      select 'monthly'::text as interval
      union all select 'annual'::text where p.annual_price is not null
    ) i
    where p.active and not p.internal_only
      and not exists(
        select 1 from private.billing_price_mappings m
        where m.mode='live' and m.plan_id=p.id and m.interval=i.interval
          and m.amount=round(100*case i.interval when 'monthly' then p.monthly_price else p.annual_price end)
          and m.currency=p.currency and m.provider_price_id is not null and m.provider_product_id is not null
          and c.last_inspection->'price_mapping_ids' ? m.id::text
      )
  $new$;
begin
  if to_regprocedure('private.billing_subscription_before_retention(text,jsonb)') is null
     or to_regprocedure('private.billing_pilot_readiness()') is null
     or to_regprocedure('private.billing_server_before_simulator(text,jsonb)') is null then
    raise exception 'monthly_only_plan_support_prerequisites_missing';
  end if;

  definition:=pg_get_functiondef('private.billing_subscription_before_retention(text,jsonb)'::regprocedure);
  if position(new_catalog in definition)=0 then
    if position(old_catalog in definition)=0 then
      raise exception 'monthly_only_price_catalog_patch_missing';
    end if;
    execute replace(definition,old_catalog,new_catalog);
  end if;

  definition:=pg_get_functiondef('private.billing_pilot_readiness()'::regprocedure);
  if position(new_readiness in definition)=0 then
    if position(old_readiness in definition)=0 then
      raise exception 'monthly_only_price_readiness_patch_missing';
    end if;
    execute replace(definition,old_readiness,new_readiness);
    definition:=pg_get_functiondef('private.billing_pilot_readiness()'::regprocedure);
  end if;
  if position(new_commercial_check in definition)=0 then
    if position(old_commercial_check in definition)>0 then
      definition:=replace(definition,old_commercial_check,new_commercial_check);
    elsif position('commercial_plans' in definition)=0 then
      if position(commercial_marker in definition)=0 then
        raise exception 'monthly_only_commercial_readiness_marker_missing';
      end if;
      definition:=replace(definition,commercial_marker,commercial_marker||commercial_object||',');
    else
      raise exception 'monthly_only_commercial_readiness_patch_missing';
    end if;
    execute definition;
    definition:=pg_get_functiondef('private.billing_pilot_readiness()'::regprocedure);
  end if;
  if position(new_live_count in definition)=0 then
    if position(old_live_count in definition)=0 then
      raise exception 'monthly_only_live_price_count_patch_missing';
    end if;
    definition:=replace(definition,old_live_count,new_live_count);
    execute definition;
    definition:=pg_get_functiondef('private.billing_pilot_readiness()'::regprocedure);
  end if;

  definition:=pg_get_functiondef('private.billing_server_before_simulator(text,jsonb)'::regprocedure);
  if position(new_sales_inspection in definition)=0 then
    if position(old_sales_inspection in definition)=0 then
      raise exception 'monthly_only_sales_inspection_patch_missing';
    end if;
    execute replace(definition,old_sales_inspection,new_sales_inspection);
  end if;
end $$;

commit;
