import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, expect, it, vi } from "vitest";
import { PreLiveReadinessPage } from "./PreLiveReadinessPage";

const { rpc, invoke } = vi.hoisted(() => ({ rpc: vi.fn(), invoke: vi.fn() }));
vi.mock("@/src/lib/supabase", () => ({ supabase: { rpc, functions: { invoke } } }));

beforeEach(() => {
  rpc.mockResolvedValue({
    data: {
      generated_at: "2026-09-24T12:00:00Z",
      mode: "test",
      live_enabled: false,
      openai_enabled: false,
      summary: { ready: 1, pending: 1, blocked: 0 },
      checks: [
        { key: "stripe_mode", label: "Stripe permanece en TEST", status: "ready", detail: "Solo Test" },
        { key: "legal", label: "Términos, privacidad y reembolsos", status: "pending", detail: "Pendiente de aprobación" },
      ],
    },
    error: null,
  });
});

it("shows test mode, readiness counts and actionable pending checks", async () => {
  render(<MemoryRouter><PreLiveReadinessPage /></MemoryRouter>);
  expect(await screen.findByText(/Stripe TEST · Checkout Live cerrado/)).toBeInTheDocument();
  expect(screen.getByText("listos")).toBeInTheDocument();
  expect(screen.getByText("Términos, privacidad y reembolsos")).toBeInTheDocument();
  expect(screen.getByText("Pendiente")).toBeInTheDocument();
});

it.each([false, true])("distinguishes configured Live integration from checkout permission (%s)", async (checkoutEnabled) => {
  rpc.mockResolvedValueOnce({ data: {
    mode: "test", live_enabled: false, openai_enabled: false, live_payments: 0,
    summary: { ready: 15, pending: 0, blocked: 0 }, checks: [],
    live: { preparation_enabled: true, credentials_present: true, checkout_enabled: checkoutEnabled, checks: [] },
  }, error: null });
  render(<MemoryRouter><PreLiveReadinessPage /></MemoryRouter>);
  const banner = await screen.findByRole("status");
  expect(banner).toHaveTextContent("Integración Stripe Live configurada");
  expect(banner).toHaveTextContent(checkoutEnabled ? "Checkout Live limitado a cuentas autorizadas" : "Checkout Live cerrado");
  expect(banner).toHaveTextContent("OpenAI deshabilitado");
});

it("uses actual Live payment counts and shows Live blockers separately from general readiness", async () => {
  rpc.mockResolvedValueOnce({ data: {
    mode: "test", live_enabled: false, openai_enabled: false, live_payments: 3,
    summary: { ready: 14, pending: 1, blocked: 0 }, checks: [],
    live: { checks: [{ key: "live_legal", label: "Aprobación legal humana", status: "blocked", detail: "Requiere revisión humana" }] },
  }, error: null });
  render(<MemoryRouter><PreLiveReadinessPage /></MemoryRouter>);
  expect(await screen.findByText(/Pagos Live confirmados: 3/)).toBeInTheDocument();
  expect(screen.getByRole("region", { name: "Controles específicos Live" })).toHaveTextContent("Bloqueado");
  expect(screen.getByLabelText("Resumen de readiness")).toHaveTextContent("14 listos");
});

it("refreshes Live proof through the existing admin inspection without starting checkout", async () => {
  invoke.mockResolvedValue({ data: { prices_verified: true }, error: null });
  render(<MemoryRouter><PreLiveReadinessPage /></MemoryRouter>);
  fireEvent.click(await screen.findByRole('button', { name: 'Verificar Stripe Live' }));
  await waitFor(() => expect(invoke).toHaveBeenCalledWith('billing', expect.objectContaining({ body: expect.objectContaining({ action: 'inspect_live', operation_key: expect.any(String) }) })));
});

it("syncs Live plan prices through the admin action without opening checkout", async () => {
  rpc.mockResolvedValueOnce({ data: {
    mode: "test", live_enabled: false, openai_enabled: false, live_payments: 0,
    summary: { ready: 13, pending: 0, blocked: 2 }, checks: [],
    live: { preparation_enabled: true, credentials_present: true, checkout_enabled: false, checks: [] },
  }, error: null });
  invoke.mockResolvedValue({ data: { synced: true }, error: null });
  render(<MemoryRouter><PreLiveReadinessPage /></MemoryRouter>);
  fireEvent.click(await screen.findByRole('button', { name: 'Sincronizar precios de planes Live' }));
  await waitFor(() => expect(invoke).toHaveBeenCalledWith('billing', expect.objectContaining({
    body: expect.objectContaining({ action: 'sync_prices', environment: 'live', operation_key: expect.any(String) }),
  })));
  expect(await screen.findByText(/Precios de planes sincronizados/)).toBeInTheDocument();
});
