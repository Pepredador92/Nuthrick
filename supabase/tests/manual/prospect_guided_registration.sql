\set ON_ERROR_STOP on
begin;

insert into auth.users (id, email) values
  ('a32c51b2-1289-44bc-9631-60deaef968e4', 'guide-admin@example.test'),
  ('12349805-cbcf-4bad-90d2-7817c614cefc', 'guide-other@example.test');
insert into private.platform_admins (user_id) values ('a32c51b2-1289-44bc-9631-60deaef968e4');

set local role anon;
do $$
declare
  token text := repeat('c', 64);
  params jsonb;
  captured jsonb;
begin
  if public.prospect_chat('guided_detail', jsonb_build_object('token', token)) is not null then
    raise exception 'The visitor already had an open guide';
  end if;
  params := jsonb_build_object('token', token, 'clientKey', '2aaae646-521b-4084-8919-bb735004d6ca', 'body', '¡Hola!');
  perform public.prospect_chat('guided_send', params);
  perform public.prospect_chat('guided_send', params);
  captured := public.prospect_chat('guided_detail', params);
  if captured->'guide'->>'step' <> 'welcome' or jsonb_array_length(captured->'messages') <> 2
    or captured->'messages'->1->>'sender' <> 'assistant' then raise exception 'The welcome did not run exactly once'; end if;

  params := jsonb_build_object('token', token, 'clientKey', '689832c3-e000-48d0-87a8-13ac0ec0ae17', 'choice', 'plans');
  perform public.prospect_chat('guide_choice', params);
  perform public.prospect_chat('guide_choice', params);
  captured := public.prospect_chat('guided_detail', params);
  if captured->'guide'->>'step' <> 'plans' or jsonb_array_length(captured->'messages') <> 4 then
    raise exception 'The cost branch was not saved exactly once';
  end if;
  perform public.prospect_chat('guide_choice', params || '{"clientKey":"05f12f12-7352-4c81-bf9a-143f790476fa","choice":"register"}');
  captured := public.prospect_chat('guided_detail', params);
  if captured->'guide'->>'step' <> 'register' then raise exception 'The guide did not lead to registration'; end if;

  perform public.prospect_chat('guide_contact', jsonb_build_object('token', token, 'name', 'Ana Prueba',
    'email', 'ana-guia@example.test', 'phone', '(55) 1234 5678', 'clientKey', '956c0b6c-4f80-4226-b709-e2a70270202e'));
  captured := public.prospect_chat('guided_detail', params);
  if captured->'thread'->>'phone' <> '+525512345678' or captured->'thread'->>'contact_name' <> 'Ana Prueba'
    or captured->'guide'->>'step' <> 'handoff' or jsonb_array_length(captured->'guide'->'options') <> 0 then
    raise exception 'Contact did not land in the thread or the guide continued after handoff';
  end if;
  if public.prospect_chat('guided_detail', jsonb_build_object('token', repeat('d', 64))) is not null
    or has_table_privilege(current_user, 'private.prospect_guide_copy', 'select') then raise exception 'Anonymous access leaked'; end if;

  perform public.prospect_chat('guide_contact', jsonb_build_object('token', repeat('e', 64), 'name', 'Leo Contacto',
    'email', 'leo-guia@example.test', 'clientKey', '891ed0a6-9475-4c0d-b741-5f4af77c4d52'));
  captured := public.prospect_chat('guided_detail', jsonb_build_object('token', repeat('e', 64)));
  if captured->'thread'->>'email' <> 'leo-guia@example.test' or captured->'guide'->>'step' <> 'handoff' then
    raise exception 'A visitor cannot submit contact details without the guide';
  end if;
end $$;

reset role;
set local role authenticated;
select set_config('request.jwt.claim.sub', '12349805-cbcf-4bad-90d2-7817c614cefc', true);
do $$ begin
  begin
    perform public.admin_prospect_chat('guide_copy');
    raise exception 'A registered professional could edit the public guide';
  exception when insufficient_privilege then null;
  end;
end $$;

select set_config('request.jwt.claim.sub', 'a32c51b2-1289-44bc-9631-60deaef968e4', true);
do $$
declare
  item jsonb;
  transcript jsonb;
  guide jsonb;
begin
  item := public.admin_prospect_chat('inbox', '{"search":"Ana Prueba"}')->'items'->0;
  if item->>'email' <> 'ana-guia@example.test' or item->>'phone' <> '+525512345678' or not (item->>'unread')::boolean then
    raise exception 'The inbox did not receive the contact data';
  end if;
  transcript := public.admin_prospect_chat('detail', jsonb_build_object('threadId', item->>'id'));
  if transcript->'messages'->1->>'sender' <> 'assistant' then raise exception 'The team cannot see the guide transcript'; end if;
  guide := public.admin_prospect_chat('guide_copy')->0;
  perform public.admin_prospect_chat('save_guide_copy', jsonb_build_object(
    'step', 'welcome', 'revision', guide->'revision', 'body', 'Hola, mensaje configurado de prueba.'));
end $$;

reset role;
set local role anon;
do $$
declare
  params jsonb := jsonb_build_object('token', repeat('f', 64), 'clientKey', '4f527ef7-f381-4bdc-b872-bda2be20dfd4', 'body', 'Buenas tardes');
  captured jsonb;
begin
  perform public.prospect_chat('guided_send', params);
  captured := public.prospect_chat('guided_detail', params);
  if captured->'messages'->1->>'body' <> 'Hola, mensaje configurado de prueba.' then
    raise exception 'The new configurable reply did not reach the public chat';
  end if;
  perform public.prospect_chat('guided_send', params || '{"clientKey":"019ff166-fb04-4f2c-9167-30ca6efa074c","body":"¿Cuánto cuesta?"}');
  if public.prospect_chat('guided_detail', params)->'guide'->>'step' <> 'plans' then
    raise exception 'A typed price question did not reach the correct branch';
  end if;
end $$;

rollback;
