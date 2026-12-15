import { fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, expect, it, vi } from "vitest";
import { CommercialPlansPage } from "./CommercialPlansPage";
const { rpc } = vi.hoisted(() => ({ rpc: vi.fn() }));
vi.mock("@/src/features/auth/AuthProvider", () => ({useAuth: () => ({user: null, loading: false})}));
vi.mock("@/src/lib/supabase", () => ({ supabase: { rpc } }));
const plan = {
  name: "Plan configurable",
  description: "Descripción editable",
  currency: "MXN",
  monthly_price: 349,
  annual_price: 3490,
  credits_provisional: true,
  values: {
    "patients.limit": 30,
    "ai.monthly_credits": 10,
    consultations: true,
    "ai.pes": true,
    exports: true,
  },
};
beforeEach(() => rpc.mockResolvedValue({ data: [plan], error: null }));
function show() {
  render(
    <MemoryRouter>
      <CommercialPlansPage />
    </MemoryRouter>,
  );
}
it('offers direct signup from the public prices page', async () => {
  rpc.mockResolvedValue({ data: [{...plan,welcome_trial_days:30}],error:null });
  show();
  expect(await screen.findByRole('link',{name:'Comenzar gratis'})).toHaveAttribute('href','/demostracion');
  expect(screen.queryByRole('button',{name:/Elegir Plan configurable/})).not.toBeInTheDocument();
});
it("reads the public projection and toggles independently configured prices", async () => {
  show();
  expect(await screen.findByText("Plan configurable")).toBeInTheDocument();
  expect(rpc).toHaveBeenCalledWith("plan_catalog");
  expect(screen.getByText("$349")).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Anual" }));
  expect(screen.getByText("$3,490")).toBeInTheDocument();
  expect(screen.getByText(/10 créditos incluidos por mes/)).toBeInTheDocument();
});
it("keeps a monthly-only plan selectable and priced monthly beside legacy annual plans", async () => {
  const monthlyOnly = {
    ...plan,
    id: "v2-plus",
    name: "AI Plus",
    monthly_price: 149,
    annual_price: null,
  };
  rpc.mockResolvedValue({ data: [plan, monthlyOnly], error: null });
  show();
  const heading = await screen.findByRole("heading", { name: "AI Plus" });
  fireEvent.click(screen.getByRole("button", { name: "Anual" }));
  const card = heading.closest("section");
  expect(card).not.toBeNull();
  expect(within(card!).getByText("$149")).toBeInTheDocument();
  expect(within(card!).getByText(/MXN \/ mes · Solo mensual/)).toBeInTheDocument();
  expect(screen.getByText("$3,490")).toBeInTheDocument();
});
it.each([["ai.consultation_support", "Objetivos de consulta"], ["ai.patient_instructions", "Indicaciones del paciente"]])("advertises %s only when granted", async (feature, label) => {
  rpc.mockResolvedValue({
    data: [{
      ...plan,
      values: { ...plan.values, [feature]: true },
    }],
    error: null,
  });
  show();
  expect(await screen.findByText(new RegExp(label))).toBeInTheDocument();
});
it("describes the returned capabilities without assuming a commercial plan name", async () => {
  show();
  await screen.findByText("Plan configurable");
  expect(screen.getByText("Consultas")).toBeInTheDocument();
  expect(screen.getByText("Planes en PDF y TXT")).toBeInTheDocument();
  expect(screen.queryByText("Superlink con chat")).not.toBeInTheDocument();
  expect(
    screen.queryByText("LaTeX para el profesional"),
  ).not.toBeInTheDocument();
});
it("does not present an unconfigured price as free", async () => {
  rpc.mockResolvedValue({
    data: [{ ...plan, monthly_price: null }],
    error: null,
  });
  show();
  expect(await screen.findByText("Por definir")).toBeInTheDocument();
  expect(screen.queryByText("$0")).not.toBeInTheDocument();
});
it('clearly distinguishes a basic plan without promising AI', async () => {
  rpc.mockResolvedValue({data:[{...plan, values:{'patients.limit':30,'ai.monthly_credits':0,consultations:true}}],error:null});
  show();
  expect(await screen.findByText('Funciones básicas · Sin IA')).toBeInTheDocument();
  expect(screen.queryByText(/IA sin R24h/)).not.toBeInTheDocument();
  expect(screen.queryByText(/IA aún no está habilitada/)).not.toBeInTheDocument();
});
