begin;

create table private.registration_journey_events (
  id uuid primary key,
  session_hash text not null check (session_hash ~ '^[a-f0-9]{64}$'),
  occurred_at timestamptz not null default clock_timestamp(),
  kind text not null check (kind in (
    'landing', 'start_free', 'register_link', 'plans_view', 'plan_click', 'registration_open',
    'account_google', 'account_email', 'account_ready', 'profile_submit', 'profile_ready', 'checkout_submit', 'checkout_ready'
  )),
  plan_id uuid references private.plans(id) on delete set null,
  interval text check (interval in ('monthly', 'annual')),
  surface text check (surface in ('landing', 'plans', 'chat')),
  checkout_id uuid references private.billing_checkout_intents(id) on delete set null
);
create index registration_journey_period on private.registration_journey_events (occurred_at);
create unique index registration_journey_checkout on private.registration_journey_events (checkout_id) where checkout_id is not null;
create unique index registration_journey_stage_per_day on private.registration_journey_events
  (session_hash, kind, coalesce(plan_id, '00000000-0000-0000-0000-000000000000'::uuid),
    coalesce(interval, ''), ((occurred_at at time zone 'America/Mexico_City')::date))
  where kind in ('landing', 'plans_view', 'account_ready', 'profile_ready');
alter table private.registration_journey_events enable row level security;
revoke all on private.registration_journey_events from public, anon, authenticated, service_role;

create function private.registration_journey_record(
  p_id uuid, p_session_hash text, p_kind text, p_plan_id uuid, p_interval text, p_surface text,
  p_checkout_id uuid, p_actor uuid
) returns boolean language plpgsql security definer set search_path = '' as $$
declare
  v_plan uuid := p_plan_id;
  v_interval text := p_interval;
begin
  if p_id is null or p_session_hash is null or p_session_hash !~ '^[a-f0-9]{64}$'
    or p_kind is null or p_kind not in (
      'landing', 'start_free', 'register_link', 'plans_view', 'plan_click', 'registration_open',
      'account_google', 'account_email', 'account_ready', 'profile_submit', 'profile_ready', 'checkout_submit', 'checkout_ready'
    ) or (p_interval is not null and p_interval not in ('monthly', 'annual'))
    or (p_surface is not null and p_surface not in ('landing', 'plans', 'chat'))
    or (p_kind = 'plan_click' and (v_plan is null or v_interval is null))
    or (p_kind <> 'checkout_ready' and p_checkout_id is not null)
    or (p_kind in ('account_ready', 'profile_ready', 'checkout_ready') and p_actor is null) then
    raise exception 'invalid_registration_event';
  end if;
  if p_kind = 'profile_ready' and not exists (
    select 1 from public.professional_profiles where id = p_actor and onboarding_completed
  ) then return false; end if;

  if p_kind = 'checkout_ready' then
    select price.plan_id, price.interval into v_plan, v_interval
    from private.billing_checkout_intents intent
    join private.billing_price_mappings price on price.id = intent.price_mapping_id
    where intent.id = p_checkout_id and intent.professional_id = p_actor and intent.mode = 'live'
      and intent.state in ('open', 'completed') and intent.provider_session_id is not null;
    if not found then return false; end if;
  elsif v_plan is not null and not exists (
    select 1 from private.plans where id = v_plan and active and not internal_only
  ) then return false; end if;

  insert into private.registration_journey_events(id, session_hash, kind, plan_id, interval, surface, checkout_id)
    values(p_id, p_session_hash, p_kind, v_plan, v_interval, p_surface, p_checkout_id)
    on conflict do nothing;
  return found;
end;
$$;
revoke all on function private.registration_journey_record(uuid,text,text,uuid,text,text,uuid,uuid) from public, anon, authenticated;
grant execute on function private.registration_journey_record(uuid,text,text,uuid,text,text,uuid,uuid) to service_role;

create function public.registration_journey_record(
  p_id uuid, p_session_hash text, p_kind text, p_plan_id uuid default null, p_interval text default null,
  p_surface text default null, p_checkout_id uuid default null, p_actor uuid default null
) returns boolean language sql security invoker set search_path = '' as $$
  select private.registration_journey_record(p_id, p_session_hash, p_kind, p_plan_id, p_interval, p_surface, p_checkout_id, p_actor)
$$;
revoke all on function public.registration_journey_record(uuid,text,text,uuid,text,text,uuid,uuid) from public, anon, authenticated;
grant execute on function public.registration_journey_record(uuid,text,text,uuid,text,text,uuid,uuid) to service_role;

create function private.admin_registration_journey(p_days integer, p_session_page integer)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  days integer := least(90, greatest(1, coalesce(p_days, 30)));
  today date := (now() at time zone 'America/Mexico_City')::date;
  period_start timestamptz := (today - (days - 1))::timestamp at time zone 'America/Mexico_City';
  period_end timestamptz := (today + 1)::timestamp at time zone 'America/Mexico_City';
  session_page integer := greatest(1, coalesce(p_session_page, 1));
  result jsonb;
