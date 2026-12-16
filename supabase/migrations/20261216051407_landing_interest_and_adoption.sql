-- Anonymous section views stay separate from the historical registration funnel.
create table private.landing_interests (
  day date not null,
  session_hash text not null,
  interest text not null,
  primary key (day,session_hash,interest)
);
alter table private.landing_interests enable row level security;
revoke all on private.landing_interests from public,anon,authenticated,service_role;

create function private.record_landing_interest(p_session text,p_interest text)
returns boolean language plpgsql security definer set search_path='' as $$
declare
  today date := (now() at time zone 'America/Mexico_City')::date;
  hashed text;
begin
  if p_session is null or p_session !~ '^[0-9a-f]{32}$' or p_interest is null or
    p_interest not in ('video','weight','energy','prenatal','diabetes','interviews','review',
                       'evaluation','link','workshop','practice','costs') then return false; end if;
  hashed := encode(extensions.digest(p_session,'sha256'),'hex');
  if not exists(select 1 from private.registration_journey_events
    where kind='landing' and session_hash=hashed and occurred_at>=now()-interval '24 hours')
    then return false; end if;
  insert into private.landing_interests values(today,hashed,p_interest) on conflict do nothing;
  return true;
end;
$$;
create function public.record_landing_interest(p_session text,p_interest text)
returns boolean language sql security invoker set search_path='' as $$
  select private.record_landing_interest(p_session,p_interest);
$$;
revoke all on function public.record_landing_interest(text,text),private.record_landing_interest(text,text) from public;
grant execute on function public.record_landing_interest(text,text),private.record_landing_interest(text,text) to anon,authenticated;

-- Preserve the existing admin check, traffic attribution, dates and historic results.
create function private.landing_adoption(p_days integer)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare
  today date := (now() at time zone 'America/Mexico_City')::date;
  first_day date := today - (least(90,greatest(1,coalesce(p_days,30)))-1);
  since_at timestamptz := first_day::timestamp at time zone 'America/Mexico_City';
  result jsonb;
begin
  perform private.require_platform_admin();
  with interests as (
    select interest,count(distinct session_hash) as sessions
    from private.landing_interests where day between first_day and today group by interest
  ), accounts as (
    select f.professional_id, f.starts_at,
      coalesce(w.profile_completed,false) or
        (btrim(coalesce(p.full_name,''))<>'' and btrim(coalesce(p.professional_title,''))<>''
         and btrim(coalesce(p.biography,''))<>'') as profile,
      coalesce(w.patient_registered,false) or exists(select 1 from public.patients a
        where a.professional_id=f.professional_id and a.created_at>=f.starts_at) as patient
    from private.free_enrollments f join public.professional_profiles p on p.id=f.professional_id
    left join private.welcome_rewards w on w.professional_id=f.professional_id
    where f.starts_at>=since_at and f.starts_at<=now()
      and (w.professional_id is not null or f.session_hash is not null)
      and not exists(select 1 from private.user_simulations sim where sim.professional_id=f.professional_id)
  )
  select jsonb_build_object(
    'interests',coalesce((select jsonb_object_agg(interest,sessions) from interests),'{}'::jsonb),
    'adoption',jsonb_build_object(
      'accounts',count(*),'profiles',count(*) filter(where profile),'patients',count(*) filter(where patient),
      'consultations',count(*) filter(where exists(select 1 from public.consultations c
        where c.professional_id=a.professional_id and c.created_at>=a.starts_at and c.completed_at is not null and c.deleted_at is null)),
      'ai',count(*) filter(where exists(select 1 from private.ai_credit_ledger l
        where l.professional_id=a.professional_id and l.type='USAGE' and l.created_at>=a.starts_at))
    ),
    'purchases',jsonb_build_object(
      'topups',(select count(*) from (
        select t.professional_id from private.ai_credit_purchases t
        where t.mode='live' and t.amount_paid>0 and t.credited_at is not null
        group by t.professional_id having min(t.credited_at)>=since_at
      ) first_topups),
      'expansions',(select count(*) from (
        select b.professional_id from private.billing_payments b
        join private.billing_price_mappings m on m.id=b.price_mapping_id
        join private.plans pl on pl.id=m.plan_id
        where b.mode='live' and pl.code='v2_expansion' and b.amount_paid>0 and b.paid_at is not null
        group by b.professional_id having min(b.paid_at)>=since_at
      ) first_expansions)
    )
  ) into result from accounts a;
  return result;
end;
$$;
revoke all on function private.landing_adoption(integer) from public,anon,authenticated,service_role;
grant execute on function private.landing_adoption(integer) to authenticated;
create or replace function public.admin_landing_entry_metrics(p_days integer default 30)
returns jsonb language sql stable security invoker set search_path='' as $$
  select private.admin_landing_entry_metrics(p_days) || private.landing_adoption(p_days);
$$;
