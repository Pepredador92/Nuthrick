// Creates the new model's seven Stripe LIVE products/prices without touching
// the current catalogue. Objects are not linked to the public app catalogue by
// this script; the database migration and launch activation remain separate.
// Usage: deno run --allow-run=stripe --allow-env scripts/create-business-model-live-catalog.ts [--apply]
import { createHash } from "node:crypto";

const expectedAccount = "acct_1UJP0IDDGKbaZsh7";
const apply = Deno.args.includes("--apply");
if (Deno.args.some((arg) => arg !== "--apply")) {
  throw new Error("Usage: create-business-model-live-catalog.ts [--apply]");
}

const plans = [
  {
    id: "dd1e1cdc-4483-4ad1-90a3-459d1d051c96",
    name: "Expansión",
    description: "Pacientes ilimitados. La inteligencia artificial se compra mediante recargas.",
    price: 39,
    credits: 0,
  },
  {
    id: "655e4d1b-c6f8-4f24-b0d5-3c4d96ee6236",
    name: "AI Plus",
    description: "Pacientes ilimitados y 25 créditos de IA al mes.",
    price: 149,
    credits: 25,
  },
  {
    id: "d13b71a9-bca6-44c5-8eb7-a813b1e7c527",
    name: "AI Esencial",
    description: "Pacientes ilimitados y 65 créditos de IA al mes.",
    price: 349,
    credits: 65,
  },
  {
    id: "18f76fa9-1547-4756-843e-bae3268d23c7",
    name: "AI Profesional",
    description: "Pacientes ilimitados y 100 créditos de IA al mes.",
    price: 449,
    credits: 100,
  },
] as const;

const packages = [
  {
    id: "d8001eb7-3f7c-4153-99ed-b77038aad234",
    name: "Mini",
    credits: 4,
    price: "49.00",
  },
  {
    id: "0d7b5d80-836f-41be-b7f3-2a3b606a167d",
    name: "Smart",
    credits: 10,
    price: "99.00",
  },
  {
    id: "0dc830bb-ecfc-476c-a995-bab64014e881",
    name: "Plus",
    credits: 20,
    price: "149.00",
  },
] as const;

const md5 = (value: string) => createHash("md5").update(value).digest("hex");
function jsonOutput(output: string): Record<string, unknown> {
  const start = output.indexOf("{");
  if (start < 0) throw new Error("stripe_cli_invalid_json");
  return JSON.parse(output.slice(start)) as Record<string, unknown>;
}

async function stripe(args: string[], allowMissing = false) {
  const result = await new Deno.Command("stripe", {
    args: [...args, "--live"],
    stdout: "piped",
    stderr: "piped",
  }).output();
  const stdout = new TextDecoder().decode(result.stdout);
  const stderr = new TextDecoder().decode(result.stderr);
  let response: Record<string, unknown>;
  try {
    response = jsonOutput(stdout || stderr);
  } catch {
    throw new Error("stripe_cli_invalid_response");
  }
  const error = response.error as Record<string, unknown> | undefined;
  if (error) {
    if (allowMissing && error.code === "resource_missing") return null;
    throw new Error(`stripe_${String(error.code ?? "request_failed")}`);
  }
  return response;
}

const identity = await new Deno.Command("stripe", {
  args: ["whoami"],
  stdout: "piped",
  stderr: "piped",
}).output();
const identityText = new TextDecoder().decode(identity.stdout);
const activeAccountLine = identityText.split("\n").find((line) =>
  line.trimStart().startsWith("Account")
);
if (
  !identity.success || !activeAccountLine?.includes(expectedAccount) ||
  !activeAccountLine.includes("live")
) throw new Error("stripe_live_account_mismatch");

function assertLiveObject(value: Record<string, unknown>, label: string) {
  if (value.livemode !== true) throw new Error(`${label}_not_live`);
}

async function ensureProduct(
  productId: string,
  name: string,
  description: string,
  metadata: Record<string, string>,
): Promise<string | null> {
  let product = await stripe(["products", "retrieve", productId], true);
  if (!product) {
    if (!apply) {
      console.log(`CREATE product ${productId} · ${name}`);
      return null;
    }
    const args = [
      "products", "create", "--id", productId, "--name", name,
      "--description", description, "--confirm",
      "--idempotency", `nuthrick:live:product:${productId}`,
    ];
    for (const [key, value] of Object.entries(metadata)) {
      args.push("-d", `metadata[${key}]=${value}`);
    }
    product = await stripe(args);
  }
  assertLiveObject(product!, "product");
  if (
    product!.id !== productId || product!.name !== name ||
    product!.active !== true
  ) throw new Error(`stripe_product_mismatch:${productId}`);
  const existingMetadata = product!.metadata as Record<string, string> | undefined;
  for (const [key, value] of Object.entries(metadata)) {
    if (existingMetadata?.[key] !== value) {
      throw new Error(`stripe_product_metadata_mismatch:${productId}`);
    }
  }
  return String(product!.id);
}

