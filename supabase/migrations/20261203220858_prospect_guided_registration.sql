begin;

alter table private.prospect_threads
  add column contact_name text check (char_length(contact_name) between 1 and 100),
  add column phone text check (phone ~ '^\+[1-9][0-9]{7,14}$'),
  add column guide_step text check (guide_step in ('welcome', 'about', 'features', 'plans', 'register', 'handoff'));

alter table private.prospect_messages drop constraint prospect_messages_sender_check;
alter table private.prospect_messages add constraint prospect_messages_sender_check
  check (sender in ('visitor', 'team', 'assistant'));

create table private.prospect_guide_copy (
  step text primary key check (step in ('welcome', 'about', 'features', 'plans', 'register', 'handoff')),
  label text not null,
  body text not null check (char_length(btrim(body)) between 1 and 1200),
  position smallint not null,
  revision integer not null default 1
);
alter table private.prospect_guide_copy enable row level security;
revoke all on private.prospect_guide_copy from public, anon, authenticated;

insert into private.prospect_guide_copy (step, label, body, position) values
  ('welcome', 'Bienvenida', '¡Hola! ¿En qué te podemos ayudar? Puedes conocer Nuthrick, consultar costos o empezar tu registro. Si prefieres que te contactemos, déjanos tu nombre y un correo o número de WhatsApp.', 1),
  ('about', 'Información general', 'Nuthrick está diseñado para nutriólogos. Puedes gestionar tus citas y llevar desde la primera consulta hasta el seguimiento de cada paciente en un mismo lugar. ¿Te cuento qué puedes hacer o prefieres ver los planes?', 2),
  ('features', 'Funciones', 'Puedes personalizar tus entrevistas, registrar mediciones, preparar planes de alimentación y compartir indicaciones con tus pacientes. También puedes organizar sus citas y consultar su progreso.', 3),
  ('plans', 'Planes y costos', 'Elige el plan que mejor se adapte a tu consulta. En Ver planes puedes comparar funciones y revisar las condiciones de registro y de la prueba disponible antes de confirmar.', 4),
  ('register', 'Registro', 'Para empezar, abre Ver planes y elige la opción que te interesa. Después crea tu cuenta y completa tu perfil profesional. Si te atoras en un paso, el equipo puede ayudarte.', 5),
  ('handoff', 'Atención por el equipo', 'Con gusto revisamos tu duda. Déjanos tu nombre y al menos un medio de contacto, correo o WhatsApp. También puedes seguir escribiendo aquí.', 6);

create or replace function private.prospect_thread_view(p_thread private.prospect_threads)
returns jsonb language sql stable set search_path = '' as $$
  select jsonb_build_object(
    'id', p_thread.id, 'email', p_thread.email, 'contact_name', p_thread.contact_name,
    'phone', p_thread.phone, 'guide_step', p_thread.guide_step,
    'status', p_thread.status, 'preview', p_thread.preview,
    'unread', p_thread.admin_read_seq < p_thread.last_visitor_seq,
    'revision', p_thread.revision, 'updated_at', p_thread.updated_at
  )
$$;

create function private.prospect_guide_options(p_step text)
returns jsonb language sql immutable set search_path = '' as $$
  select case when p_step is null or p_step = 'handoff' then '[]'::jsonb else
    coalesce(jsonb_agg(jsonb_build_object('id', choices.id, 'label',
      case choices.id when 'about' then 'Conocer Nuthrick' when 'features' then 'Ver funciones'
        when 'plans' then 'Ver costos' when 'register' then 'Empezar registro'
        when 'welcome' then 'Volver al inicio' when 'handoff' then 'Hablar con el equipo' end
    ) order by choices.position), '[]'::jsonb) end
  from unnest(case p_step
    when 'welcome' then array['about', 'plans', 'register', 'handoff']
    when 'about' then array['features', 'plans', 'register', 'handoff', 'welcome']
    when 'features' then array['plans', 'register', 'handoff', 'welcome']
    when 'plans' then array['register', 'handoff', 'welcome']
    when 'register' then array['plans', 'handoff', 'welcome']
    else array[]::text[]
  end) with ordinality as choices(id, position)
$$;

create function private.prospect_guide_step(p_thread private.prospect_threads)
returns text language sql stable set search_path = '' as $$
  select case
    when p_thread.id is null then null
    when p_thread.status <> 'new' or p_thread.guide_step = 'handoff' or exists (
      select 1 from private.prospect_messages where thread_id = p_thread.id and sender = 'team'
    ) then 'handoff'
    else coalesce(p_thread.guide_step, 'welcome')
  end
