// Compiles and re-applies the monthly-only billing migration against an
// isolated schema-only clone of local Supabase. No app records or Stripe calls.
import { execFileSync } from "node:child_process";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const container = "supabase_db_NuthrickProgressQA";
const database = `nuthrick_monthly_support_${process.pid}`;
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

try {
  psql("postgres", `create database ${database}`);
  let schema = run([
    "exec", container, "pg_dump", "-U", "postgres", "-d", "nuth_phase3_local",
    "--schema-only", "--no-owner", "-n", "public", "-n", "private",
    "-n", "auth", "-n", "storage", "-n", "extensions",
  ]);
  schema = schema
    .replace(
      "CREATE SCHEMA extensions;",
      'CREATE SCHEMA extensions;\nCREATE EXTENSION citext WITH SCHEMA extensions;\nCREATE EXTENSION btree_gist WITH SCHEMA extensions;\nCREATE EXTENSION pgcrypto WITH SCHEMA extensions;\nCREATE EXTENSION "uuid-ossp" WITH SCHEMA extensions;',
    )
    .replace(
      "CREATE SCHEMA public;",
      "CREATE SCHEMA public;\nCREATE EXTENSION postgis WITH SCHEMA public;\nCREATE EXTENSION pg_trgm WITH SCHEMA public;",
    )
    .replace(/ALTER DEFAULT PRIVILEGES[^;]+;/g, "");
  psql(database, `drop schema public;\n${schema}`);

  const migration = readFileSync(new URL(
    "supabase/migrations/20261215123000_monthly_only_plan_support.sql",
    root,
  ), "utf8");
  psql(database, migration);
  psql(database, migration);
  const checks = psql(database, `
    select jsonb_build_object(
      'public_catalog_monthly_only', position('annual_price is not null' in pg_get_functiondef('private.billing_subscription_before_retention(text,jsonb)'::regprocedure))>0,
      'live_readiness_accepts_v2_catalog', position('v2_profesional' in pg_get_functiondef('private.billing_pilot_readiness()'::regprocedure))>0,
      'live_readiness_has_no_fixed_two_plan_gate', position('(select count(*)=2 from private.plans where active and not internal_only) and not exists' in pg_get_functiondef('private.billing_pilot_readiness()'::regprocedure))=0,
      'sales_inspection_skips_missing_annual_prices', position('annual_price is not null' in pg_get_functiondef('private.billing_server_before_simulator(text,jsonb)'::regprocedure))>0
    )
  `).trim();
  const result = JSON.parse(checks);
  for (const [name, passed] of Object.entries(result)) {
    assert.equal(passed, true, name);
  }
  console.log("PASS monthly-only migration compiles and is idempotent on isolated local schema");
  console.log("PASS v2 catalog readiness and Live inspection accept monthly-only plans");
} finally {
  psql("postgres", `drop database if exists ${database} with (force);`);
}
