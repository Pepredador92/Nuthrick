begin;
set local lock_timeout = '5s';

-- consultation_summary is an approved, plan-entitled feature introduced by
-- 20261205050805_consultation_key_points.sql. It reuses the consultation
-- support entitlement and is guarded by ai_feature_allowed; include it in the
-- production readiness allowlist without changing any feature or sale switch.
create or replace function private.ai_live_pilot_policy_valid()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((
      select production_enabled
        and production_daily_credits > 0
        and production_daily_generations between 1 and 1000
      from private.ai_live_pilot_configuration
      where id
    ), false)
    and not exists (
      select 1
      from private.ai_feature_config
      where enabled
        and (
          feature not in (
            'recall_24h',
            'pes_diagnosis',
            'diet_draft',
            'consultation_support',
            'consultation_summary',
            'patient_instructions',
            'intervention_strategy'
          )
          or execution_mode <> 'real'
        )
    )
    and exists (
      select 1
      from pg_proc
      where oid = 'private.ai_feature_allowed(uuid,text)'::regprocedure
        and position('ai_processing_consents' in prosrc) > 0
        and position('resolve_effective_entitlements' in prosrc) > 0
    );
$$;

revoke all on function private.ai_live_pilot_policy_valid()
  from public, anon, authenticated, service_role;
grant execute on function private.ai_live_pilot_policy_valid() to service_role;

commit;
