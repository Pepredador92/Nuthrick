-- Disposable local database only.
begin;
update private.free_access_release set enabled=true;
insert into auth.users(id,email,email_confirmed_at) values
('db770000-0000-4000-8000-000000000001','free-one@example.test',now()),
('db770000-0000-4000-8000-000000000002','free-two@example.test',now()),
('db770000-0000-4000-8000-000000000003','free-unverified@example.test',null);
set local role authenticated;
set local request.jwt.claim.sub='db770000-0000-4000-8000-000000000003';
do $$begin
  begin perform public.activate_registration_trial(); raise exception 'unverified access';
  exception when insufficient_privilege then null; end;
  begin update private.free_access_release set enabled=false; raise exception 'release writable';
  exception when insufficient_privilege then null; end;
end$$;
set local request.jwt.claim.sub='db770000-0000-4000-8000-000000000001';
do $$
declare enrollment jsonb; a jsonb; patient uuid; encounter uuid;
begin
  enrollment:=public.activate_registration_trial(repeat('a',32),'{"source":"meta","email":"discard"}');
  a:=public.my_access()->'access';
  if not coalesce(enrollment @> '{"state":"activated","access":"free"}'
    and public.activate_registration_trial() @> '{"state":"existing","access":"free"}'
    and a @> '{"arrangement":"free","allowed":true,"read_only":false,"ends_at":null,"values":{"patients.limit":10,"ai.monthly_credits":0,"consultations.monthly_limit":"unlimited","exports":true,"diet_library.full":true,"agenda":true,"patient_superlink":true,"consultation_design":true,"diet_workshop":true}}',false)
    then raise exception 'invalid access % %',enrollment,a; end if;
  if (public.my_billing()->'access'->>'arrangement') is distinct from 'free' then raise exception 'billing view mismatch'; end if;
  insert into public.patients(full_name) values('Paciente para archivo') returning id into patient;
  encounter:=(public.start_consultation_draft(patient,'initial')).id;
  update public.consultations set status='completed',completed_at=now() where id=encounter;
  insert into public.patients(full_name) select 'Paciente '||i from generate_series(2,10) i;
  begin insert into public.patients(full_name) values('Número once'); raise exception 'quota missed';
  exception when insufficient_privilege then if sqlerrm<>'patients_limit_reached' then raise; end if; end;
  update public.patients set status='archived',archived_at=now() where id=patient;
  begin perform public.start_consultation_draft(patient,'follow_up'); raise exception 'archived consult';
  exception when insufficient_privilege then if sqlerrm<>'patient_reactivation_required' then raise; end if; end;
  begin insert into public.nutrition_plans(patient_id,professional_id) values(patient,auth.uid()); raise exception 'archived plan';
  exception when insufficient_privilege then if sqlerrm<>'patient_reactivation_required' then raise; end if; end;
  insert into public.patients(full_name) values('Reemplazo activo');
  begin update public.patients set status='active',archived_at=null where id=patient; raise exception 'quota on restore missed';
  exception when insufficient_privilege then if sqlerrm<>'patients_limit_reached' then raise; end if; end;
  if (select count(*) from public.patients)<>11 or not exists(select 1 from public.consultations where id=encounter)
    then raise exception 'history lost'; end if;
  update public.patients set status='archived',archived_at=now() where full_name='Reemplazo activo';
  update public.patients set status='active',archived_at=null where id=patient;
  perform public.start_consultation_draft(patient,'follow_up');
end$$;
set local request.jwt.claim.sub='db770000-0000-4000-8000-000000000002';
select public.activate_registration_trial();
do $$begin
  if exists(select 1 from public.patients) or exists(select 1 from public.consultations) then raise exception 'cross-owner access'; end if;
end$$;
reset role;
-- Agenda and AI services write with server permissions.
do $$declare archived public.patients; begin
  select * into strict archived from public.patients where professional_id='db770000-0000-4000-8000-000000000001' and status='archived';
  begin insert into public.agenda_entries(patient_id,professional_id) values(archived.id,archived.professional_id); raise exception 'archived appointment';
  exception when insufficient_privilege then if sqlerrm<>'patient_reactivation_required' then raise; end if; end;
  begin insert into private.ai_generations(patient_id,professional_id) values(archived.id,archived.professional_id); raise exception 'archived AI';
  exception when insufficient_privilege then if sqlerrm<>'patient_reactivation_required' then raise; end if; end;
end$$;
insert into private.professional_access(professional_id,plan_id,status,source,starts_at)
select 'db770000-0000-4000-8000-000000000002',id,'suspended','manual',now() from private.plans where code='esencial';
set local role authenticated;
do $$begin
  if (public.my_access()->'access'->>'read_only') is distinct from 'true'
    or (public.activate_registration_trial()->>'state') is distinct from 'ineligible' then raise exception 'suspension bypass'; end if;
end$$;
reset role;
update private.free_access_release set enabled=false;
do $$declare owner uuid:='db770000-0000-4000-8000-000000000001'; begin
  if not exists(select 1 from private.free_enrollments where professional_id=owner and campaign='{"source":"meta"}' and length(session_hash)=64)
    or exists(select 1 from private.registration_trials where professional_id=owner)
    or exists(select 1 from private.ai_credit_ledger where professional_id=owner)
    or exists(select 1 from private.billing_checkout_intents where professional_id=owner)
    or exists(select 1 from private.billing_subscriptions where professional_id=owner)
    or private.resolve_effective_entitlements(owner)->>'arrangement'<>'free' then raise exception 'unexpected side effects'; end if;
end$$;
rollback;
\echo PASS free enrollment, quota, archive, restore, isolation and release rollback
