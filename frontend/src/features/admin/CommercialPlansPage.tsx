import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { trackRegistration } from '@/src/services/siteAnalytics';
import { useAuth } from '@/src/features/auth/AuthProvider';
import { TrackedRegistrationLink } from '@/src/components/marketing/TrackedRegistrationLink';
import { useAccess } from './AccessProvider';
import { isSimulation } from '../simulator/state';
import { supabase } from "@/src/lib/supabase";
import { type Plan } from "./api";
import { PlanRegistrationDialog } from '../billing/PlanRegistrationDialog';
import { clearPlanReturn, rememberPlan } from '../billing/returnToPlan';
import './CommercialPlansPage.css';

function formatPrice(amount: number | null, currency: string) {
  if (amount === null) return "Por definir";
  return new Intl.NumberFormat("es-MX", {
    style: "currency",
    currency,
    maximumFractionDigits: Number.isInteger(amount) ? 0 : 2,
  }).format(amount);
}

// The route remains /planes for compatibility, but the public offer is an
// optional capacity add-on. AI credits are purchased separately.
export function CommercialPlansPage() {
  const auth = useAuth();
  const { data: access, loading: accessLoading } = useAccess();
  const activePatients = Number(access?.access.patient_usage?.active ?? 0);
  const canChoose = isSimulation() || Boolean(auth.user && !accessLoading);
  const [params, setParams] = useSearchParams();
  const [selection, setSelection] = useState<string | null>(params.get("plan"));
  const [plans, setPlans] = useState<Plan[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const expansion = plans.find(plan => plan.code === 'v2_expansion');
  const selectedPlan = activePatients >= 10
    ? plans.find(plan => plan.id === selection && plan.code === 'v2_expansion')
    : null;

  function selectExpansion(plan: Plan) {
    if (!plan.id) return;
    trackRegistration({ kind: 'plan_click', planId: plan.id, interval: 'monthly', surface: 'plans' });
    rememberPlan(plan.id, 'monthly');
    setSelection(plan.id);
    setParams(current => {
      const next = new URLSearchParams(current);
      next.set('plan', plan.id!);
      next.set('interval', 'monthly');
      return next;
    }, { replace: true });
  }

  function closeRegistration() {
    setSelection(null);
    clearPlanReturn();
    setParams(current => {
      const next = new URLSearchParams(current);
      next.delete('plan');
      next.delete('interval');
      return next;
    }, { replace: true });
  }

  useEffect(() => {
    trackRegistration({ kind: 'plans_view' });
    let active = true;
    void supabase.rpc("plan_catalog").then(({ data, error }) => {
      if (!active) return;
      setLoading(false);
      if (error) setError("No pudimos cargar la información de acceso. Intenta nuevamente.");
      else setPlans((data ?? []).filter((plan: Plan) => plan.code === 'v2_expansion'));
    });
    return () => { active = false; };
  }, []);

  return (
    <main className="admin-shell commercial-plans">
      <div className="commercial-plans-inner">
        <div className="commercial-plans-topbar">
          <Link className="admin-link" to={auth.user ? "/app" : "/"}>
            ← {auth.user ? "Volver a mi espacio" : "Volver a Nuthrick"}
          </Link>
          <span className="commercial-plans-wordmark">NUTHRICK <i /> ACCESO</span>
        </div>

        <header className="commercial-plans-hero">
          <div className="commercial-plans-intro">
            <p className="admin-eyebrow">ACCESO Y COSTOS</p>
            <h1>Todas tus herramientas, sin mensualidad<span>.</span></h1>
            <p className="admin-description">
              Usa Nuthrick gratis con hasta 10 pacientes activos. Todas las funciones de consulta están disponibles; la inteligencia artificial se paga con créditos que recargas por separado.
            </p>
          </div>
        </header>

        {!auth.loading && !auth.user && !isSimulation() && <div className="commercial-plans-message">
          <Link className="admin-link ml-4" to="/login">Iniciar sesión</Link>
        </div>}

        {access?.access.patient_usage && <p className="commercial-plans-message">
          Pacientes activos: {activePatients} de 10 incluidos.
        </p>}
        {selectedPlan && canChoose && <PlanRegistrationDialog key={selectedPlan.id} plan={selectedPlan} interval="monthly" close={closeRegistration} />}
        {error && <p role="alert" className="commercial-plans-message">{error}</p>}
        {loading && <p role="status" className="commercial-plans-message">Cargando información…</p>}

        {!loading && !error && <div className="commercial-plan-grid">
          <section className="admin-card commercial-plan-card">
            <div className="commercial-plan-heading">
              <h2 className="admin-plan-name">Nuthrick Gratis</h2>
              <p className="admin-note commercial-plan-description">Todas las herramientas para organizar tus consultas y acompañar a tus pacientes.</p>
            </div>
            <p className="commercial-plan-price">$0 <span>sin mensualidad</span></p>
            <ul className="commercial-plan-features">
              <li>Hasta 10 pacientes activos</li>
              <li>Todas las funciones de consulta</li>
              <li>Expedientes, seguimiento y documentos</li>
              <li>Créditos de IA disponibles mediante recargas</li>
            </ul>
            {!auth.user && !isSimulation() && <TrackedRegistrationLink className="admin-button commercial-plan-action" href="/register" event={{ kind: 'landing_email_click', surface: 'plans' }}>Crear cuenta gratis</TrackedRegistrationLink>}
          </section>

          <section className="admin-card commercial-plan-card">
            <div className="commercial-plan-heading">
              <h2 className="admin-plan-name">Paquete de expansión</h2>
              <p className="admin-note commercial-plan-description">Amplía tu capacidad cuando necesites atender a más de 10 pacientes activos.</p>
            </div>
            {expansion ? <p className="commercial-plan-price">
              {formatPrice(expansion.monthly_price, expansion.currency)}
              <span>{expansion.currency} / mes</span>
            </p> : <p className="commercial-plan-price">No disponible</p>}
            <ul className="commercial-plan-features">
              <li>Más de 10 pacientes activos</li>
              <li>Conserva todas las funciones de tu espacio</li>
              <li>Los créditos de IA se recargan por separado</li>
            </ul>
            {canChoose && expansion && <button
              className="admin-button commercial-plan-action"
              disabled={!expansion.id || expansion.monthly_price === null || activePatients < 10}
              onClick={() => selectExpansion(expansion)}
            >
              {activePatients < 10 ? 'Disponible al llegar a 10 pacientes' : 'Activar expansión'}
            </button>}
            {!canChoose && <p className="admin-note">El paquete estará disponible cuando tu espacio tenga 10 pacientes activos.</p>}
            {canChoose && activePatients < 10 && <p className="admin-note">Al llegar a 10 pacientes activos podrás activar la expansión para registrar más.</p>}
          </section>
        </div>}

        {auth.user && <p className="admin-note commercial-plans-footnote">
          <Link className="admin-link" to="/app/credits">Ver paquetes de créditos de IA →</Link> Los cobros se confirman por Stripe; el saldo se acredita únicamente después de validar el pago.
        </p>}
      </div>
    </main>
  );
}
