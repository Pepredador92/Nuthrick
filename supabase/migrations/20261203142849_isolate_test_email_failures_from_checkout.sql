-- Reserved destinations are deliberately rejected by the mail renderer.
-- Keep the original failures available in Operations and exclude only those
-- unsent welcome messages from the production checkout gate.
create function private.is_reserved_welcome_destination(template text, recipient text)
returns boolean language sql immutable set search_path='' as $$
  select coalesce(template='welcome' and btrim(recipient) ~* '\.(invalid|test)$',false)
$$;
revoke all on function private.is_reserved_welcome_destination(text,text) from public,anon,authenticated,service_role;

do $migration$
declare
  mail_definition text := pg_get_functiondef('private.enqueue_transactional_email(text,uuid,text,jsonb,text)'::regprocedure);
  readiness_definition text := pg_get_functiondef('private.billing_pilot_readiness()'::regprocedure);
  mail_marker text := 'recipient:=lower(btrim(coalesce(p_recipient_email,(select email from auth.users where id=p_owner))));';
  readiness_marker text := 'counts:=private.billing_environment_overview(''live'');';
  failure_marker text := '(counts->>''emails_failed'')::integer=0';
begin
  if position(mail_marker in mail_definition)=0 or position(readiness_marker in readiness_definition)=0
    or position(failure_marker in readiness_definition)=0 then
    raise exception 'Expected welcome destination and Live readiness checks';
  end if;

  execute replace(mail_definition,mail_marker,mail_marker||$mail$
 if env='live' and private.is_reserved_welcome_destination(p_template_key,recipient) then return null;end if;
$mail$);

  readiness_definition:=replace(readiness_definition,readiness_marker,readiness_marker||$readiness$
 counts:=counts||jsonb_build_object('emails_failed_blocking',(
  select count(*) from private.transactional_email_outbox
  where mode='live' and status='failed'
    and not (last_error is not distinct from 'invalid_recipient' and provider_message_id is null
      and private.is_reserved_welcome_destination(template_key,recipient_email))
 ));
$readiness$);
  execute replace(readiness_definition,failure_marker,'(counts->>''emails_failed_blocking'')::integer=0');
end;
$migration$;
