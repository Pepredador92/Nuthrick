begin;

-- Administrative Stripe setup (price sync, inspection and reconciliation)
-- must be possible before checkout readiness is complete. Only real checkout
-- keeps the full pre-live evidence and allowlist gate.
create or replace function private.billing_live_guard(
  p_owner uuid default null,
  p_checkout boolean default false
) returns void
language plpgsql security definer set search_path='' as $$
declare r jsonb;
begin
  if not (select preparation_enabled from private.billing_live_configuration where id) then
    raise exception 'live_preparation_disabled';
  end if;
  if p_checkout then
    if not private.billing_legal_ready() then
      raise exception 'live_legal_pending';
    end if;
    r:=private.pre_live_evidence();
    if (r->'summary'->>'ready')::integer<>15
      or (r->'summary'->>'pending')::integer<>0
      or (r->'summary'->>'blocked')::integer<>0 then
      raise exception 'live_readiness_incomplete';
    end if;
    if not (select checkout_enabled from private.billing_live_configuration where id) then
      raise exception 'live_checkout_disabled';
    end if;
    if not private.billing_live_customer_allowed(p_owner) then
      raise exception 'live_account_not_allowed';
    end if;
    if exists(
      select 1 from jsonb_array_elements(private.billing_live_readiness()->'checks') c
      where c->>'status'<>'ready'
    ) then
      raise exception 'live_readiness_incomplete';
    end if;
  end if;
end $$;
revoke all on function private.billing_live_guard(uuid,boolean)
  from public,anon,authenticated,service_role;

commit;
