begin;

alter table private.registration_journey_events
  drop constraint registration_journey_events_kind_check,
  add constraint registration_journey_events_kind_check check (kind in (
    'landing', 'start_free', 'register_link', 'plans_view', 'plan_click', 'registration_open',
    'preview_started', 'preview_step', 'preview_completed', 'account_google', 'account_email',
    'account_ready', 'profile_submit', 'profile_ready', 'checkout_submit', 'checkout_ready',
    'landing_google_click', 'landing_email_click', 'landing_plans_click'
  )),
  add constraint registration_landing_action_context check (
    kind not in ('landing_google_click', 'landing_email_click', 'landing_plans_click')
    or (surface is not distinct from 'landing' and plan_id is null and interval is null and checkout_id is null)
  );

do $$
declare
  collector text := pg_get_functiondef('private.registration_journey_record(uuid,text,text,uuid,text,text,uuid,uuid)'::regprocedure);
  marker text := $marker$'landing', 'start_free', 'register_link',$marker$;
begin
  if position(marker in collector) = 0 then
    raise exception 'registration_landing_collector_patch_missing';
  end if;
  execute replace(collector, marker,
    $extra$'landing_google_click', 'landing_email_click', 'landing_plans_click', $extra$ || marker);
end $$;

create function private.admin_landing_entry_metrics(p_days integer)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  days integer := least(90, greatest(1, coalesce(p_days, 30)));
  today date := (now() at time zone 'America/Mexico_City')::date;
  period_start timestamptz := (today - (days - 1))::timestamp at time zone 'America/Mexico_City';
  period_end timestamptz := (today + 1)::timestamp at time zone 'America/Mexico_City';
  first_action timestamptz;
  coverage_start timestamptz;
  result jsonb;
begin
  perform private.require_platform_admin();
  select min(occurred_at) into first_action from private.registration_journey_events
    where kind in ('landing_google_click', 'landing_email_click', 'landing_plans_click');
  coverage_start := case when first_action is not null then
    greatest(period_start, (first_action at time zone 'America/Mexico_City')::date::timestamp at time zone 'America/Mexico_City')
  end;

  with events as materialized (
    select session_hash, kind, occurred_at, (occurred_at at time zone 'America/Mexico_City')::date as day
    from private.registration_journey_events
    where occurred_at >= period_start and occurred_at < period_end
      and kind in ('landing', 'landing_google_click', 'landing_email_click', 'landing_plans_click')
  ), entries as (
    select session_hash, min(occurred_at) as entered_at
    from events where kind = 'landing' and occurred_at >= coverage_start group by session_hash
  ), actions as (
    select e.* from events e join entries l using (session_hash)
    -- Separate keepalive requests can be received out of order.
    where e.kind <> 'landing' and e.occurred_at >= l.entered_at - interval '10 seconds'
  ), intents as (
    select session_hash, min(occurred_at) as started_at from actions
    where kind in ('landing_google_click', 'landing_email_click') group by session_hash
  ), activated as (
    select t.session_hash, min(t.starts_at) as activated_at,
      bool_or(t.first_completed_at < period_end) as completed
    from private.registration_trials t join intents i using (session_hash)
    where t.starts_at >= i.started_at and t.starts_at < period_end
    group by t.session_hash
  ), channels as (
    select kind, count(*) as clicks, count(distinct session_hash) as sessions from actions group by kind
  ), daily_activity as (
    select day,
      count(distinct session_hash) filter (where kind = 'landing') as landing,
      0::bigint as starts, 0::bigint as activated
    from events where occurred_at >= coverage_start group by day
    union all
    select day, 0, count(distinct session_hash), 0 from actions
    where kind in ('landing_google_click', 'landing_email_click') group by day
    union all
    select (activated_at at time zone 'America/Mexico_City')::date, 0, 0, count(*)
    from activated group by 1
  ), daily as (
    select day, sum(landing) as landing, sum(starts) as starts, sum(activated) as activated
    from daily_activity group by day
  )
  select jsonb_build_object(
    'since', first_action,
    'landingSessions', (select count(distinct session_hash) from events where kind = 'landing'),
    'measuredSessions', (select count(*) from entries),
    'registrationSessions', (select count(*) from intents),
    'activatedSessions', (select count(*) from activated),
    'firstConsultationSessions', (select count(*) from activated where completed),
    'channels', (select coalesce(jsonb_agg(to_jsonb(c) order by kind), '[]'::jsonb) from channels c),
    'daily', (select coalesce(jsonb_agg(jsonb_build_object('day', g.day::date,
      'landing', coalesce(d.landing, 0), 'starts', coalesce(d.starts, 0), 'activated', coalesce(d.activated, 0))
      order by g.day), '[]'::jsonb)
      from generate_series((coverage_start at time zone 'America/Mexico_City')::date::timestamp,
        today::timestamp, interval '1 day') g(day) left join daily d on d.day = g.day::date)
  ) into result;
  return result;
end;
$$;
revoke all on function private.admin_landing_entry_metrics(integer) from public, anon, authenticated, service_role;
grant execute on function private.admin_landing_entry_metrics(integer) to authenticated;

create function public.admin_landing_entry_metrics(p_days integer default 30)
returns jsonb language sql stable security invoker set search_path = '' as $$
  select private.admin_landing_entry_metrics(p_days);
$$;
revoke all on function public.admin_landing_entry_metrics(integer) from public, anon, authenticated, service_role;
grant execute on function public.admin_landing_entry_metrics(integer) to authenticated;

commit;
