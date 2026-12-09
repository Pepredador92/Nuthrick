begin;

alter table public.patients add column whatsapp_phone_confirmed_at timestamptz;

create function private.guard_patient_whatsapp_confirmation()
returns trigger language plpgsql set search_path = '' as $$
begin
  if new.phone is distinct from old.phone or new.country_code is distinct from old.country_code then
    new.whatsapp_phone_confirmed_at := null;
  elsif new.whatsapp_phone_confirmed_at is not null and coalesce(new.phone, '') !~ '^\+[1-9][0-9]{7,14}$' then
    raise exception 'invalid_patient_whatsapp_phone';
  end if;
  return new;
end;
$$;

revoke all on function private.guard_patient_whatsapp_confirmation() from public, anon, authenticated, service_role;
create trigger zz_patient_whatsapp_confirmation_guard
before update on public.patients
for each row execute function private.guard_patient_whatsapp_confirmation();

commit;
