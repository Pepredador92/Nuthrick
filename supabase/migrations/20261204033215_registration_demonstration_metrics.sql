begin;

alter table private.registration_journey_events
  drop constraint registration_journey_events_kind_check,
  add constraint registration_journey_events_kind_check check (kind in (
    'landing', 'start_free', 'register_link', 'plans_view', 'plan_click', 'registration_open',
    'preview_started', 'preview_completed', 'account_google', 'account_email', 'account_ready',
    'profile_submit', 'profile_ready', 'checkout_submit', 'checkout_ready'
  )),
  drop constraint registration_journey_events_surface_check,
  add constraint registration_journey_events_surface_check check (surface in ('landing', 'plans', 'chat', 'demo')),
  add constraint registration_journey_demo_context check (
    kind not in ('preview_started', 'preview_completed')
    or (surface is not distinct from 'demo' and plan_id is null and interval is null and checkout_id is null)
  );

-- Extend the same collector and reports so existing visit, trial and purchase
-- history keeps its original definitions.
do $$
declare
  collector text := pg_get_functiondef('private.registration_journey_record(uuid,text,text,uuid,text,text,uuid,uuid)'::regprocedure);
  history text := pg_get_functiondef('private.admin_registration_journey(integer,integer)'::regprocedure);
  trial text := pg_get_functiondef('private.admin_registration_trial_metrics(integer)'::regprocedure);
  kinds text := $match$'account_google', 'account_email', 'account_ready', 'profile_submit', 'profile_ready', 'checkout_submit', 'checkout_ready'$match$;
  surfaces text := $match$p_surface not in ('landing', 'plans', 'chat')$match$;
  selected text := 'select kind,session_hash from private.registration_journey_events';
  before_cohort text := '), cohort as (';
  trial_key text := $match$'registration_sessions',(select count(distinct session_hash) from events where kind='registration_open'),$match$;
begin
  if position(kinds in collector)=0 or position(surfaces in collector)=0 or position(kinds in history)=0
    or position(selected in trial)=0 or position(before_cohort in trial)=0 or position(trial_key in trial)=0 then
    raise exception 'registration_demonstration_metrics_patch_missing';
  end if;

  collector := replace(collector,kinds,$extra$'preview_started', 'preview_completed', $extra$||kinds);
  collector := replace(collector,surfaces,$extra$p_surface not in ('landing', 'plans', 'chat', 'demo')$extra$);
  execute collector;
  execute replace(history,kinds,$extra$'preview_started', 'preview_completed', $extra$||kinds);

  trial := replace(trial,selected,'select kind,session_hash,surface from private.registration_journey_events');
  trial := replace(trial,before_cohort,$extra$), demonstrations as (
    select session_hash,
      bool_or(kind='preview_started') as started,
      bool_or(kind='preview_completed') as finished,
      bool_or(kind='register_link' and surface='demo') as chose_registration
    from events where surface='demo' group by session_hash
  ), cohort as ($extra$);
  trial := replace(trial,trial_key,$extra$
    'demo_started_sessions',(select count(*) from demonstrations where started),
    'demo_completed_sessions',(select count(*) from demonstrations where started and finished),
    'demo_registration_sessions',(select count(*) from demonstrations where started and finished and chose_registration),
    $extra$||trial_key);
  execute trial;
end $$;

commit;
