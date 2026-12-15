import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { trackRegistration } from '@/src/services/siteAnalytics';
import { useAuth } from '@/src/features/auth/AuthProvider';
import { TrackedRegistrationLink } from '@/src/components/marketing/TrackedRegistrationLink';
import { demonstrationPath } from '@/src/features/demonstration/cases';
import { useAccess } from './AccessProvider';
import { isSimulation } from '../simulator/state';
import { supabase } from "@/src/lib/supabase";
import { valueLabel, type Plan } from "./api";
import "./admin.css";
import "../billing/billing.css";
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

// This endpoint only returns active public plans; no account or internal plan data.
export function CommercialPlansPage() {
  const auth = useAuth();
  const { data: access, loading: accessLoading } = useAccess();
  const trialActive = access?.access.arrangement === 'registration_trial';
  const canChoose = isSimulation() || Boolean(auth.user && !accessLoading && !trialActive);
  const [params, setParams] = useSearchParams();
  const [selection, setSelection] = useState<string | null>(params.get("plan"));
  const [plans, setPlans] = useState<Plan[]>([]);
  const hasAnnualPlans = plans.some(plan => plan.annual_price != null);
  const [preferredInterval, setInterval] = useState<"monthly" | "annual">(params.get("interval") === "annual" ? "annual" : "monthly");
  const interval = hasAnnualPlans ? preferredInterval : "monthly";
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  function intervalForPlan(plan: Plan, requested: "monthly" | "annual") {
    if (requested === "annual" && plan.annual_price == null && plan.monthly_price != null) return "monthly";
    return requested;
  }
  function selectPlan(id:string, chosenInterval: "monthly" | "annual" = interval) {
    trackRegistration({ kind: 'plan_click', planId: id, interval: chosenInterval, surface: 'plans' });
    rememberPlan(id,chosenInterval);
    setSelection(id);
    setParams(current=>{const next=new URLSearchParams(current);next.set('plan',id);next.set('interval',chosenInterval);return next;},{replace:true});
  }
  const selectedPlan = plans.find(p => p.id === selection);
  const dialogInterval = selectedPlan ? intervalForPlan(selectedPlan, interval) : interval;
  function closeRegistration() {
    setSelection(null);clearPlanReturn();
    setParams(current=>{const next=new URLSearchParams(current);next.delete('plan');return next;},{replace:true});
  }
  useEffect(() => {
    trackRegistration({ kind: 'plans_view' });
    let active = true;
    void supabase.rpc("plan_catalog").then(({ data, error }) => {
      if (!active) return;
      setLoading(false);
      if (error) setError("No pudimos cargar los planes. Intenta nuevamente.");
      else setPlans(data ?? []);
    });
    return () => {
      active = false;
    };
  }, []);
  return (
    <main className="admin-shell commercial-plans">
      <div className="commercial-plans-inner">
        <div className="commercial-plans-topbar">
          <Link className="admin-link" to="/app">
            ← Volver a mi espacio
          </Link>
          <span className="commercial-plans-wordmark">NUTHRICK <i /> PLANES</span>
        </div>
        <header className="commercial-plans-hero">
          <div className="commercial-plans-intro">
            <p className="admin-eyebrow">PLANES PARA NUTRIÓLOGOS</p>
            <h1>Elige el mejor plan para ti<span>.</span></h1>
            <p className="admin-description">
              Compara lo que incluye cada plan y comienza a tu ritmo.
            </p>
          </div>
          {hasAnnualPlans && <div className="commercial-plans-billing">
            <p className="commercial-plans-billing-label">Elige tu modalidad</p>
            <div className="admin-tabs commercial-plan-switch" role="group" aria-label="Modalidad de precios">
              <button
                className={`admin-button ${interval === "monthly" ? "" : "secondary"}`}
                aria-pressed={interval === "monthly"}
                onClick={() => setInterval("monthly")}
              >
                Mensual
              </button>
              <button
                className={`admin-button ${interval === "annual" ? "" : "secondary"}`}
                aria-pressed={interval === "annual"}
                onClick={() => setInterval("annual")}
              >
                Anual
              </button>
            </div>
          </div>}
        </header>
        {!auth.loading && !auth.user && !isSimulation() && <div className="commercial-plans-message">
          <TrackedRegistrationLink className="admin-button" href={demonstrationPath} event={{ kind: 'start_free', surface: 'plans' }}>Comenzar gratis</TrackedRegistrationLink>
          <Link className="admin-link ml-4" to="/login">Iniciar sesión</Link>
        </div>}
        {trialActive && <p className="commercial-plans-message">Puedes elegir un plan cuando termine tu prueba. <Link className="admin-link" to="/app/my-plan">Ver mi prueba</Link></p>}
        {canChoose && selection && selectedPlan && <PlanRegistrationDialog key={`${selection}:${dialogInterval}`} plan={selectedPlan} interval={dialogInterval} close={closeRegistration} />}
        {error && <p role="alert" className="commercial-plans-message">{error}</p>}
        {loading && <p role="status" className="commercial-plans-message">Cargando planes…</p>}
        {!loading && !error && !plans.length && (
          <p className="commercial-plans-message">No hay planes disponibles por el momento.</p>
        )}
        <div className="commercial-plan-grid" aria-busy={loading}>
          {plans.map((p) => {
            const planInterval = intervalForPlan(p, interval);
            const planPrice = planInterval === "monthly" ? p.monthly_price : p.annual_price;
            const onlyInterval = p.monthly_price == null ? "anual" : p.annual_price == null ? "mensual" : null;
            return (
            <section key={p.name} className="admin-card commercial-plan-card">
              <div className="commercial-plan-heading">
                <h2 className="admin-plan-name">{p.name}</h2>
                <p className="admin-note commercial-plan-description">{p.description}</p>
              </div>
              <p className="commercial-plan-price">
                {formatPrice(planPrice, p.currency)}
                <span>{p.currency} / {planInterval === "monthly" ? "mes" : "año"}{onlyInterval ? ` · Solo ${onlyInterval}` : ""}</span>
              </p>
              <ul className="commercial-plan-features">
                <li>
                  {p.values["patients.limit"] === "unlimited"
                    ? "Pacientes activos ilimitados"
                    : `${valueLabel(p.values["patients.limit"])} pacientes activos`}
                </li>
                {[
                  ["consultations", "Consultas"],
                  ["consultation_design", "Diseños de entrevista"],
                  ["diet_workshop", "Taller manual"],
                  ["public_profile", "Perfil público"],
                  ["patient_superlink", "Superlink con chat"],
                ]
                  .filter(([key]) => p.values[key] === true)
                  .map(([key, label]) => (
                    <li key={key}>{label}</li>
                  ))}
                <li className="commercial-plan-feature-wide">
                  {["ai.recall_24h", "ai.pes", "ai.diet_draft", "ai.consultation_support", "ai.patient_instructions"].some(key => p.values[key] === true)
                    ? <>IA: {[["ai.recall_24h", "R24h"], ["ai.pes", "PES"], ["ai.diet_draft", "Taller"], ["ai.consultation_support", "Objetivos de consulta"], ["ai.patient_instructions", "Indicaciones del paciente"]].filter(([key]) => p.values[key] === true).map(([, label]) => label).join(", ")} · {valueLabel(p.values["ai.monthly_credits"])} créditos incluidos por mes {p.credits_provisional && "(provisionales)"}</>
                    : "Funciones básicas · Sin IA"}
                </li>
                {p.values["diet_library"] === true && (
                  <li className="commercial-plan-feature-wide">
                    {p.values["diet_library.full"]
                      ? "Biblioteca compartida completa"
                      : "Biblioteca personal y selección inicial compartida"}
                  </li>
                )}
                {[
                  ["exports", "Planes en PDF y TXT"],
                  ["exports.advanced", "Exportaciones avanzadas"],
                ]
                  .filter(([key]) => p.values[key] === true)
                  .map(([key, label]) => (
                    <li key={key}>{label}</li>
                  ))}
              </ul>
              {canChoose && <button className="admin-button commercial-plan-action" disabled={!p.id || planPrice === null} onClick={()=>selectPlan(p.id!, planInterval)}>Elegir {p.name}</button>}
            </section>
            );
          })}
        </div>
        <p className="admin-note commercial-plans-footnote">
          Los créditos incluidos se renuevan mensualmente también en anual y no se
          acumulan; las recargas y cortesías se conservan. Las funciones de IA
          requieren un plan que las incluya, consentimiento y saldo disponible.
        </p>
      </div>
    </main>
  );
}
