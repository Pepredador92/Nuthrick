begin;

create table private.welcome_rewards (
  professional_id uuid primary key references private.free_enrollments(professional_id) on delete cascade,
  profile_completed boolean not null default false,
  patient_registered boolean not null default false,
  extra_granted boolean not null default false
);
alter table private.welcome_rewards enable row level security;
revoke all on private.welcome_rewards from public, anon, authenticated, service_role;

create function private.start_welcome_reward() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into private.welcome_rewards(professional_id) values(new.professional_id);
  perform private.grant_ai_bonus(new.professional_id, '23280ee5-df11-41cb-a104-89dab503d8fa',
    'welcome', 5, now() + interval '90 days');
  return new;
end;
$$;

create function private.advance_welcome_reward() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  owner_id uuid;
  is_profile boolean := tg_table_name = 'professional_profiles';
  reward private.welcome_rewards;
begin
  if is_profile then
    owner_id := new.id;
    if btrim(coalesce(new.full_name, '')) = '' or btrim(coalesce(new.professional_title, '')) = ''
       or btrim(coalesce(new.biography, '')) = '' then
      return new;
    end if;
  else
    owner_id := new.professional_id;
    if new.status <> 'active' or new.deleted_at is not null then return new; end if;
  end if;

  update private.welcome_rewards
  set profile_completed = profile_completed or is_profile,
      patient_registered = patient_registered or not is_profile
  where professional_id = owner_id and not extra_granted
    and case when is_profile then not profile_completed else not patient_registered end
  returning * into reward;

  if reward.profile_completed and reward.patient_registered then
    perform private.grant_ai_bonus(owner_id, 'da6c3ced-4cb7-437d-9c4f-210bdc0511ae',
      'reward', 5, now() + interval '90 days');
    update private.welcome_rewards set extra_granted = true where professional_id = owner_id;
  end if;
  return new;
end;
$$;

revoke all on function private.start_welcome_reward(), private.advance_welcome_reward()
  from public, anon, authenticated, service_role;

create trigger free_enrollment_welcome_reward after insert on private.free_enrollments
  for each row execute function private.start_welcome_reward();
create trigger professional_welcome_reward after update of full_name, professional_title, biography
  on public.professional_profiles for each row execute function private.advance_welcome_reward();
create trigger patient_welcome_reward after insert on public.patients
  for each row execute function private.advance_welcome_reward();

create function public.my_welcome_reward() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'profile_completed', profile_completed,
    'patient_registered', patient_registered,
    'extra_granted', extra_granted,
    'welcome_available', exists (
      select 1 from private.ai_bonus_lots l
      where l.professional_id = r.professional_id
        and l.operation_key = '23280ee5-df11-41cb-a104-89dab503d8fa'
        and l.expires_at > now() and l.remaining - l.reserved = 5
    )
  )
  from private.welcome_rewards r where professional_id = (select auth.uid());
$$;
revoke all on function public.my_welcome_reward() from public, anon, authenticated, service_role;
grant execute on function public.my_welcome_reward() to authenticated;

create table private.capacity_notices (
  professional_id uuid primary key references public.professional_profiles(id) on delete cascade
);
alter table private.capacity_notices enable row level security;
revoke all on private.capacity_notices from public, anon, authenticated, service_role;

create function public.claim_capacity_notice() returns boolean
language plpgsql security definer set search_path = '' as $$
declare
  owner_id uuid := auth.uid();
  access jsonb;
begin
  if owner_id is null or private.is_simulation(owner_id) or
    exists(select 1 from private.capacity_notices where professional_id = owner_id) then
    return false;
  end if;
  access := private.resolve_effective_entitlements(owner_id);
  if access->>'arrangement' is distinct from 'free'
    or coalesce((access->'patient_usage'->>'active')::int, 0) < 10 then
    return false;
  end if;
  insert into private.capacity_notices values(owner_id) on conflict do nothing;
  return found;
end;
$$;
revoke all on function public.claim_capacity_notice() from public, anon, authenticated, service_role;
grant execute on function public.claim_capacity_notice() to authenticated;

commit;
