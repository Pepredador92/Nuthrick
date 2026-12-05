-- Extend the existing admin-only report without changing its access or other metrics.
do $migration$
declare
  definition text := pg_get_functiondef('private.admin_registration_journey(integer,integer)'::regprocedure);
  counts_marker text := $marker$select day, count(distinct session_hash) filter (where kind = 'start_free') starts,$marker$;
  daily_marker text := $marker$'starts', coalesce(d.starts, 0), 'plans', coalesce(d.plans, 0)$marker$;
  journey_marker text := $marker$'confirmed', r.confirmed,$marker$;
  period_marker text := $marker$'days', days,$marker$;
begin
  if strpos(definition, counts_marker) = 0 or strpos(definition, daily_marker) = 0 or strpos(definition, period_marker) = 0 or strpos(definition, journey_marker) = 0 then
    raise exception 'admin_daily_prospect_activity_report_changed';
  end if;

  definition := replace(definition, counts_marker, counts_marker || $counts$
      count(distinct session_hash) filter (where kind = 'landing') landing_sessions,
      count(*) filter (where kind = 'start_free') start_clicks,
  $counts$);
  definition := replace(definition, daily_marker, daily_marker || $daily$,
      'landingSessions', coalesce(d.landing_sessions, 0),
      'startClicks', coalesce(d.start_clicks, 0),
      'registered', (select count(distinct t.session_hash)
        from private.registration_trials t
        where t.starts_at >= (g.day::date::timestamp at time zone 'America/Mexico_City')
          and t.starts_at < ((g.day::date + 1)::timestamp at time zone 'America/Mexico_City'))
  $daily$);

  definition := replace(definition, journey_marker, journey_marker || $journey$
      'registeredAt', (select min(t.starts_at) from private.registration_trials t
        where t.session_hash=r.session_hash and t.starts_at >= period_start and t.starts_at < period_end),
  $journey$);

  definition := replace(definition, period_marker, period_marker || $today$
    'newProfessionalsToday', (select count(*) from public.professional_profiles p
      where p.created_at >= (today::timestamp at time zone 'America/Mexico_City')
        and p.created_at < period_end),
  $today$);
  execute definition;
end
$migration$;
