import {readFileSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
const read=p=>readFileSync(new URL(p,import.meta.url),'utf8');
const migration=p=>read(p).replace(/^begin;\s*/m,'').replace(/commit;\s*$/,'');
const sql=`begin;
create role anon nologin;create role authenticated nologin;create role service_role nologin bypassrls;
create schema private;create schema auth;
grant usage on schema private,auth,public to service_role,authenticated;
create function private.is_platform_admin() returns boolean language sql as $$ select current_setting('test.admin',true)='yes' $$;
create function private.require_platform_admin() returns uuid language plpgsql as $$
begin
  if not coalesce(private.is_platform_admin(),false) then raise exception 'admin_required' using errcode='42501'; end if;
  return '00000000-0000-4000-8000-000000000001';
end $$;
create function auth.uid() returns uuid language sql as $$ select nullif(current_setting('test.uid',true),'')::uuid $$;
create schema extensions;
create extension citext with schema extensions;
grant usage on schema extensions to service_role;
create table public.professional_profiles(id uuid primary key, storage_key uuid not null unique, onboarding_completed boolean not null default false);
create table public.public_professional_pages(
 slug extensions.citext primary key, profile_key uuid not null references public.professional_profiles(storage_key)
);
grant select on public.professional_profiles, public.public_professional_pages to service_role;
create table private.plans(id uuid primary key, name text not null, active boolean not null default true, internal_only boolean not null default false);
create table private.billing_price_mappings(id uuid primary key, plan_id uuid references private.plans, interval text not null);
create table private.billing_checkout_intents(
  id uuid primary key, professional_id uuid not null, price_mapping_id uuid references private.billing_price_mappings,
  mode text not null, state text not null, provider_session_id text, trial_days integer not null default 0
);
${migration('../supabase/migrations/20260929223000_site_visit_analytics.sql')}
${migration('../supabase/migrations/20260929225706_private_visit_analytics.sql')}
${migration('../supabase/migrations/20260929230241_analytics_private_aggregate.sql')}
${migration('../supabase/migrations/20261124204841_public_profile_visit_totals.sql')}
${migration('../supabase/migrations/20261203232659_registration_journey_analytics.sql')}
${read('./test-site-analytics.sql')}
${read('./test-registration-journey.sql')}
rollback;`;
const result=spawnSync('psql',['-X','-q','-h',process.env.AGENDA_TEST_HOST||'/tmp',...(process.env.PGPORT?['-p',process.env.PGPORT]:[]),'-d',process.env.AGENDA_TEST_DATABASE||'postgres','-v','ON_ERROR_STOP=1'],{input:sql,encoding:'utf8'});
process.stdout.write(result.stdout||'');process.stderr.write(result.stderr||'');process.exit(result.status??1);
