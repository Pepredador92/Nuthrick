begin;

create table private.prospect_threads (
  id uuid primary key default gen_random_uuid(),
  token_hash bytea not null unique,
  email text,
  status text not null default 'new' check (status in ('new', 'answered', 'resolved')),
  preview text not null default '',
  last_visitor_seq bigint not null default 0,
  admin_read_seq bigint not null default 0,
  revision integer not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index prospect_threads_inbox_idx on private.prospect_threads (updated_at desc, id);
create index prospect_threads_created_idx on private.prospect_threads (created_at);
create index prospect_threads_unread_idx on private.prospect_threads (id) where admin_read_seq < last_visitor_seq;

create table private.prospect_messages (
  seq bigint generated always as identity primary key,
  thread_id uuid not null references private.prospect_threads(id) on delete cascade,
  sender text not null check (sender in ('visitor', 'team')),
  body text not null check (char_length(btrim(body)) between 1 and 2400),
  client_key uuid not null,
  created_at timestamptz not null default now(),
  unique (thread_id, sender, client_key)
);
create index prospect_messages_thread_idx on private.prospect_messages (thread_id, seq desc);
create index prospect_messages_visitor_rate_idx on private.prospect_messages (created_at) where sender = 'visitor';

create table private.prospect_faqs (
  id uuid primary key default gen_random_uuid(),
  question text not null check (char_length(btrim(question)) between 1 and 140),
  answer text not null check (char_length(btrim(answer)) between 1 and 2400),
  position integer not null default 0 check (position between 0 and 999),
  active boolean not null default true,
  revision integer not null default 1
);

alter table private.prospect_threads enable row level security;
alter table private.prospect_messages enable row level security;
alter table private.prospect_faqs enable row level security;
revoke all on private.prospect_threads, private.prospect_messages, private.prospect_faqs from public, anon, authenticated;
revoke all on sequence private.prospect_messages_seq_seq from public, anon, authenticated;

insert into private.prospect_faqs (question, answer, position) values
  ('¿Dónde puedo comparar los planes?', 'En Ver planes puedes comparar las funciones y los precios de cada opción. Al elegir un plan, podrás revisar las condiciones vigentes antes de confirmar.', 10),
  ('¿Cómo empiezo mi registro?', 'Ve a Ver planes, elige una opción y sigue los pasos para crear tu cuenta y completar tu perfil profesional. Si te quedas en algún paso, escríbenos aquí.', 20),
  ('¿Qué puedo hacer en Nuthrick?', 'Puedes gestionar citas, llevar expedientes y consultas, preparar planes de alimentación y compartir con tus pacientes lo que elijas publicar.', 30);

create function private.prospect_thread_view(p_thread private.prospect_threads)
returns jsonb language sql stable set search_path = '' as $$
  select jsonb_build_object(
    'id', p_thread.id, 'email', p_thread.email, 'status', p_thread.status, 'preview', p_thread.preview,
    'unread', p_thread.admin_read_seq < p_thread.last_visitor_seq,
    'revision', p_thread.revision, 'updated_at', p_thread.updated_at
  )
$$;

create function private.prospect_thread_detail(p_thread private.prospect_threads, p_before bigint)
returns jsonb language sql stable set search_path = '' as $$
  with recent as (
    select seq, sender, body, created_at
    from private.prospect_messages
    where thread_id = p_thread.id and (p_before is null or seq < p_before)
    order by seq desc limit 61
  )
  select jsonb_build_object(
    'thread', private.prospect_thread_view(p_thread),
    'messages', (select coalesce(jsonb_agg(m order by seq), '[]'::jsonb)
      from (select * from recent order by seq desc limit 60) m),
    'hasMore', (select count(*) > 60 from recent)
  )
$$;

create function private.prospect_chat_visitor(p_action text, p_data jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_token text := p_data->>'token';
  v_hash bytea;
  v_thread private.prospect_threads;
  v_message private.prospect_messages;
  v_key uuid;
  v_body text;
  v_email text;
  v_before bigint;
begin
  if octet_length(p_data::text) > 24000 then raise exception 'invalid_input'; end if;
  if p_action = 'faqs' then
    return (select coalesce(jsonb_agg(jsonb_build_object('id', id, 'question', question, 'answer', answer)
      order by position, question, id), '[]'::jsonb) from private.prospect_faqs where active);
  end if;
  if p_action not in ('detail', 'send', 'contact') or p_action is null then raise exception 'invalid_action'; end if;
  if v_token is null or v_token !~ '^[a-f0-9]{64}$' then raise exception 'invalid_session'; end if;
  v_hash := extensions.digest(v_token, 'sha256');

  if p_action = 'detail' then
    v_before := (p_data->>'before')::bigint;
    select * into v_thread from private.prospect_threads where token_hash = v_hash;
    if not found then return null; end if;
    -- Inbox state is only used by staff. The visitor receives their own transcript.
    return jsonb_set(private.prospect_thread_detail(v_thread, v_before), '{thread}',
      private.prospect_thread_view(v_thread) - 'unread' - 'preview' - 'revision');
  end if;

  if p_data ? 'email' then
    v_email := nullif(lower(btrim(p_data->>'email')), '');
    if v_email is not null and (length(v_email) > 254 or v_email !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$') then
      raise exception 'invalid_email';
    end if;
  end if;
  if p_action = 'send' then
    v_key := (p_data->>'clientKey')::uuid;
    v_body := btrim(p_data->>'body');
    if v_key is null or v_body is null or length(v_body) not between 1 and 2400 then raise exception 'invalid_message'; end if;
  end if;

  perform pg_advisory_xact_lock(hashtextextended(encode(v_hash, 'hex'), 931802));
  select * into v_thread from private.prospect_threads where token_hash = v_hash for update;

  if p_action = 'contact' then
    if v_thread.id is null or not (p_data ? 'email') then raise exception 'invalid_input'; end if;
    if v_thread.email is distinct from v_email then
      update private.prospect_threads set email = v_email, revision = revision + 1 where id = v_thread.id;
    end if;
    return jsonb_build_object('email', v_email);
  end if;

  select * into v_message from private.prospect_messages
    where thread_id = v_thread.id and sender = 'visitor' and client_key = v_key;
  if found then
    if v_message.body <> v_body then raise exception 'message_changed'; end if;
    return jsonb_build_object('seq', v_message.seq);
  end if;
  if (select count(*) from private.prospect_messages where thread_id = v_thread.id and sender = 'visitor'
      and created_at > now() - interval '1 minute') >= 8 then raise exception 'rate_limited'; end if;
  -- Bound writes even when a caller generates a fresh access token on every request.
  perform pg_advisory_xact_lock(931802, 1);
  if (select count(*) from private.prospect_messages where sender = 'visitor'
      and created_at > now() - interval '1 minute') >= 240 then raise exception 'rate_limited'; end if;
  if v_thread.id is null then
    if (select count(*) from private.prospect_threads where created_at > now() - interval '1 minute') >= 40 then
      raise exception 'rate_limited';
    end if;
    insert into private.prospect_threads (token_hash, email) values (v_hash, v_email) returning * into v_thread;
  end if;
  insert into private.prospect_messages (thread_id, sender, body, client_key)
    values (v_thread.id, 'visitor', v_body, v_key) returning * into v_message;
  update private.prospect_threads set
    email = case when p_data ? 'email' then v_email else email end,
    status = 'new', last_visitor_seq = v_message.seq, preview = left(v_body, 160),
    updated_at = now(), revision = revision + 1
    where id = v_thread.id;
  return jsonb_build_object('seq', v_message.seq);
end;
$$;

create function private.prospect_chat_admin(p_action text, p_data jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_thread private.prospect_threads;
  v_faq private.prospect_faqs;
  v_message private.prospect_messages;
  v_id uuid;
  v_key uuid;
  v_before bigint;
  v_revision integer;
  v_body text;
  v_question text;
  v_position integer;
  v_status text;
  v_search text;
  v_offset integer;
begin
  perform private.require_platform_admin();
  if octet_length(p_data::text) > 24000 then raise exception 'invalid_input'; end if;
  if p_action = 'summary' then
    return jsonb_build_object('unread', (select count(*) from private.prospect_threads where admin_read_seq < last_visitor_seq));
  elsif p_action = 'inbox' then
    v_status := nullif(p_data->>'status', '');
    v_search := lower(btrim(left(coalesce(p_data->>'search', ''), 150)));
    v_offset := greatest(0, least(100000, coalesce((p_data->>'offset')::integer, 0)));
    return (select jsonb_build_object(
      'items', coalesce(jsonb_agg(private.prospect_thread_view(t) order by updated_at desc, id), '[]'::jsonb)
    ) from (
      select * from private.prospect_threads
      where (v_status is null or status = v_status)
        and (v_search = '' or strpos(lower(coalesce(email, '')), v_search) > 0 or strpos(lower(preview), v_search) > 0)
      order by updated_at desc, id limit 30 offset v_offset
    ) t);
  elsif p_action = 'faqs' then
    return (select coalesce(jsonb_agg(f order by position, question, id), '[]'::jsonb) from private.prospect_faqs f);
  elsif p_action in ('save_faq', 'delete_faq') then
    v_id := (p_data->>'id')::uuid;
    v_revision := (p_data->>'revision')::integer;
    if v_id is not null then
      select * into v_faq from private.prospect_faqs where id = v_id for update;
      if not found then raise exception 'not_found'; end if;
      if v_faq.revision is distinct from v_revision then raise exception 'stale_content'; end if;
    end if;
    if p_action = 'delete_faq' then
      if v_id is null then raise exception 'not_found'; end if;
      delete from private.prospect_faqs where id = v_id;
      return '{}'::jsonb;
    end if;

    v_question := btrim(p_data->>'question');
    v_body := btrim(p_data->>'answer');
    v_position := (p_data->>'position')::integer;
    if coalesce(length(v_question), 0) not between 1 and 140 or coalesce(length(v_body), 0) not between 1 and 2400
      or coalesce(v_position, -1) not between 0 and 999 or jsonb_typeof(p_data->'active') is distinct from 'boolean' then
      raise exception 'invalid_answer';
    end if;
    if v_id is null then
      perform pg_advisory_xact_lock(931802, 2);
      if (select count(*) from private.prospect_faqs) >= 40 then raise exception 'answer_limit'; end if;
      insert into private.prospect_faqs (question, answer, position, active)
        values (v_question, v_body, v_position, (p_data->>'active')::boolean) returning * into v_faq;
    else
      update private.prospect_faqs set
        question = v_question, answer = v_body, position = v_position, active = (p_data->>'active')::boolean, revision = revision + 1
        where id = v_id returning * into v_faq;
    end if;
    return to_jsonb(v_faq);
  end if;

  if p_action not in ('detail', 'send', 'status') or p_action is null then raise exception 'invalid_action'; end if;
  v_id := (p_data->>'threadId')::uuid;
  select * into v_thread from private.prospect_threads where id = v_id for update;
  if not found then raise exception 'not_found'; end if;
  if p_action = 'detail' then
    v_before := (p_data->>'before')::bigint;
    if v_before is null and v_thread.admin_read_seq < v_thread.last_visitor_seq then
      update private.prospect_threads set admin_read_seq = last_visitor_seq where id = v_id returning * into v_thread;
    end if;
    return private.prospect_thread_detail(v_thread, v_before);
  elsif p_action = 'status' then
    v_status := p_data->>'status';
    if v_status is null or v_status not in ('new', 'resolved') then raise exception 'invalid_status'; end if;
    if v_thread.revision is distinct from (p_data->>'revision')::integer then raise exception 'stale_thread'; end if;
    update private.prospect_threads set status = v_status, revision = revision + 1 where id = v_id returning * into v_thread;
    return private.prospect_thread_view(v_thread);
  end if;

  v_key := (p_data->>'clientKey')::uuid;
  v_body := btrim(p_data->>'body');
  if v_key is null or v_body is null or length(v_body) not between 1 and 2400 then raise exception 'invalid_message'; end if;
  select * into v_message from private.prospect_messages where thread_id = v_id and sender = 'team' and client_key = v_key;
  if found then
    if v_message.body <> v_body then raise exception 'message_changed'; end if;
    return jsonb_build_object('seq', v_message.seq);
  end if;
  if v_thread.status = 'resolved' or v_thread.last_visitor_seq > v_thread.admin_read_seq
    or v_thread.revision is distinct from (p_data->>'revision')::integer then raise exception 'stale_thread'; end if;
  insert into private.prospect_messages (thread_id, sender, body, client_key)
    values (v_id, 'team', v_body, v_key) returning * into v_message;
  update private.prospect_threads set status = 'answered', updated_at = now(), revision = revision + 1 where id = v_id;
  return jsonb_build_object('seq', v_message.seq);
end;
$$;

revoke all on function private.prospect_thread_view(private.prospect_threads),
  private.prospect_thread_detail(private.prospect_threads, bigint) from public, anon, authenticated;
revoke all on function private.prospect_chat_visitor(text, jsonb), private.prospect_chat_admin(text, jsonb) from public, anon, authenticated;
grant execute on function private.prospect_chat_visitor(text, jsonb) to anon, authenticated;
grant execute on function private.prospect_chat_admin(text, jsonb) to authenticated;

create function public.prospect_chat(p_action text, p_data jsonb default '{}') returns jsonb
language sql security invoker set search_path = '' as $$ select private.prospect_chat_visitor(p_action, p_data) $$;
create function public.admin_prospect_chat(p_action text, p_data jsonb default '{}') returns jsonb
language sql security invoker set search_path = '' as $$ select private.prospect_chat_admin(p_action, p_data) $$;
revoke all on function public.prospect_chat(text, jsonb), public.admin_prospect_chat(text, jsonb) from public, anon, authenticated;
grant execute on function public.prospect_chat(text, jsonb) to anon, authenticated;
grant execute on function public.admin_prospect_chat(text, jsonb) to authenticated;

commit;
