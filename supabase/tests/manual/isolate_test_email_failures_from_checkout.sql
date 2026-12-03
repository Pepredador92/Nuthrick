-- Run on a disposable migrated database. Keep synthetic messages inside the transaction.
begin;
do $$
declare
  marker text := 'checkout-mail-regression:'||gen_random_uuid()::text;
  before_counts jsonb := private.billing_pilot_readiness()->'counts';
  current_counts jsonb;
begin
  if private.enqueue_transactional_email(marker||':invalid',null,'welcome','{"mode":"live"}','person@example.invalid') is not null
    or private.enqueue_transactional_email(marker||':test',null,'welcome','{"mode":"live"}','person@example.test') is not null
    or exists(select 1 from private.transactional_email_outbox where event_key in (marker||':invalid',marker||':test')) then
    raise exception 'reserved_welcome_destination_queued';
  end if;
  if private.enqueue_transactional_email(marker||':valid',null,'welcome','{"mode":"live"}','person@example.org') is null then
    raise exception 'valid_welcome_destination_rejected';
  end if;

  insert into private.transactional_email_outbox(event_key,recipient_email,template_key,payload,mode,status,last_error)
  values(marker||':historical','person@example.invalid','welcome','{}','live','failed','invalid_recipient');
  current_counts := private.billing_pilot_readiness()->'counts';
  if (current_counts->>'emails_failed')::integer is distinct from (before_counts->>'emails_failed')::integer+1
    or current_counts->>'emails_failed_blocking' is distinct from before_counts->>'emails_failed_blocking' then
    raise exception 'test_welcome_failure_hidden_or_blocks_checkout';
  end if;

  insert into private.transactional_email_outbox(event_key,recipient_email,template_key,payload,mode,status,last_error)
  values
    (marker||':normal-failure','person@example.org','welcome','{}','live','failed','email_delivery_unknown'),
    (marker||':payment-notice','person@example.test','payment_confirmed','{}','live','failed','invalid_recipient'),
    (marker||':unrelated-error','person@example.invalid','welcome','{}','live','failed',null);
  current_counts := private.billing_pilot_readiness()->'counts';
  if (current_counts->>'emails_failed_blocking')::integer is distinct from (before_counts->>'emails_failed_blocking')::integer+3 then
    raise exception 'unrelated_mail_failure_no_longer_blocks';
  end if;
end $$;
rollback;
