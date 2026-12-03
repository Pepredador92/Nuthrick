\set ON_ERROR_STOP on
begin;

insert into auth.users (id, email) values
  ('1ef1ee5b-f07e-49d4-a8f9-be6cf6d63864', 'prospect-admin@example.test'),
  ('3900e1ec-1c44-4174-af31-23c1a8ca4e91', 'prospect-professional@example.test');
insert into private.platform_admins (user_id) values ('1ef1ee5b-f07e-49d4-a8f9-be6cf6d63864');

set local role anon;
do $$
declare
  token text := repeat('a', 64);
  sent jsonb;
begin
  if jsonb_array_length(public.prospect_chat('faqs')) = 0 then raise exception 'Missing public responses'; end if;
  if public.prospect_chat('detail', jsonb_build_object('token', token)) is not null then raise exception 'Unexpected visitor thread'; end if;
  sent := public.prospect_chat('send', jsonb_build_object(
    'token', token, 'body', 'Tengo una duda sobre el registro.', 'email', 'visitante@example.test',
    'clientKey', '26253274-c34a-4585-a249-444ff077dacd'
  ));
  if sent is distinct from public.prospect_chat('send', jsonb_build_object(
    'token', token, 'body', 'Tengo una duda sobre el registro.', 'email', 'visitante@example.test',
    'clientKey', '26253274-c34a-4585-a249-444ff077dacd'
  )) then raise exception 'Retry created a duplicate'; end if;
  if jsonb_array_length(public.prospect_chat('detail', jsonb_build_object('token', token))->'messages') <> 1 then
    raise exception 'Visitor history is missing or duplicated';
  end if;
  if public.prospect_chat('detail', jsonb_build_object('token', repeat('b', 64))) is not null then
    raise exception 'An unrelated session received the conversation';
  end if;
  if has_table_privilege(current_user, 'private.prospect_threads', 'select')
    or has_function_privilege(current_user, 'public.admin_prospect_chat(text,jsonb)', 'execute') then
    raise exception 'Anonymous role received access to staff data';
  end if;
end $$;

reset role;
set local role authenticated;
select set_config('request.jwt.claim.sub', '3900e1ec-1c44-4174-af31-23c1a8ca4e91', true);
do $$ begin
  begin
    perform public.admin_prospect_chat('inbox');
    raise exception 'A registered professional received access to the prospect inbox';
  exception when insufficient_privilege then null;
  end;
end $$;

select set_config('request.jwt.claim.sub', '1ef1ee5b-f07e-49d4-a8f9-be6cf6d63864', true);
do $$
declare
  ticket jsonb;
  ticket_id text;
  detail jsonb;
  faq jsonb;
  response jsonb;
begin
  ticket := public.admin_prospect_chat('inbox', '{"search":"visitante@example.test"}')->'items'->0;
  ticket_id := ticket->>'id';
  if ticket_id is null or not (ticket->>'unread')::boolean then raise exception 'New conversation not in inbox'; end if;

  detail := public.admin_prospect_chat('detail', jsonb_build_object('threadId', ticket_id));
  if (detail->'thread'->>'unread')::boolean then raise exception 'Opening the thread did not mark it read'; end if;
  response := public.admin_prospect_chat('send', jsonb_build_object(
    'threadId', ticket_id, 'revision', detail->'thread'->'revision',
    'body', 'Hola, te podemos ayudar.', 'clientKey', '221c4791-2b82-4c00-921f-f9253cfc47bc'
  ));
  if not (response ? 'seq') then raise exception 'The reply was not saved'; end if;
  detail := public.admin_prospect_chat('detail', jsonb_build_object('threadId', ticket_id));
  perform public.admin_prospect_chat('status', jsonb_build_object('threadId', ticket_id, 'status', 'resolved', 'revision', detail->'thread'->'revision'));

  faq := public.admin_prospect_chat('save_faq', '{"question":"Pregunta de prueba","answer":"Respuesta de prueba","position":0,"active":true}');
  if public.prospect_chat('faqs')->0->>'question' <> 'Pregunta de prueba' then raise exception 'The configured question is not visible'; end if;
  faq := public.admin_prospect_chat('save_faq', faq || '{"active":false}');
  if exists(select 1 from jsonb_array_elements(public.prospect_chat('faqs')) a where a->>'id' = faq->>'id') then
    raise exception 'An inactive answer was visible on the landing';
  end if;
  perform public.admin_prospect_chat('delete_faq', jsonb_build_object('id', faq->'id', 'revision', faq->'revision'));
end $$;

reset role;
set local role anon;
do $$
declare
  token text := repeat('a', 64);
  thread jsonb;
begin
  thread := public.prospect_chat('detail', jsonb_build_object('token', token));
  if thread->'messages'->1->>'body' <> 'Hola, te podemos ayudar.' or thread->'thread'->>'status' <> 'resolved' then
    raise exception 'The visitor could not read the reply or the resolution';
  end if;
  perform public.prospect_chat('contact', jsonb_build_object('token', token, 'email', ''));
  perform public.prospect_chat('send', jsonb_build_object(
    'token', token, 'body', 'Me queda otra pregunta.', 'clientKey', '60be8659-55c6-48cb-9485-2966504cbd87'
  ));
  thread := public.prospect_chat('detail', jsonb_build_object('token', token));
  if thread->'thread'->>'email' is not null or thread->'thread'->>'status' <> 'new'
    or jsonb_array_length(thread->'messages') <> 3 then raise exception 'Follow-up did not reopen the same thread'; end if;
end $$;

rollback;