begin
  perform private.require_platform_admin();

  with events as materialized (
    select e.*, (e.occurred_at at time zone 'America/Mexico_City')::date as day,
      coalesce(intent.state = 'completed' and intent.mode = 'live', false) as confirmed,
      coalesce(intent.trial_days > 0 and intent.state = 'completed' and intent.mode = 'live', false) as trial
    from private.registration_journey_events e left join private.billing_checkout_intents intent on intent.id = e.checkout_id
    where e.occurred_at >= period_start and e.occurred_at < period_end
  ), landing_entries as (
    select session_hash, min(occurred_at) as landing_at
    from events where kind = 'landing' group by session_hash
  ), session_events as (
    select e.*, false as in_landing_cohort from events e
    union all
    select e.*, true as in_landing_cohort from events e join landing_entries l using (session_hash)
    where e.occurred_at >= l.landing_at - interval '10 seconds'
  ), sessions as (
    select session_hash, in_landing_cohort,
      max(occurred_at) latest,
      bool_or(kind in ('start_free', 'register_link', 'plans_view', 'plan_click', 'registration_open',
        'account_google', 'account_email', 'account_ready', 'profile_submit', 'profile_ready', 'checkout_submit', 'checkout_ready')) started,
      bool_or(kind in ('plan_click', 'registration_open', 'checkout_ready') and plan_id is not null) chose_plan,
      bool_or(kind in ('account_ready', 'profile_ready', 'checkout_ready')) account,
      bool_or(kind in ('profile_ready', 'checkout_ready')) profile,
      bool_or(kind in ('checkout_submit', 'checkout_ready')) attempted_checkout,
      bool_or(kind = 'checkout_ready') checkout,
      bool_or(confirmed) confirmed, bool_or(trial) trial
    from session_events group by session_hash, in_landing_cohort
  ), progress as (
    select *, case
      when confirmed then 7 when checkout then 6 when attempted_checkout then 5 when profile then 4
      when account then 3 when chose_plan then 2 when started then 1 else 0 end as reached
    from sessions
  ), cohort as (
    select *, case when chose_plan then reached when started then 1 else 0 end as funnel_step
    from progress where in_landing_cohort
  ), activity as (
    select kind, count(*) clicks, count(distinct session_hash) sessions
    from events where kind in ('start_free', 'register_link', 'plan_click', 'account_google', 'account_email', 'profile_submit', 'checkout_submit')
    group by kind
  ), plan_activity as (
    select p.id, p.name, count(*) filter (where kind = 'plan_click') clicks,
      count(distinct session_hash) filter (where kind = 'plan_click') sessions,
      count(*) filter (where kind = 'plan_click' and interval = 'monthly') monthly,
      count(*) filter (where kind = 'plan_click' and interval = 'annual') annual,
      count(distinct checkout_id) filter (where confirmed) confirmed
    from private.plans p left join events e on e.plan_id = p.id and e.kind in ('plan_click', 'checkout_ready')
    where (p.active and not p.internal_only) or e.plan_id is not null
    group by p.id, p.name
  ), daily_counts as (
    select day, count(distinct session_hash) filter (where kind = 'start_free') starts,
      count(distinct session_hash) filter (where kind = 'plan_click') plans
    from events group by day
  ), landing_visits as (
    select visited_day, count(*) as visits
    from private.site_visit_events where path = '/' and visited_day between today - (days - 1) and today
    group by visited_day
  ), journeys as (
    select * from progress where not in_landing_cohort
  ), recent as (
    select * from journeys order by latest desc, session_hash limit 20 offset (session_page::bigint - 1) * 20
  )
  select jsonb_build_object(
    'days', days,
    'since', (select min(occurred_at) from private.registration_journey_events),
    'landingVisits', (select coalesce(sum(visits), 0) from landing_visits),
    'landingSessions', (select count(*) from cohort),
    'confirmed', (select count(*) from progress where confirmed and not in_landing_cohort),
    'trials', (select count(*) from progress where trial and not in_landing_cohort),
    'funnel', (select jsonb_agg(jsonb_build_object('step', n, 'sessions', (
      select count(*) from cohort where funnel_step >= n
    )) order by n) from generate_series(0, 7) n),
    'clicks', (select coalesce(jsonb_agg(to_jsonb(a) order by a.kind), '[]'::jsonb) from activity a),
    'plans', (select coalesce(jsonb_agg(to_jsonb(p) order by p.clicks desc, p.name), '[]'::jsonb) from plan_activity p),
    'daily', (select jsonb_agg(jsonb_build_object(
      'day', g.day::date, 'landing', coalesce(l.visits, 0), 'starts', coalesce(d.starts, 0), 'plans', coalesce(d.plans, 0)
    ) order by g.day) from generate_series(today - (days - 1), today, interval '1 day') g(day)
      left join daily_counts d on d.day = g.day::date left join landing_visits l on l.visited_day = g.day::date),
    'sessionPage', session_page,
    'totalJourneys', (select count(*) from journeys),
    'recent', (select coalesce(jsonb_agg(jsonb_build_object(
      'id', left(r.session_hash, 12), 'latest', r.latest, 'reached', r.reached, 'confirmed', r.confirmed,
      'events', (select jsonb_agg(jsonb_build_object('kind', kind, 'at', occurred_at, 'plan', name,
        'confirmed', confirmed, 'surface', surface, 'interval', interval) order by occurred_at, id) from (
          select e.*, p.name from events e left join private.plans p on p.id = e.plan_id
          where e.session_hash = r.session_hash order by e.occurred_at desc, e.id desc limit 30
      ) history)
    ) order by latest desc), '[]'::jsonb) from recent r)
  ) into result;
  return result;
end;
$$;

revoke all on function private.admin_registration_journey(integer,integer) from public, anon, authenticated, service_role;
grant execute on function private.admin_registration_journey(integer,integer) to authenticated;
create function public.admin_registration_journey(p_days integer default 30, p_session_page integer default 1) returns jsonb
language sql stable security invoker set search_path = '' as $$ select private.admin_registration_journey(p_days, p_session_page) $$;
revoke all on function public.admin_registration_journey(integer,integer) from public, anon, authenticated, service_role;
grant execute on function public.admin_registration_journey(integer,integer) to authenticated;

commit;
