-- Run in a disposable database with the trial migration and plan catalog applied.
begin;
insert into auth.users(id,email,email_confirmed_at) values
 ('d2c10000-0000-4000-8000-000000000001','phase1.qa+trial@gmail.com',now()),
 ('d2c10000-0000-4000-8000-000000000002','phase1qa@googlemail.com',now()),
 ('d2c10000-0000-4000-8000-000000000003','unverified-trial@example.test',null),
 ('d2c10000-0000-4000-8000-000000000004','registration-admin@example.test',now());
insert into private.platform_admins(user_id,enabled) values('d2c10000-0000-4000-8000-000000000004',true);

set local role authenticated;
set local request.jwt.claim.sub = 'd2c10000-0000-4000-8000-000000000003';
do $$begin
  begin perform public.activate_registration_trial(); raise exception 'unverified account received a trial';
  exception when insufficient_privilege then null; end;
end$$;

set local request.jwt.claim.sub = 'd2c10000-0000-4000-8000-000000000001';
do $$
declare first jsonb; retry jsonb; access jsonb; patient uuid; consultation uuid;
begin
  first := public.activate_registration_trial(repeat('a',32),'{"source":"facebook","ad":"246","email":"should-not-be-recorded"}');
  retry := public.activate_registration_trial();
  access := public.my_access()->'access';
  if first->>'state' <> 'activated' or retry->>'state' <> 'existing'
      or first->>'ends_at' <> retry->>'ends_at'
      or (first->>'ends_at')::timestamptz - (first->>'starts_at')::timestamptz <> interval '720 hours'
      or access->>'arrangement' <> 'registration_trial' or access->>'allowed' <> 'true'
      or not (access->'values'->>'consultations')::boolean or not (access->'values'->>'diet_workshop')::boolean then
    raise exception 'Incorrect initial trial or retry % % %',first,retry,access;
  end if;
  if not exists(select 1 from public.professional_profiles where id=auth.uid() and onboarding_completed and not is_public) then
    raise exception 'workspace or publication status incorrect';
  end if;
  perform public.record_registration_trial_activity();
  perform public.record_registration_trial_activity();
  insert into public.patients(full_name) values('Paciente ficticio de prueba') returning id into patient;
  consultation := (public.start_consultation_draft(patient,'initial')).id;
  update public.consultations set status='completed',completed_at=now() where id=consultation;
  begin perform public.admin_registration_trial_metrics(30); raise exception 'raw metric access allowed';
  exception when insufficient_privilege then null; end;
end $$;

set local request.jwt.claim.sub = 'd2c10000-0000-4000-8000-000000000002';
do $$begin
  if public.activate_registration_trial()->>'state' <> 'ineligible' then raise exception 'same Gmail mailbox received a second trial'; end if;
end$$;
reset role;
do $$
declare owner uuid := 'd2c10000-0000-4000-8000-000000000001';
begin
  if (select count(*) from private.ai_credit_ledger where professional_id=owner and type='PLAN_ALLOCATION') <> 1
    or exists(select 1 from private.billing_checkout_intents where professional_id=owner)
    or exists(select 1 from private.billing_subscriptions where professional_id=owner)
    or exists(select 1 from private.billing_payments where professional_id=owner)
    or (select count(*) from private.registration_trial_activity where professional_id=owner) <> 1
    or not exists(select 1 from private.registration_trials where professional_id=owner and campaign='{"source":"facebook","ad":"246"}') then
    raise exception 'duplicate credits, Stripe side effects, duplicate activity or unexpected campaign fields';
  end if;
  begin
    perform private.billing_checkout_guard(owner);
    raise exception 'checkout during trial was allowed';
  exception when raise_exception then
    if sqlerrm <> 'registration_trial_active' then raise; end if;
  end;
end$$;

set local role authenticated;
set local request.jwt.claim.sub = 'd2c10000-0000-4000-8000-000000000004';
do $$
declare report jsonb := public.admin_registration_trial_metrics(30);
begin
  if report->>'verified' <> '1' or report->>'consultations_started' <> '1'
    or report->>'consultations_completed' <> '1' or report->>'active' <> '1' or report->>'paid' <> '0' then
    raise exception 'Unexpected trial report %',report;
  end if;
end$$;
reset role;

update private.registration_trials set starts_at=now()-interval '31 days',ends_at=now()-interval '1 day';
update private.access_grants g set starts_at=t.starts_at,ends_at=t.ends_at from private.registration_trials t where g.id=t.id;
set local role authenticated;
set local request.jwt.claim.sub = 'd2c10000-0000-4000-8000-000000000001';
do $$
declare access jsonb := public.my_access()->'access';
begin
  if public.activate_registration_trial()->>'state' <> 'expired'
    or access->>'arrangement' <> 'registration_trial_expired' or access->>'read_only' <> 'true'
    or access->>'allowed' <> 'true' or access->'values'->>'exports' <> 'true'
    or access->'values'->>'ai.pes' <> 'false'
    or (select count(*) from public.consultations) <> 1 then
    raise exception 'Expired trial access incorrect %',access;
  end if;
  begin insert into public.patients(full_name) values('Alta fuera de vigencia'); raise exception 'expired trial allowed a write';
  exception when insufficient_privilege then null; end;
  begin update public.professional_profiles set is_public=true where id=auth.uid(); raise exception 'expired trial could publish a profile';
  exception when insufficient_privilege then null; end;
end$$;
reset role;
do $$begin
  if private.welcome_trial_eligible('d2c10000-0000-4000-8000-000000000001','live') then raise exception 'second trial offered at Checkout'; end if;
end$$;
select 'PASS verified activation, one trial and credit allocation, no charges, clinical metrics, expired read access and export permission';
rollback;
