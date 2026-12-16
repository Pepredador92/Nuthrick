import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, expect, it, vi } from "vitest";
import { MyPlanPage } from "./MyPlanPage";
import { PaymentsPage, PromotionEditorPage } from "./AdminBillingPages";
import { CheckoutChoice } from "./CheckoutChoice";
import { billingReturn, rememberPlan } from "./returnToPlan";
import { checkoutAmount, hostedUrl } from "./api";
const { rpc, invoke, refresh, auth } = vi.hoisted(() => ({
  rpc: vi.fn(),
  invoke: vi.fn(),
  refresh: vi.fn(),
  auth: {
    user: { id: "ba000000-0000-4000-8000-000000000002" } as
      | { id: string }
      | null,
  },
}));
vi.mock(
  "@/src/lib/supabase",
  () => ({ supabase: { rpc, functions: { invoke } } }),
);
vi.mock(
  "@/src/features/admin/AccessProvider",
  () => ({ useAccess: () => ({ refresh }) }),
);
vi.mock("@/src/features/auth/AuthProvider", () => ({ useAuth: () => auth }));
const plan = {
  id: "bd000000-0000-4000-8000-000000000001",
  code: "esencial",
  name: "Esencial",
  description: "Plan de prueba",
  active: true,
  internal_only: false,
  display_order: 1,
  monthly_price: 349,
  annual_price: 3490,
  currency: "MXN",
  values: { "ai.monthly_credits": 10, "patients.limit": 30 },
};
const subscription = {
  id: "sub-local",
  professional_id: "ba000000-0000-4000-8000-000000000002",
  plan_id: plan.id,
  plan_name: "Esencial",
  interval: "monthly",
  amount: 34900,
  currency: "MXN",
  state: "active",
  period_start: "2026-09-01T00:00:00Z",
  period_end: "2026-10-01T00:00:00Z",
  paid_through: "2026-10-01T00:00:00Z",
  cancel_at_period_end: false,
  grace_until: null,
  manual_hold: false,
  pending_plan_id: null,
  provider: "stripe",
  campaign_snapshot: null,
};
const summary = {
  mode: "test",
  enabled: true,
  test_eligible: true,
  subscription,
  access: { plan_name: "Esencial", status: "active", values: plan.values },
  payments: [],
  credits: { included: 10, additional: 20 },
};
beforeEach(() => {
  vi.clearAllMocks();
  HTMLDialogElement.prototype.showModal ??= function () { this.open = true; };
  HTMLDialogElement.prototype.close ??= function () { this.open = false; };
  localStorage.clear();
  auth.user = { id: subscription.professional_id };
  invoke.mockResolvedValue({ data: { requested: true }, error: null });
  refresh.mockResolvedValue(undefined);
  rpc.mockImplementation(async (
    name: string,
    args?: { p_action?: string; p_data?: Record<string, unknown> },
  ) => ({
    data: name === "my_billing"
      ? summary
      : name === "plan_catalog"
      ? [plan]
      : name === "admin_api"
      ? { plans: [plan], entitlements: [] }
      : args?.p_action === "save_campaign"
      ? args.p_data
      : null,
    error: null,
  }));
});
const show = (component: React.ReactNode, path = "/app/my-plan") =>
  render(<MemoryRouter initialEntries={[path]}>{component}</MemoryRouter>);
