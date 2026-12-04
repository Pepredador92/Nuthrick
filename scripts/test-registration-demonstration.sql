-- Run after both registration migrations in a disposable database.
begin;
insert into auth.users(id,email,email_confirmed_at) values
 ('530d0000-0000-4000-8000-000000000001','demo-report@example.test',now());
insert into private.platform_admins(user_id,enabled) values ('530d0000-0000-4000-8000-000000000001',true);

set local role service_role;
select public.registration_journey_record(gen_random_uuid(),repeat('a',64),'preview_started',p_surface=>'demo');
select public.registration_journey_record(gen_random_uuid(),repeat('a',64),'preview_started',p_surface=>'demo');
select public.registration_journey_record(gen_random_uuid(),repeat('a',64),'preview_completed',p_surface=>'demo');
select public.registration_journey_record(gen_random_uuid(),repeat('a',64),'register_link',p_surface=>'demo');
select public.registration_journey_record(gen_random_uuid(),repeat('b',64),'preview_started',p_surface=>'demo');
select public.registration_journey_record(gen_random_uuid(),repeat('c',64),'preview_completed',p_surface=>'demo');
select public.registration_journey_record(gen_random_uuid(),repeat('d',64),'register_link',p_surface=>'landing');
do $$begin
  begin
    perform public.registration_journey_record(gen_random_uuid(),repeat('e',64),'preview_started',p_surface=>'landing');
    raise exception 'a demonstration event was accepted on the wrong surface';
  exception when check_violation then null; end;
end$$;
reset role;

set local role authenticated;
set local request.jwt.claim.sub = '530d0000-0000-4000-8000-000000000001';
do $$
declare report jsonb := public.admin_registration_trial_metrics(30);
declare history jsonb := public.admin_registration_journey(30,1);
begin
  if report->>'demo_started_sessions' <> '2' or report->>'demo_completed_sessions' <> '1'
    or report->>'demo_registration_sessions' <> '1' or report->>'verified' <> '0'
    or report->>'consultations_completed' <> '0' then
    raise exception 'incorrect demonstration metrics %', report;
  end if;
  if not exists(select 1 from jsonb_array_elements(history->'recent') r,
    jsonb_array_elements(r->'events') e where e->>'kind'='preview_completed' and e->>'surface'='demo') then
    raise exception 'demonstration activity was omitted from session history';
  end if;
end$$;
reset role;
select 'PASS anonymous demo milestones and distinct sessions without recording a signup or clinical consultation';
rollback;
