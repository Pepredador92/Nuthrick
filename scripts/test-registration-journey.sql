
insert into private.plans (id,name) values
  ('00000000-0000-4000-8000-000000000050','Esencial'),
  ('00000000-0000-4000-8000-000000000051','Profesional');
insert into private.billing_price_mappings (id,plan_id,interval) values
  ('00000000-0000-4000-8000-000000000052','00000000-0000-4000-8000-000000000050','annual');
update public.professional_profiles set onboarding_completed = true where id = '00000000-0000-4000-8000-000000000001';

insert into private.billing_checkout_intents (id, professional_id, price_mapping_id, mode, state, provider_session_id, trial_days) values
  ('00000000-0000-4000-8000-000000000053','00000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-000000000052','live','open','fixture-live',30),
  ('00000000-0000-4000-8000-000000000054','00000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-000000000052','test','completed','fixture-test',30);

set local role service_role;
do $$
declare
  visitor text := repeat('a',64);
  session_two text := repeat('b',64);
  owner uuid := '00000000-0000-4000-8000-000000000001';
  plan uuid := '00000000-0000-4000-8000-000000000050';
  checkout_id uuid := '00000000-0000-4000-8000-000000000053';
  event_id uuid := gen_random_uuid();
begin
  perform public.registration_journey_record(gen_random_uuid(), visitor, 'landing');
  perform public.registration_journey_record(gen_random_uuid(), session_two, 'landing');
  perform public.registration_journey_record(event_id, visitor, 'start_free');
  if public.registration_journey_record(event_id, visitor, 'start_free') then
    raise exception 'A replay was counted as another click';
  end if;
  perform public.registration_journey_record(gen_random_uuid(), visitor, 'start_free');
  perform public.registration_journey_record(gen_random_uuid(), visitor, 'plan_click', plan, 'annual', 'plans');
  perform public.registration_journey_record(gen_random_uuid(), visitor, 'profile_ready', p_actor => owner);
  perform public.registration_journey_record(gen_random_uuid(), visitor, 'checkout_submit', plan, 'annual');
  perform public.registration_journey_record(gen_random_uuid(), session_two, 'plan_click', plan, 'monthly', 'landing');
  perform public.registration_journey_record(gen_random_uuid(), session_two, 'checkout_submit', plan, 'monthly');
  if public.registration_journey_record(gen_random_uuid(), session_two, 'checkout_ready', p_checkout_id => checkout_id,
      p_actor => '00000000-0000-4000-8000-000000000002') then raise exception 'An unrelated account attributed a checkout'; end if;
  if public.registration_journey_record(gen_random_uuid(), visitor, 'checkout_ready',
      p_checkout_id => '00000000-0000-4000-8000-000000000054', p_actor => owner) then raise exception 'Stripe Test counted'; end if;
  if not public.registration_journey_record(gen_random_uuid(), visitor, 'checkout_ready', p_checkout_id => checkout_id, p_actor => owner) then
    raise exception 'The live checkout preparation was not recorded';
  end if;
  if public.registration_journey_record(gen_random_uuid(), session_two, 'checkout_ready', p_checkout_id => checkout_id, p_actor => owner) then
    raise exception 'The same checkout was attributed to more than one session';
  end if;
end $$;
reset role;

set local role authenticated;
set local test.admin='no';
select pg_temp.expect_error('select public.admin_registration_journey(30)', 'admin_required');
set local test.admin='yes';
do $$
declare data jsonb := public.admin_registration_journey(7);
begin
  if data->>'landingVisits' <> '2' or data->>'landingSessions' <> '2' or data->>'confirmed' <> '0'
    or data->'funnel'->5->>'sessions' <> '2' or data->'funnel'->6->>'sessions' <> '1' or data->'funnel'->7->>'sessions' <> '0'
    or data->'plans'->0->>'annual' <> '1' or jsonb_array_length(data->'plans') <> 2
    or jsonb_array_length(data->'daily') <> 7
    or data->>'totalJourneys' <> '2' or jsonb_array_length(data->'recent') <> 2
    or not (data->'clicks' @> '[{"kind":"start_free","clicks":2,"sessions":1}]') then
    raise exception 'Incorrect registration aggregates %', data;
  end if;
end $$;
reset role;

update private.billing_checkout_intents set state='completed' where id='00000000-0000-4000-8000-000000000053';
set local role authenticated;
do $$
declare data jsonb := public.admin_registration_journey(7);
begin
  if data->>'confirmed' <> '1' or data->>'trials' <> '1' or data->'funnel'->7->>'sessions' <> '1'
    or not (data->'recent' @> '[{"confirmed":true}]') then raise exception 'Verified conversion was not counted'; end if;
  if has_function_privilege('anon','public.registration_journey_record(uuid,text,text,uuid,text,text,uuid,uuid)','execute')
    or has_table_privilege('authenticated','private.registration_journey_events','select') then
    raise exception 'Raw events exposed';
  end if;
end $$;
reset role;
insert into private.registration_journey_events (id,session_hash,kind)
select gen_random_uuid(), lpad(n::text,64,'0'), 'landing' from generate_series(1,20) n;
set local role authenticated;
do $$
declare data jsonb := public.admin_registration_journey(7,2);
begin
  if data->>'sessionPage' <> '2' or data->>'totalJourneys' <> '22' or jsonb_array_length(data->'recent') <> 2 then
    raise exception 'Incorrect session history page %', data;
  end if;
end $$;
reset role;
select 'PASS signup journey, click retries, private sessions and actual Stripe confirmations';