it.each([[34900, 'Reembolsado'], [12300, 'Reembolso parcial']] as const)('shows verified refund %s without losing the original payment', async (refunded, label) => {
  const payment = {provider_invoice_id:'in_refund',amount_paid:34900,amount_due:34900,refunded_amount:refunded,currency:'MXN',status:'paid',issued_at:'2026-09-30T07:55:00Z',paid_at:'2026-09-30T07:55:00Z',hosted_url:null};
  rpc.mockImplementation(async(name:string)=>({data:name==='my_billing'?{...summary,mode:'live',subscription:{...subscription,latest_invoice_id:'in_refund'},payments:[payment]}:[],error:null}));
  show(<MyPlanPage />, '/app/my-plan?checkout=success');
  expect(await screen.findByText(label)).toBeInTheDocument();
  expect(screen.getByText(/Devuelto:/)).toHaveTextContent(refunded===34900?'$349.00':'$123.00');
  expect(screen.queryByText(/Estamos confirmando tu pago/)).not.toBeInTheDocument();
  expect(screen.getByText('Activa')).toBeInTheDocument();
});
it('shows the refund in the administrative payment history', async()=>{
  rpc.mockResolvedValue({data:[{provider_invoice_id:'in_refund',amount_paid:34900,amount_due:34900,refunded_amount:34900,currency:'MXN',status:'paid',issued_at:'2026-09-30T07:55:00Z',hosted_url:null}],error:null});
  show(<PaymentsPage />,'/admin/payments');
  expect(await screen.findByText('Reembolsado')).toBeInTheDocument();
});
it('Live checkout discloses recurring real charges and never asks for a test card', async () => {
  rpc.mockResolvedValue({ data: { ...summary, mode: 'live', checkout_eligible: true, subscription: null }, error: null });
  show(<CheckoutChoice plan={plan} interval="monthly" close={() => {}} />);
  expect(await screen.findByText(/Cobro real · Expansión se renueva automáticamente cada mes/)).toBeInTheDocument();
  expect(screen.queryByText(/Usa únicamente datos de tarjeta de prueba/)).not.toBeInTheDocument();
  expect(screen.queryByText(/En TEST no se activa/)).not.toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Continuar al pago' })).toBeEnabled();
});
it('does not show or request a welcome trial before an expansion purchase', async () => {
  const interval = 'monthly' as const;
  rpc.mockResolvedValue({ data: { ...summary, mode: 'live', checkout_eligible: true, subscription: null, welcome_trial: { eligible: true, days: 30 } }, error: null });
  show(<CheckoutChoice plan={plan} interval={interval} close={() => {}} />);
  expect(await screen.findByRole('button', { name: 'Continuar al pago' })).toBeEnabled();
  expect(screen.queryByText(/30 días gratis|Hoy \$0|primer cobro previsto/i)).not.toBeInTheDocument();
  expect(screen.queryByRole('checkbox', { name: /Acepto que, al terminar/ })).not.toBeInTheDocument();
});
it('explains a production checkout block so the professional can return with the same account', async () => {
  rpc.mockResolvedValue({ data: { ...summary, mode: 'live', checkout_eligible: true, subscription: null }, error: null });
  invoke.mockResolvedValue({ data: null, error: { context: { json: async () => ({ error: 'live_readiness_incomplete' }) } } });
  show(<CheckoutChoice plan={plan} interval="monthly" close={() => {}} />);
  fireEvent.click(await screen.findByRole('button', { name: 'Continuar al pago' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('Tu cuenta se conservó y podrás continuar con ella más tarde.');
  expect(screen.getByRole('button', { name: 'Continuar al pago' })).toBeEnabled();
});
it('a promotional code displays its payable price without reviving the retired trial', async () => {
  rpc.mockResolvedValue({ data: { ...summary, mode: 'live', checkout_eligible: true, subscription: null, welcome_trial: { eligible: true, days: 30 } }, error: null });
  invoke.mockResolvedValue({data:{campaign:{name:'Descuento de prueba',benefits:[{type:'percentage_discount',amount:20,duration:{kind:'invoice'}}]}},error:null});
  show(<CheckoutChoice plan={plan} interval="monthly" close={() => {}} />);
  expect(await screen.findByLabelText('Código promocional (opcional)')).toBeInTheDocument();
  fireEvent.change(screen.getByLabelText('Código promocional (opcional)'),{target:{value:'PROMO'}});
  fireEvent.click(screen.getByRole('button',{name:'Aplicar código'}));
  await screen.findByText('Descuento de prueba');
  expect(screen.queryByText(/30 días gratis|Hoy \$0|primer cobro previsto/i)).not.toBeInTheDocument();
  expect(screen.getByRole('button',{name:'Continuar al pago'})).toBeEnabled();
  expect(screen.getByText(/Precio normal:/)).toHaveTextContent('Total: $279.20');
});
it('keeps legacy trial history distinct from current free access and does not promise a future trial charge', async () => {
  const cancelled = false;
  rpc.mockImplementation(async (name:string)=>({data:name==='my_billing'?{...summary, mode:'live',subscription:{...subscription,state:'trial',paid_through:null,cancel_at_period_end:cancelled},access:{...summary.access,status:'trial',ends_at:subscription.period_end}}:[],error:null}));
  show(<MyPlanPage />, '/app/my-plan?checkout=success');
  await screen.findByText('Acceso temporal heredado');
  expect(screen.queryByText(/Tu pago está confirmado/)).not.toBeInTheDocument();
  expect(screen.queryByText(/30 días gratis|Primer cobro|Después se cobrarán automáticamente/)).not.toBeInTheDocument();
});
it("Mi plan presents local balances and uses an explicit cancellation confirmation", async () => {
  show(<MyPlanPage />);
  expect(await screen.findByText("Esencial")).toBeInTheDocument();
  expect(screen.getByText("30")).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Cancelar suscripción" }));
  expect(screen.getByRole("dialog", { name: "Cancelar al terminar tu período" })).toBeVisible();
  expect(invoke).not.toHaveBeenCalled();
  fireEvent.click(
    screen.getByRole("button", {
      name: "Confirmar cancelación al vencimiento",
    }),
  );
  await waitFor(() =>
    expect(invoke).toHaveBeenCalledWith(
      "billing",
      expect.objectContaining({
        body: expect.objectContaining({
          action: "cancel",
          operation_key: expect.any(String),
        }),
      }),
    )
  );
  expect(await screen.findByText(/Solicitud enviada/)).toBeInTheDocument();
});
it("confirms an Expansion cancellation from its modal and shows the scheduled state", async () => {
  const expansion = { ...plan, code: "v2_expansion", name: "Paquete de expansión", monthly_price: 39 };
  let scheduled = false;
  rpc.mockImplementation(async (name: string) => ({
    data: name === "my_billing" ? {
      ...summary, mode: "live",
      subscription: { ...subscription, amount: 3900, cancel_at_period_end: scheduled },
    } : name === "plan_catalog" ? [expansion] : null,
    error: null,
  }));
  invoke.mockResolvedValue({ data: { requested: true }, error: null });
  show(<MyPlanPage />);
  const cancel = await screen.findByRole("button", { name: "Cancelar Expansión" });
  fireEvent.click(cancel);
  expect(screen.getByRole("dialog", { name: "Cancelar Expansión al terminar tu periodo" })).toBeVisible();
  fireEvent.click(screen.getByRole("button", { name: "Conservar Expansión" }));
  expect(invoke).not.toHaveBeenCalled();
  fireEvent.click(cancel);
  fireEvent.click(screen.getByRole("button", { name: "Confirmar cancelación" }));
  const pending = await screen.findByRole("dialog", { name: "Solicitud de cancelación enviada" });
  expect(pending).toBeVisible();
  expect(screen.queryByText("Cancelación confirmada")).not.toBeInTheDocument();
  expect(screen.queryByRole("button", { name: "Confirmar cancelación" })).not.toBeInTheDocument();
  scheduled = true;
  fireEvent.click(within(pending).getByRole("button", { name: "Actualizar estado" }));
  const confirmed = await screen.findByRole("dialog", { name: "Cancelación confirmada" });
  expect(confirmed).toHaveTextContent(/seguirá activa hasta el/);
  expect(screen.getByText(/Cancelación programada para/)).toBeVisible();
  fireEvent.click(screen.getByRole("button", { name: "Entendido" }));
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Ver confirmación" }));
  expect(screen.getByRole("dialog", { name: "Cancelación confirmada" })).toBeVisible();
  expect(invoke).toHaveBeenCalledTimes(1);
  expect(invoke).toHaveBeenCalledWith("billing", expect.objectContaining({
    body: expect.objectContaining({ action: "cancel" }),
  }));
});

it("offers a cheaper catalog plan without cancelling or charging until confirmation", async () => {
  const cheaper = { ...plan, id: "cheaper-plan", name: "Plan económico", monthly_price: 120, annual_price: 1200 };
  rpc.mockImplementation(async (name: string) => ({ data: name === "my_billing" ? summary : [plan, cheaper], error: null }));
  show(<MyPlanPage />);
  await screen.findByText("Esencial");
  fireEvent.click(screen.getByRole("button", { name: "Cancelar suscripción" }));
  fireEvent.click(screen.getByRole("button", { name: /Ver Plan económico/ }));
  expect(invoke).not.toHaveBeenCalled();
  expect(screen.getByLabelText("Plan")).toHaveValue("cheaper-plan");
  fireEvent.click(screen.getByRole("button", { name: "Confirmar cambio" }));
  await waitFor(() => expect(invoke).toHaveBeenCalledWith("billing", expect.objectContaining({ body: expect.objectContaining({ action: "change", plan_id: "cheaper-plan", interval: "monthly" }) })));
});
it("keeping the subscription exits cancellation without a billing request", async () => {
  show(<MyPlanPage />);
  await screen.findByText("Esencial");
  fireEvent.click(screen.getByRole("button", { name: "Cancelar suscripción" }));
  expect(screen.queryByRole("button", { name: /Ver .* ·/ })).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Conservar suscripción" }));
  expect(invoke).not.toHaveBeenCalled();
  expect(screen.queryByRole("button", { name: "Confirmar cancelación al vencimiento" })).not.toBeInTheDocument();
});
it("does not offer unavailable plans or savings against a discounted subscription that are not real", async () => {
  const candidates = [
    { ...plan, id: "no-price", monthly_price: null },
    { ...plan, id: "internal", monthly_price: 20, internal_only: true },
    { ...plan, id: "inactive", monthly_price: 20, active: false },
    { ...plan, id: "other-currency", monthly_price: 20, currency: "USD" },
    { ...plan, id: "costlier-than-promotion", monthly_price: 120 },
  ];
  rpc.mockImplementation(async (name: string) => ({ data: name === "my_billing" ? { ...summary, subscription: { ...subscription, amount: 10000 } } : [plan, ...candidates], error: null }));
  show(<MyPlanPage />);
  await screen.findByText("Esencial");
  fireEvent.click(screen.getByRole("button", { name: "Cancelar suscripción" }));
  expect(screen.queryByLabelText("Alternativas de plan")).not.toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Confirmar cancelación al vencimiento" })).toBeEnabled();
});
it("the checkout success URL does not activate or invoke any billing mutation", async () => {
  rpc.mockImplementation(async (name: string) => ({
    data: name === "my_billing"
      ? {
        ...summary,
        subscription: null,
        access: { ...summary.access, plan_name: null },
      }
      : [plan],
    error: null,
  }));
  show(<MyPlanPage />, "/app/my-plan?checkout=success");
  expect(await screen.findByText("Acceso gratuito")).toBeInTheDocument();
  expect(screen.getByText(/Estamos confirmando/)).toBeInTheDocument();
  expect(invoke).not.toHaveBeenCalled();
});
it("suspended subscribers retain the payment recovery action", async () => {
  rpc.mockImplementation(async (name: string) => ({
    data: name === "my_billing"
      ? { ...summary, subscription: { ...subscription, state: "suspended" } }
      : [plan],
    error: null,
  }));
  show(<MyPlanPage />);
  expect(await screen.findByText(/Puedes consultar tus expedientes/))
    .toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Administrar pago y facturas" }))
    .toBeEnabled();
  expect(screen.getByRole("button", { name: "Cambiar plan" })).toBeDisabled();
});
it("unsafe invoice links are not rendered as clickable external links", async () => {
  rpc.mockImplementation(async (name: string) => ({
    data: name === "my_billing"
      ? {
        ...summary,
        payments: [{
          provider_invoice_id: "in_fixture",
          amount_paid: 34900,
          currency: "MXN",
          status: "paid",
          issued_at: "2026-09-01",
          hosted_url: "https://evil.test/invoice",
        }],
      }
      : [plan],
    error: null,
  }));
  show(<MyPlanPage />);
  await screen.findByText("Pagado");
  expect(screen.queryByRole("link", { name: /Ver en Stripe/ })).not
    .toBeInTheDocument();
});
it("new university campaigns can combine a promotional price and welcome credits", async () => {
  show(<PromotionEditorPage />);
  await screen.findByLabelText("Nombre");
  fireEvent.change(screen.getByLabelText("Nombre"), {
    target: { value: "Universidad UAZ" },
  });
  fireEvent.change(screen.getByLabelText("Código"), {
    target: { value: "UAZ2026" },
  });
  fireEvent.click(screen.getByLabelText("Esencial"));
  fireEvent.click(screen.getByRole("button", { name: "Añadir beneficio" }));
  fireEvent.click(screen.getByRole("button", { name: "Guardar promoción" }));
  await waitFor(() =>
    expect(rpc).toHaveBeenCalledWith(
      "billing_admin_api",
      expect.objectContaining({
        p_action: "save_campaign",
        p_data: expect.objectContaining({
          code: "UAZ2026",
          audience: "university",
          eligible_plan_ids: [plan.id],
          benefits: expect.arrayContaining([
            expect.objectContaining({
              type: "custom_price",
              amount: 249,
              duration: { kind: "months", months: 12 },
            }),
            expect.objectContaining({ type: "initial_ai_credits", amount: 20 }),
          ]),
          max_redemptions: 100,
        }),
      }),
    )
  );
});
it("Checkout requires validated promotion preview before sending to Stripe", async () => {
  invoke.mockResolvedValue({
    data: {
      price: { amount: 34900, currency: "MXN" },
      campaign: {
        code: "UAZ2026",
        name: "Universidad UAZ",
        benefits: [{
          type: "custom_price",
          amount: 249,
          duration: { kind: "months", months: 12 },
        }],
        fallback: "normal_plan",
      },
    },
    error: null,
  });
  rpc.mockResolvedValue({
    data: { ...summary, subscription: null },
    error: null,
  });
  show(<CheckoutChoice plan={plan} interval="monthly" close={() => {}} />);
  await waitFor(() =>
    expect(screen.getByRole("button", { name: "Continuar a Stripe Test" }))
      .toBeEnabled()
  );
  fireEvent.change(screen.getByLabelText("Código promocional (opcional)"), {
    target: { value: "UAZ2026" },
  });
  expect(screen.getByRole("button", { name: "Continuar a Stripe Test" }))
    .toBeDisabled();
  fireEvent.click(screen.getByRole("button", { name: "Aplicar código" }));
  expect(await screen.findByText("Universidad UAZ")).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Continuar a Stripe Test" }))
    .toBeEnabled();
  expect(screen.getByText(/\$249.00 MXN/)).toBeInTheDocument();
});
it("Test allowlist gates Checkout for an ordinary signed-in account", async () => {
  rpc.mockResolvedValue({
    data: { ...summary, test_eligible: false, subscription: null },
    error: null,
  });
  show(<CheckoutChoice plan={plan} interval="monthly" close={() => {}} />);
  expect(await screen.findByText(/aún no está autorizada/)).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Continuar a Stripe Test" }))
    .toBeDisabled();
});
it("plan selection survives login but never creates an external redirect", () => {
  rememberPlan(plan.id, "annual");
  expect(billingReturn()).toBe(`/planes?plan=${plan.id}&interval=annual`);
  localStorage.setItem(
    "nuthrick:billing-selection",
    JSON.stringify({
      id: "https://evil.test/",
      interval: "annual",
      at: Date.now(),
    }),
  );
  expect(billingReturn()).toBeNull();
});
it("promotional amount display uses cents and respects normal-price fallback", () => {
  expect(
    checkoutAmount(34900, [{
      type: "custom_price",
      amount: 249,
      duration: { kind: "months", months: 12 },
    }]),
  ).toBe(24900);
  expect(
    checkoutAmount(49900, [{
      type: "percentage_discount",
      amount: 20,
      duration: { kind: "months", months: 3 },
    }]),
  ).toBe(39920);
  expect(checkoutAmount(34900)).toBe(34900);
  expect(hostedUrl("https://billing.stripe.com.evil.test/p", "portal"))
    .toBeNull();
});

it('shows permanent access and capacity without an expiry or subscription requirement', async () => {
  rpc.mockImplementation(async (name: string) => ({
    data: name === 'my_billing' ? {
      ...summary, subscription: null,
      access: { arrangement: 'free', plan_name: 'Nuthrick Gratis', status: 'active',
        patient_usage: {active: 9, limit: 10}, values: {'ai.monthly_credits': 0} },
    } : [], error: null,
  }));
  show(<MyPlanPage />);
  expect(await screen.findByText('Nuthrick Gratis')).toBeInTheDocument();
  expect(screen.getByText('Gratis sin vencimiento')).toBeInTheDocument();
  expect(screen.getByText(/9 de 10 pacientes activos/)).toBeInTheDocument();
  expect(screen.queryByText(/Elegir un plan|termina el/)).not.toBeInTheDocument();
});

it('offers only the expansion package after the included patient capacity is reached', async () => {
  const expansion = {
    ...plan,
    id: '655e4d1b-c6f8-4f24-b0d5-3c4d96ee6236',
    code: 'v2_expansion',
    name: 'Paquete de expansión',
    monthly_price: 39,
    annual_price: null,
    values: { ...plan.values, 'ai.monthly_credits': 0, 'patients.limit': 'unlimited' },
  };
  rpc.mockImplementation(async (name: string) => ({
    data: name === 'my_billing' ? {
      ...summary,
      mode: 'live',
      enabled: true,
      test_eligible: false,
      checkout_eligible: true,
      subscription: null,
      access: {
        arrangement: 'free', plan_name: 'Nuthrick Gratis', status: 'active',
        patient_usage: { active: 10, limit: 10 }, values: { 'ai.monthly_credits': 0 },
      },
      credits: { included: 0, additional: 0, available: 0 },
    } : name === 'plan_catalog' ? [expansion] : null,
    error: null,
  }));
  show(<MyPlanPage />);
  const select = await screen.findByRole('button', { name: 'Activar expansión' });
  expect(screen.getByText(/Stripe realizará el cobro real cuando confirmes/)).toBeInTheDocument();
  fireEvent.click(select);
  expect(await screen.findByText(/Cobro real · Expansión se renueva automáticamente cada mes/)).toBeInTheDocument();
  expect(screen.queryByText(/Entorno de prueba, sin cargos reales/)).not.toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Continuar al pago' })).toBeEnabled();
  expect(invoke).not.toHaveBeenCalled();
});

it('welcomes a free account without a trial date and keeps both setup paths', async () => {
  const { RegistrationTrialWelcomeView } = await import('./RegistrationTrialWelcome');
  show(<RegistrationTrialWelcomeView />);
  expect(screen.getByRole('heading', { name: /Bienvenido a Nuthrick/ })).toBeInTheDocument();
  expect(screen.queryByText(/30 días|Activa hasta/)).not.toBeInTheDocument();
  expect(screen.getByRole('link', {name: 'Configurar mi consulta'})).toHaveAttribute('href', '/app/consultation-templates/initial');
  expect(screen.getByRole('link', {name: 'Configurar mi perfil profesional'})).toHaveAttribute('href', '/app/profile');
});