async function ensurePrice(args: {
  lookupKey: string;
  productId: string;
  amount: number;
  interval: "month" | "one_time";
  metadata: Record<string, string>;
  nickname: string;
}): Promise<string | null> {
  const list = await stripe([
    "prices", "list", "--lookup-keys", args.lookupKey, "--limit", "10",
  ]);
  const data = list?.data as Record<string, unknown>[] | undefined;
  if ((data?.length ?? 0) > 1) {
    throw new Error(`stripe_duplicate_lookup_key:${args.lookupKey}`);
  }
  let price = data?.[0] ?? null;
  if (!price) {
    if (!apply) {
      console.log(`CREATE price ${args.lookupKey} · $${args.amount / 100} MXN`);
      return null;
    }
    const createArgs = [
      "prices", "create", "--product", args.productId, "--currency", "mxn",
      "--unit-amount", String(args.amount), "--lookup-key", args.lookupKey,
      "--nickname", args.nickname, "--confirm",
      "--idempotency", `nuthrick:live:price:${args.lookupKey}`,
    ];
    if (args.interval === "month") {
      createArgs.push("--recurring.interval", "month");
    }
    for (const [key, value] of Object.entries(args.metadata)) {
      createArgs.push("-d", `metadata[${key}]=${value}`);
    }
    price = await stripe(createArgs);
  }
  assertLiveObject(price!, "price");
  const interval = args.interval === "one_time" ? null : args.interval;
  const actualInterval = (price!.recurring as Record<string, unknown> | null)?.interval ?? null;
  const productId = typeof price!.product === "string"
    ? price!.product
    : (price!.product as Record<string, unknown> | null)?.id;
  if (
    price!.lookup_key !== args.lookupKey || price!.active !== true ||
    price!.unit_amount !== args.amount || price!.currency !== "mxn" ||
    productId !== args.productId || actualInterval !== interval
  ) throw new Error(`stripe_price_mismatch:${args.lookupKey}`);
  const existingMetadata = price!.metadata as Record<string, string> | undefined;
  for (const [key, value] of Object.entries(args.metadata)) {
    if (existingMetadata?.[key] !== value) {
      throw new Error(`stripe_price_metadata_mismatch:${args.lookupKey}`);
    }
  }
  return String(price!.id);
}

const verified: { name: string; productId: string | null; priceId: string | null }[] = [];
for (const plan of plans) {
  const productId = `nuthrick_live_${plan.id.replaceAll("-", "")}`;
  const amount = plan.price * 100;
  const lookupKey = md5(`${plan.id}:monthly:${amount}:MXN:stripe:live`);
  const verifiedProductId = await ensureProduct(productId, plan.name, plan.description, {
    nuthrick_plan: plan.id,
    nuthrick_catalog_version: "v2",
  });
  const verifiedPriceId = await ensurePrice({
    lookupKey,
    productId,
    amount,
    interval: "month",
    nickname: `${plan.name} · mensual`,
    metadata: {
      nuthrick_plan: plan.id,
      nuthrick_interval: "monthly",
      nuthrick_catalog_version: "v2",
    },
  });
  verified.push({ name: `${plan.name} mensual`, productId: verifiedProductId, priceId: verifiedPriceId });
}

for (const item of packages) {
  const amount = Math.round(Number(item.price) * 100);
  const lookupKey = md5(
    `${item.id}:1:${item.credits}:0:${item.price}:MXN:stripe:live`,
  );
  const productId = `nuthrick_credit_${lookupKey}`;
  const verifiedProductId = await ensureProduct(
    productId,
    `Nuthrick · ${item.name}`,
    `Recarga única de ${item.credits} créditos de IA.`,
    {
      nuthrick_package: item.id,
      nuthrick_catalog_version: "v2",
    },
  );
  const verifiedPriceId = await ensurePrice({
    lookupKey,
    productId,
    amount,
    interval: "one_time",
    nickname: `${item.name} · recarga única`,
    metadata: {
      nuthrick_package: item.id,
      version: "1",
      credits: String(item.credits),
      bonus: "0",
      nuthrick_catalog_version: "v2",
    },
  });
  verified.push({ name: `${item.name} recarga`, productId: verifiedProductId, priceId: verifiedPriceId });
}

for (const item of verified) {
  console.log(`${item.name}: product=${item.productId ?? "pending"} price=${item.priceId ?? "pending"}`);
}
console.log(apply
  ? "Verified v2 Stripe Live catalogue. Existing products and prices were not changed."
  : "Dry run only. Review the v2 Stripe Live catalogue, then pass --apply to create missing objects.");
