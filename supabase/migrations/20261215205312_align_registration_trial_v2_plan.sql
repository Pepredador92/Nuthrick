begin;
set local lock_timeout = '5s';

-- New registrations receive the 30-day welcome trial before they choose a
-- paid plan. Keep that no-card flow attached to the current v2 Professional
-- entitlements instead of the legacy offer hidden by the catalog cutover.
do $$
declare
  definition text;
  old_plan_lookup text := $old$where p.code='profesional' and p.active and not p.internal_only;$old$;
  new_plan_lookup text := $new$where p.code in ('profesional','v2_profesional') and p.active and not p.internal_only
  order by case p.code when 'v2_profesional' then 0 else 1 end limit 1;$new$;
begin
  definition := pg_get_functiondef('private.activate_registration_trial(text,jsonb)'::regprocedure);
  if position(new_plan_lookup in definition) = 0 then
    if position(old_plan_lookup in definition) = 0 then
      raise exception 'registration_trial_plan_lookup_patch_missing';
    end if;
    execute replace(definition, old_plan_lookup, new_plan_lookup);
  end if;
end $$;

do $$
declare trial_plan uuid; trial_credits numeric;
begin
  select p.id, (e.value #>> '{}')::numeric into trial_plan, trial_credits
  from private.plans p
  left join private.plan_entitlements e on e.plan_id=p.id and e.entitlement_key='ai.monthly_credits'
  where p.code='v2_profesional' and p.active and not p.internal_only;
  if trial_plan is null or trial_credits is distinct from 100::numeric then
    raise exception 'registration_trial_v2_plan_not_ready';
  end if;
  if position('p.code in (''profesional'',''v2_profesional'')' in
      pg_get_functiondef('private.activate_registration_trial(text,jsonb)'::regprocedure)) = 0 then
    raise exception 'registration_trial_v2_plan_patch_failed';
  end if;
end $$;

commit;
