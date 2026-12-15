import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, expect, it, vi } from "vitest";
import { CommercialPlansPage } from "./CommercialPlansPage";
const { rpc, access, auth } = vi.hoisted(() => ({
  rpc: vi.fn(),
  access: { active: 0 },
  auth: { user: null as { id: string } | null, loading: false },
}));
vi.mock("@/src/features/auth/AuthProvider", () => ({useAuth: () => auth}));
vi.mock("@/src/lib/supabase", () => ({ supabase: { rpc } }));
vi.mock("./AccessProvider", () => ({ useAccess: () => ({
  data: access.active ? { access: { patient_usage: { active: access.active } } } : null,
  loading: false,
}) }));
const expansion = {
  id: "expansion-id",
  code: "v2_expansion",
  name: "Paquete de expansión",
  description: "Amplía tu capacidad",
  currency: "MXN",
  monthly_price: 39,
  annual_price: null,
  values: { "patients.limit": "unlimited", "ai.monthly_credits": 0 },
};
beforeEach(() => {
  access.active = 0;
  auth.user = null;
  rpc.mockResolvedValue({ data: [expansion], error: null });
});
function show() {
  render(
    <MemoryRouter>
      <CommercialPlansPage />
    </MemoryRouter>,
  );
}
it('explains permanent free access and links directly to signup', async () => {
  show();
  expect(await screen.findByRole('heading', { name: 'Todas tus herramientas, sin mensualidad.' })).toBeInTheDocument();
  expect(screen.getByText('Nuthrick Gratis')).toBeInTheDocument();
  expect(screen.getByText('Hasta 10 pacientes activos')).toBeInTheDocument();
  expect(screen.getAllByRole('link', { name: 'Crear cuenta gratis' }).every(link => link.getAttribute('href') === '/register')).toBe(true);
  expect(screen.getByText('Paquete de expansión')).toBeInTheDocument();
  expect(screen.queryByText(/30 días|prueba gratis|AI Plus|AI Esencial|AI Profesional/)).not.toBeInTheDocument();
});
it('only allows capacity expansion once ten patients are active', async () => {
  auth.user = { id: 'professional-1' };
  access.active = 9;
  show();
  expect(await screen.findByText("Paquete de expansión")).toBeInTheDocument();
  expect(rpc).toHaveBeenCalledWith("plan_catalog");
  const expand = screen.getByRole('button', { name: /Disponible al llegar a 10 pacientes/ });
  expect(expand).toBeDisabled();
  expect(screen.getByText(/inteligencia artificial se paga con créditos que recargas por separado/)).toBeInTheDocument();
});
it('enables the expansion package at the ten-patient threshold', async () => {
  auth.user = { id: 'professional-1' };
  access.active = 10;
  show();
  expect(await screen.findByRole('button', { name: 'Activar expansión' })).toBeEnabled();
});
