begin;

alter table private.registration_journey_events
  add column demo_case text,
  add column demo_step smallint,
  drop constraint registration_journey_events_kind_check,
  add constraint registration_journey_events_kind_check check (kind in (
    'landing', 'start_free', 'register_link', 'plans_view', 'plan_click', 'registration_open',
    'preview_started', 'preview_step', 'preview_completed', 'account_google', 'account_email',
    'account_ready', 'profile_submit', 'profile_ready', 'checkout_submit', 'checkout_ready'
  )),
  add constraint registration_inline_demo_context check (
    (demo_case is null and demo_step is null and kind <> 'preview_step')
    or (demo_case is not null and demo_step is not null
      and demo_case in ('control-de-peso', 'nutricion-deportiva', 'prenatal', 'enfermedad-cronica')
      and surface is not distinct from 'demo' and plan_id is null and interval is null and checkout_id is null
      and ((kind = 'preview_started' and demo_step = 1)
        or (kind = 'preview_step' and demo_step in (2,3))
        or (kind in ('preview_completed','register_link') and demo_step = 4)))
  );

create function private.registration_demo_record(
  p_id uuid, p_session_hash text, p_kind text, p_case text, p_step smallint
) returns boolean language plpgsql security definer set search_path = '' as $$
begin
  if p_case is null or p_step is null then
    raise exception 'invalid_demo_event';
  end if;
  insert into private.registration_journey_events(id, session_hash, kind, surface, demo_case, demo_step)
  values(p_id, p_session_hash, p_kind, 'demo', p_case, p_step)
  on conflict (id) do nothing;
  return found;
end;
$$;
revoke all on function private.registration_demo_record(uuid,text,text,text,smallint) from public, anon, authenticated;
grant execute on function private.registration_demo_record(uuid,text,text,text,smallint) to service_role;

create function public.registration_demo_record(
  p_id uuid, p_session_hash text, p_kind text, p_case text, p_step smallint
) returns boolean language sql security invoker set search_path = '' as $$
  select private.registration_demo_record(p_id,p_session_hash,p_kind,p_case,p_step)
$$;
revoke all on function public.registration_demo_record(uuid,text,text,text,smallint) from public, anon, authenticated;
grant execute on function public.registration_demo_record(uuid,text,text,text,smallint) to service_role;

do $$
declare
  report text := pg_get_functiondef('private.admin_registration_trial_metrics(integer)'::regprocedure);
  projection text := 'select kind,session_hash,surface from private.registration_journey_events';
  grouping text := '), demonstrations as (';
  output_key text := $match$'demo_started_sessions',$match$;
begin
  if position(projection in report)=0 or position(grouping in report)=0 or position(output_key in report)=0 then
    raise exception 'inline_demonstration_metrics_patch_missing';
  end if;
  report := replace(report, projection,
    'select kind,session_hash,surface,demo_case,demo_step from private.registration_journey_events');
  report := replace(report, grouping, $patch$), demo_steps as (
    select demo_case as case_id, demo_step as step, kind,
      count(*) as clicks, count(distinct session_hash) as sessions
    from events where demo_case is not null
    group by demo_case, demo_step, kind
  ), demonstrations as ($patch$);
  execute replace(report, output_key, $patch$
    'demo_steps',(select coalesce(jsonb_agg(to_jsonb(s) order by s.case_id,s.step,s.kind),'[]'::jsonb) from demo_steps s),
    'demo_started_sessions',$patch$);
end $$;

commit;
