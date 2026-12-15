// Applies the v2 catalog, monthly-only support and closed Live cutover to a
// disposable clone of the local phase-3 database. No remote services involved.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";

const container = "supabase_db_NuthrickProgressQA";
const database = `nuthrick_v2_cutover_${process.pid}`;
const root = new URL("../", import.meta.url);
const run = (args, input) => execFileSync("docker", args, {
  ...(input === undefined ? {} : { input }),
  encoding: "utf8",
  maxBuffer: 20 * 1024 * 1024,
});
const psql = (db, sql) => run([
  "exec", "-i", container, "psql", "-X", "-U", "postgres", "-d", db,
  "-v", "ON_ERROR_STOP=1", "-At",
], sql);
const migration = (name) => readFileSync(new URL(
  `supabase/migrations/${name}`,
  root,
), "utf8");

try {
  psql("postgres", `create database ${database} template nuth_phase3_local`);
  psql(database, `
    insert into private.ai_credit_packages(code,name,description,credits,price_amount,currency,active,internal_only,test_only)
    values
      ('CREDITOS_100_TEST','100 créditos','Legacy',100,99,'MXN',true,false,false),
      ('CREDITOS_500_TEST','500 créditos','Legacy',500,349,'MXN',true,false,false),
      ('CREDITOS_1000_TEST','1000 créditos','Legacy',1000,699,'MXN',true,false,false);
    update private.billing_live_configuration
      set preparation_enabled=true
      where id;
  `);

  psql(database, migration("20261215195208_business_model_v2_catalog.sql"));
  psql(database, migration("20261215195213_monthly_only_plan_support.sql"));
  const cutover = migration("20261215195230_business_model_v2_cutover.sql");
  psql(database, cutover);
  psql(database, cutover);
  const setupGate = migration("20261215200357_admin_live_catalog_setup.sql");
  psql(database, setupGate);
  psql(database, setupGate);

  psql(database, `
    do $$
    begin
      perform private.billing_live_guard(null,false);
      begin
        perform private.billing_live_guard(null,true);
        raise exception 'checkout_gate_unexpectedly_open';
      exception when others then
        if sqlerrm not in ('live_legal_pending','live_readiness_incomplete','live_checkout_disabled') then raise; end if;
      end;
    end $$;
  `);

  const checks = JSON.parse(psql(database, `
    select jsonb_build_object(
      'only_v2_plans_public', (select count(*)=4 and bool_and(code like 'v2_%') from private.plans where active and not internal_only),
      'legacy_plans_preserved_hidden', (select count(*)=2 and bool_and(active and internal_only) from private.plans where code in ('esencial','profesional')),
      'only_v2_packages_public', (select count(*)=3 and bool_and(code like 'V2_%') from private.ai_credit_packages where active and not internal_only),
      'legacy_packages_preserved_hidden', (select count(*)=3 and bool_and(active and internal_only) from private.ai_credit_packages where code in ('CREDITOS_100_TEST','CREDITOS_500_TEST','CREDITOS_1000_TEST')),
      'all_live_purchase_switches_closed',
        not (select checkout_enabled or public_sales_enabled from private.billing_live_configuration where id)
        and not (select credit_purchase_enabled from private.ai_live_pilot_configuration where id),
      'admin_setup_available_but_checkout_guarded',
        position('if p_checkout then' in pg_get_functiondef('private.billing_live_guard(uuid,boolean)'::regprocedure))>0,
      'free_plan_entitlements_preserved', exists(select 1 from private.plan_entitlements where plan_id=(select id from private.plans where code='gratis'))
    )
  `).trim());

  for (const [name, passed] of Object.entries(checks)) {
    assert.equal(passed, true, name);
  }

  console.log("PASS v2 catalog cutover compiles and is idempotent on a disposable local database");
  console.log("PASS legacy offers are preserved as hidden records, v2 is public, and Live purchase switches stay closed");
} finally {
  psql("postgres", `drop database if exists ${database} with (force)`);
}