$$;

create function private.prospect_guide_visitor(p_action text, p_data jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_token text := p_data->>'token';
  v_thread private.prospect_threads;
  v_hash bytea;
  v_step text;
  v_next text;
  v_result jsonb;
  v_message text;
  v_text text;
  v_key uuid;
  v_email text;
  v_name text;
  v_phone text;
  v_digits text;
begin
  if p_action is null or p_action not in ('guided_detail', 'guided_send', 'guide_choice', 'guide_contact') then
    return private.prospect_chat_visitor(p_action, p_data);
  end if;
  if octet_length(p_data::text) > 24000 then raise exception 'invalid_input'; end if;
  if v_token is null or v_token !~ '^[a-f0-9]{64}$' then raise exception 'invalid_session'; end if;
  v_hash := extensions.digest(v_token, 'sha256');

  if p_action = 'guided_detail' then
    v_result := private.prospect_chat_visitor('detail', p_data);
    if v_result is null then return null; end if;
    select * into v_thread from private.prospect_threads where token_hash = v_hash;
    v_step := private.prospect_guide_step(v_thread);
    return v_result || jsonb_build_object('guide', jsonb_build_object(
      'step', v_step, 'options', private.prospect_guide_options(v_step)
    ));
  end if;

  v_key := (p_data->>'clientKey')::uuid;
  if v_key is null then raise exception 'invalid_message'; end if;
  -- Uses the legacy visitor write lock so both application versions share one thread.
  perform pg_advisory_xact_lock(hashtextextended(encode(v_hash, 'hex'), 931802));
  select * into v_thread from private.prospect_threads where token_hash = v_hash for update;
  if exists(select 1 from private.prospect_messages
    where thread_id = v_thread.id and sender = 'visitor' and client_key = v_key) then
    return jsonb_build_object('saved', true);
  end if;

  v_step := private.prospect_guide_step(v_thread);
  if p_action = 'guide_contact' then
    v_name := btrim(coalesce(p_data->>'name', ''));
    v_email := nullif(lower(btrim(p_data->>'email')), '');
    v_phone := nullif(btrim(p_data->>'phone'), '');
    if p_data->'clear' = 'true'::jsonb then
      if v_thread.id is not null then
        update private.prospect_threads set contact_name = null, email = null, phone = null,
          revision = revision + 1 where id = v_thread.id
          and (contact_name is not null or email is not null or phone is not null);
      end if;
      return jsonb_build_object('saved', true);
    end if;
    if char_length(v_name) not between 1 and 100 or (v_email is null and v_phone is null) then
      raise exception 'invalid_contact';
    end if;
    if v_phone is not null then
      if char_length(v_phone) > 35 or v_phone !~ '^\+?[0-9 .()-]+$' then raise exception 'invalid_phone'; end if;
      v_digits := regexp_replace(v_phone, '[^0-9]', '', 'g');
      v_phone := case
        when v_phone like '+%' then '+' || v_digits
        when v_digits like '00%' then '+' || substr(v_digits, 3)
        when length(v_digits) = 10 then '+52' || v_digits
        when v_digits ~ '^52[0-9]{10}$' then '+' || v_digits
        else null
      end;
      if v_phone is null or v_phone !~ '^\+[1-9][0-9]{7,14}$' then raise exception 'invalid_phone'; end if;
    end if;
    if v_thread.id is not null and v_thread.status = 'new' and v_thread.guide_step = 'handoff'
      and v_thread.contact_name = v_name and v_thread.email is not distinct from v_email
      and v_thread.phone is not distinct from v_phone then
      return jsonb_build_object('saved', true);
    end if;
    perform private.prospect_chat_visitor('send', jsonb_build_object(
      'token', v_token, 'clientKey', v_key, 'body', 'Dejé mis datos para que el equipo me contacte.', 'email', v_email
    ));
    update private.prospect_threads set contact_name = v_name, phone = v_phone, guide_step = 'handoff'
      where token_hash = v_hash;
    return jsonb_build_object('saved', true);
  elsif p_action = 'guide_choice' then
    v_next := p_data->>'choice';
    select option->>'label' into v_message
      from jsonb_array_elements(private.prospect_guide_options(v_step)) as option
      where option->>'id' = v_next;
    if v_message is null then raise exception 'guide_unavailable'; end if;
  else
    v_message := btrim(p_data->>'body');
    if v_message is null or char_length(v_message) not between 1 and 2400 then raise exception 'invalid_message'; end if;
    if v_step is distinct from 'handoff' then
      v_text := translate(lower(v_message), 'áéíóúüñ', 'aeiouun');
      v_next := case
        when v_text ~ '\m(hablar con (alguien|una persona|el equipo)|contact(ar|o|enme)|asesor(a)?|whatsapp)\M' then 'handoff'
        when v_text ~ '\m(precio(s)?|costo(s)?|cuanto (cuesta|cobran|se paga)|tarifa(s)?|planes|mensual|anual|suscripcion)\M' then 'plans'
        when v_text ~ '\m(registr(ar(me)?|o)|crear (mi )?cuenta|iniciar mi prueba|prueba gratis|primer mes|gratis|empezar|comenzar)\M' then 'register'
        when v_text ~ '\m(funciones|caracteristicas|que puedo hacer)\M' then 'features'
        when v_text ~ '\m(informacion|como funciona|que es nuthrick)\M' then 'about'
        when v_thread.guide_step is null then 'welcome'
        else null
      end;
      if v_next = v_thread.guide_step then v_next := null; end if;
    end if;
  end if;

  perform private.prospect_chat_visitor('send', jsonb_build_object(
    'token', v_token, 'clientKey', v_key, 'body', v_message
  ));
  if v_next is not null then
    update private.prospect_threads set guide_step = v_next where token_hash = v_hash returning * into v_thread;
    insert into private.prospect_messages (thread_id, sender, body, client_key)
      select v_thread.id, 'assistant', body, v_key from private.prospect_guide_copy where step = v_next;
  end if;
  return jsonb_build_object('saved', true);
end;
$$;

create function private.prospect_guide_admin(p_action text, p_data jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_copy private.prospect_guide_copy;
  v_body text;
  v_search text;
  v_status text;
  v_offset integer;
begin
  if p_action is null or p_action not in ('guide_copy', 'save_guide_copy', 'inbox') then
    return private.prospect_chat_admin(p_action, p_data);
  end if;
  perform private.require_platform_admin();
  if octet_length(p_data::text) > 24000 then raise exception 'invalid_input'; end if;
  if p_action = 'guide_copy' then
    return (select jsonb_agg(c order by position) from private.prospect_guide_copy c);
  elsif p_action = 'save_guide_copy' then
    v_body := btrim(p_data->>'body');
    if v_body is null or length(v_body) not between 1 and 1200 then raise exception 'invalid_answer'; end if;
    update private.prospect_guide_copy set body = v_body, revision = revision + 1
      where step = p_data->>'step' and revision = (p_data->>'revision')::integer returning * into v_copy;
    if not found then raise exception 'stale_content'; end if;
    return to_jsonb(v_copy);
  end if;

  v_status := nullif(p_data->>'status', '');
  v_search := lower(btrim(left(coalesce(p_data->>'search', ''), 150)));
  v_offset := greatest(0, least(100000, coalesce((p_data->>'offset')::integer, 0)));
  return (select jsonb_build_object(
    'items', coalesce(jsonb_agg(private.prospect_thread_view(t) order by updated_at desc, id), '[]'::jsonb)
  ) from (
    select * from private.prospect_threads
    where (v_status is null or status = v_status)
      and (v_search = '' or strpos(lower(concat_ws(' ', contact_name, email, phone, preview)), v_search) > 0)
    order by updated_at desc, id limit 30 offset v_offset
  ) t);
end;
$$;

revoke all on function private.prospect_guide_options(text), private.prospect_guide_step(private.prospect_threads),
  private.prospect_guide_visitor(text, jsonb), private.prospect_guide_admin(text, jsonb) from public, anon, authenticated;
grant execute on function private.prospect_guide_visitor(text, jsonb) to anon, authenticated;
grant execute on function private.prospect_guide_admin(text, jsonb) to authenticated;

create or replace function public.prospect_chat(p_action text, p_data jsonb default '{}') returns jsonb
language sql security invoker set search_path = '' as $$ select private.prospect_guide_visitor(p_action, p_data) $$;
create or replace function public.admin_prospect_chat(p_action text, p_data jsonb default '{}') returns jsonb
language sql security invoker set search_path = '' as $$ select private.prospect_guide_admin(p_action, p_data) $$;

commit;
