import { CheckoutChoice } from "./CheckoutChoice";
import "./account.css";
import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { BadgeCheck, CalendarClock, Coins, CreditCard, Repeat2, Sparkles, WalletCards } from "lucide-react";
import { supabase } from "@/src/lib/supabase";
import { isSimulation } from '../simulator/state';
import { useAccess } from "@/src/features/admin/AccessProvider";
import type { Plan } from "../admin/api";
import {
  benefitLabel,
  billingAction,
  dateLabel,
  durationLabel,
  getMyBilling,
  goHosted,
  hostedUrl,
  type Interval,
  intervalLabel,
  money,
  paymentLabel,
  type MyBilling,
  stateLabel,
} from "./api";
import "../admin/admin.css";
import "./billing.css";
import "./billingWorkspace.css";
import { RetentionOffer, RetentionStatus, type RetentionOfferData } from "./RetentionOffer";
export function MyPlanPage() {
  const [data, setData] = useState<MyBilling | null>(null);
  const [plans, setPlans] = useState<Plan[]>([]);
  const [retention, setRetention] = useState<RetentionOfferData | null>(null);
  const [error, setError] = useState("");
  const [cancelError, setCancelError] = useState("");
  const [cancelSubmittedFor, setCancelSubmittedFor] = useState<string>();
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState<"change" | "cancel" | null>(null);
  const [target, setTarget] = useState("");
  const [interval, setInterval] = useState<Interval>("monthly");
  const [params] = useSearchParams();
  const operation = useRef(crypto.randomUUID());
  const cancellationDialog = useRef<HTMLDialogElement>(null);
  const retentionSelection = useRef("");
  const { refresh } = useAccess();
  const load = useCallback(() =>
    getMyBilling().then((current) => {
      setData(current);
      setError("");
    }).catch((error) => setError(error.message)), []);
  useEffect(() => {
    void load();
    void supabase.rpc("plan_catalog").then(({ data }) => setPlans(data ?? []));
    void supabase.rpc("my_retention_offer").then(({ data, error }) => {
      if (!error && data && !Array.isArray(data)) setRetention(data);
    });
  }, [load]);
  useEffect(() => {
    if (params.get("checkout") !== "success") return;
    let n = 0;
    const timer = window.setInterval(() => {
      n++;
      void load();
      void refresh();
      if (n >= 12) window.clearInterval(timer);
    }, 5000);
    return () => window.clearInterval(timer);
  }, [params, load, refresh]);
  useEffect(() => {
    const dialog = cancellationDialog.current;
    if (confirm !== "cancel" || !dialog) return;
    dialog.showModal();
    return () => dialog.close();
  }, [confirm]);
  const action = async (kind: "portal" | "change" | "cancel" | "resume" | "retention", patientIds?: string[]) => {
    setBusy(true);
    setError("");
    setCancelError("");
    try {
      const result = await billingAction<{ url?: string; timing?: string }>(
        kind,
        {
          operation_key: operation.current,
          ...(kind === "change" ? { plan_id: target, interval } : {}),
          ...(kind === "retention" ? { patient_ids: patientIds } : {}),
        },
      );
      operation.current = crypto.randomUUID();
      if (kind === "portal") {
        goHosted(result.url, "portal");
        return;
      }
      if (kind === "cancel" && modern && s) {
        setCancelSubmittedFor(s.id);
        await load();
        return;
      }
      if (kind === "resume") setCancelSubmittedFor(undefined);
      setConfirm(null);
      setNotice(
        isSimulation() ? 'Cambio de prueba aplicado. Tu acceso del simulador está actualizado.' : kind === "change"
          ? (result.timing === "immediate"
            ? "Cambio solicitado. El acceso se actualizará cuando el pago quede confirmado."
            : "Cambio programado para el final del período pagado.")
          : "Solicitud enviada. Actualiza el estado en unos segundos.",
      );
      await load();
      const offer = await supabase.rpc("my_retention_offer");
      if (!offer.error && offer.data && !Array.isArray(offer.data)) setRetention(offer.data);
      await refresh();
    } catch (e) {
      if (confirm === "cancel" && (kind === "cancel" || kind === "retention")) {
        setCancelError((e as Error).message);
      } else {
        setError((e as Error).message);
      }
    } finally {
      setBusy(false);
    }
  };
  const offers = plans.filter(p => p.code?.startsWith('v2_'));
  const free = data?.access.arrangement === 'free';
  const modern = Boolean(data && offers.length > 0 &&
    (free || offers.some(p => p.id === data.subscription?.plan_id)));
  const activePatients = Number(data?.access.patient_usage?.active ?? 0);
  const expansionOffer = offers.find(p => p.code === 'v2_expansion');
  const modernCheckoutAvailable = data?.mode === 'live'
    ? data.checkout_eligible === true
    : Boolean(data?.enabled && data.test_eligible);
  const s = free || modern && data?.subscription?.state === 'cancelled' ? null : data?.subscription;
  const expansionCancellationConfirmed = modern && s?.cancel_at_period_end === true;
  const waitingForCancellation = modern && Boolean(s && cancelSubmittedFor === s.id) && !expansionCancellationConfirmed;
  useEffect(() => {
    if (confirm !== "cancel" || !waitingForCancellation) return;
    let attempts = 0;
    const timer = window.setInterval(() => {
      void load();
      if (++attempts === 8) window.clearInterval(timer);
    }, 2000);
    return () => window.clearInterval(timer);
  }, [confirm, waitingForCancellation, load]);
  const [checkout, setCheckout] = useState<Plan | null>(null);
  const checkoutPayment = data?.payments.find(p => p.provider_invoice_id === s?.latest_invoice_id && p.status === 'paid');
  const selected = plans.find((p) => p.id === target);
  const cheaperPlans = (modern ? [] : plans).flatMap((p) => {
    if (!s || !p.id || p.active === false || p.internal_only || p.id === s.plan_id || p.currency !== s.currency) return [];
    const price = s.interval === "annual" ? p.annual_price : p.monthly_price;
    return price != null && price > 0 && price * 100 < s.amount
      ? [{ id: p.id, name: p.name, price }]
      : [];
  });
  return (
    <div className={modern ? "account-view billing-workspace" : "plan-workspace billing-workspace"}>
      <header className="admin-heading billing-workspace-hero">
        <div>
          <p className="admin-eyebrow">CUENTA</p>
          <h1>Acceso y pagos</h1>
          <p className="admin-description">
          {free ? 'Todas las herramientas incluidas. Expansión de capacidad y créditos de IA por separado.' : 'Consulta tu acceso, créditos y comprobantes de pago.'}
          </p>
        </div>
        <button
          className="admin-button secondary"
          disabled={busy}
          onClick={() => void load()}
        >
          Actualizar estado
        </button>
      </header>
      {params.get("checkout") === "success" && (
        <p role="status" className="billing-benefits">
          {isSimulation() ? 'Acceso actualizado en el simulador; no se realizó ningún cobro.' : checkoutPayment
            ? (checkoutPayment.refunded_amount ? 'El reembolso de tu pago está registrado en el historial.' : 'Tu pago está confirmado. El estado de tu acceso está actualizado.')
            : 'Estamos confirmando tu pago. El estado de tu acceso se actualizará en unos momentos.'}
        </p>
      )}
      {error && <p role="alert" className="admin-error">{error}</p>}
      {notice && <p role="status" className="billing-benefits">{notice}</p>}
      {!data && !error && <p className="mt-6">Cargando tu acceso…</p>}
      {data && (
        <>
          <section className={modern ? "account-panel" : "admin-card billing-section plan-summary-card"}>
          {modern ? <>
            <div className="account-line"><h2>{free ? 'Acceso gratuito' : s?.plan_name ?? data.access.plan_name}</h2>
              <span className="account-tag">{free ? 'Sin mensualidad' : s ? stateLabel(s.state) : data.access.status}</span></div>
            <p>{activePatients} {free ? 'de 10 pacientes activos' : 'pacientes activos · Sin límite'}</p>
            {s && <p>{money(s.amount,s.currency)} al mes · {s.cancel_at_period_end ? 'Termina' : 'Renueva'} el {dateLabel(s.paid_through ?? s.period_end)}</p>}
            <p>La inteligencia artificial funciona con créditos que se recargan por separado.</p>
            <Link className="admin-link" to="/app/credits">Ver saldo y recargar créditos →</Link>
          </> : <>

            <p className="billing-step">01 · {free ? 'Tu acceso' : modern ? 'Tu expansión' : 'Tu suscripción'}</p>
            <h2>
              {s?.plan_name ?? data.access.plan_name ?? "Acceso gratuito"}
            </h2>
            <dl className={`billing-stats plan-stats${s ? "" : " plan-stats--access"}`}>
              <div className="plan-stat plan-stat--status">
                <dt><BadgeCheck aria-hidden="true" />Estado</dt>
                <dd>{free ? "Activo" : s ? stateLabel(s.state) : data.access.status}</dd>
              </div>
              <div className="plan-stat plan-stat--interval">
                <dt><Repeat2 aria-hidden="true" />Modalidad</dt>
                <dd>
                  {s
                    ? data.access.retention ? "Cada 30 días" : s.interval === "monthly" ? "Mensual" : "Anual"
                    : free ? "Gratis sin vencimiento"
                    : data.access.arrangement === "founder"
                    ? "Acceso permanente"
                    : "Acceso administrado"}
                </dd>
              </div>
              {s && (
                <>
                  <div className="plan-stat plan-stat--price">
                    <dt><WalletCards aria-hidden="true" />Precio base contratado</dt>
                    <dd>
                      {money(s.amount, s.currency)}{" "}
                      <span className="plan-stat-unit">/ {data.access.retention ? "30 días" : intervalLabel(s.interval)}</span>
                    </dd>
                  </div>
                  <div className="plan-stat plan-stat--renewal">
                    <dt>
                      <CalendarClock aria-hidden="true" />
                      {s.state === 'trial' ? (s.cancel_at_period_end ? 'Acceso temporal hasta' : 'Estado temporal') : s.cancel_at_period_end
                        ? "Acceso pagado hasta"
                        : "Próxima renovación"}
                    </dt>
                    <dd>{dateLabel(s.paid_through ?? s.period_end)}</dd>
                  </div>
                </>
              )}
              <div className="plan-stat plan-stat--monthly">
                <dt><Sparkles aria-hidden="true" />Créditos de IA incluidos</dt>
                <dd>{String(data.access.values["ai.monthly_credits"] ?? 0)}</dd>
              </div>
              <div className="plan-stat plan-stat--available">
                <dt><Coins aria-hidden="true" />Créditos disponibles</dt>
                <dd>
                  {data.credits.available ?? (Number(data.credits.additional) < 0 ? 0 : Number(data.credits.included) +
                    Number(data.credits.additional))}
                </dd>
                <small>
                  {Number(data.credits.included)} incluidos ·{" "}
                  {Number(data.credits.additional)} adicionales
                  {!!data.credits.bonus && <> · {data.credits.bonus} de bonificación</>}
                  {!!data.credits.reserved && <> · {data.credits.reserved} en reserva</>}
                </small>
              </div>
            </dl>
          </>}
            {s?.state === "grace" && free && <p role="status" className="billing-test">
              El pago de Expansión está pendiente; conservas el acceso gratuito. La capacidad ampliada se actualizará al confirmarse el pago.
            </p>}
            {s?.state === "grace" && !free && (
              <p role="status" className="billing-test">
                El pago de Expansión está pendiente. Conservas el acceso gratuito; la capacidad ampliada se actualizará cuando se confirme el pago. Puedes seguir usando Nuthrick gratis hasta
                {" "}
                {dateLabel(s.grace_until)}. Actualiza tu método de pago para
                conservar el acceso.
              </p>
            )}
            {free && s?.state === "suspended" && <p role="status">El pago de Expansión está pendiente. Conservas el acceso gratuito y la capacidad ampliada se reactivará cuando se confirme el pago.</p>}
            {!free && s?.state === "suspended" && (
              <p role="status" className="billing-test">
                Puedes consultar tus expedientes. Resuelve el pago pendiente
                para volver a crear y editar información.
              </p>
            )}
            {free && !modern && <p className="billing-benefits">
              {data.access.patient_usage?.active ?? 0} de 10 pacientes activos. Puedes conservar expedientes archivados sin límite.
              Las herramientas manuales funcionan aunque no tengas créditos de IA.
            </p>}
            {!free && data.access.status === "cancelled" && (
              <p role="status" className="billing-test">
                Tu acceso de expansión terminó. Tus datos se conservaron. Puedes seguir usando Nuthrick gratis con hasta 10 pacientes activos.
              </p>
            )}
            {data.access.patient_usage?.over_limit && (
              <p role="status" className="billing-test">
                {free
                  ? <>Llegaste al límite de 10 pacientes activos. Conserva todos tus datos; archiva pacientes o activa la expansión para atender a más. <Link className="admin-link" to="/planes">Ver expansión</Link></>
                  : <>Tienes más pacientes activos que el límite de tu modalidad actual. Conservamos todos tus datos; revisa tu acceso para continuar creando registros. <Link className="admin-link" to="/planes">Ver acceso</Link></>}
              </p>
            )}
            {s?.manual_hold && (
              <p className="billing-test">
                Tu acceso tiene un ajuste administrativo. Contacta a
                administración para revisar la sincronización del plan.
              </p>
            )}
            {s?.pending_plan_id && (
              <p className="billing-benefits">
                Cambio pendiente: {s.pending_plan_name ?? plans.find((p) =>
                  p.id === s.pending_plan_id
                )?.name} ·{" "}
                {retention?.current ? "Cada 30 días" : s.pending_interval === "annual" ? "Anual" : "Mensual"}. Se
                confirma mediante Stripe.
              </p>
            )}
            {s?.cancel_at_period_end && !s.retention_ends_at && !retention?.current && (
              <p className="billing-benefits">
                Cancelación programada para{" "}
                {dateLabel(s.paid_through ?? s.period_end)}. Tus datos se conservarán.
                {expansionCancellationConfirmed && <button
                  type="button"
                  className="admin-link ml-3"
                  disabled={busy}
                  onClick={() => setConfirm("cancel")}
                >
                  Ver confirmación
                </button>}
              </p>
            )}
            {s?.campaign_snapshot && (
              <div className="billing-benefits">
                <strong>Promoción de origen: {s.campaign_snapshot.code}</strong>
                <ul>
                  {s.campaign_snapshot.benefits.map((b, i) => (
                    <li key={i}>{benefitLabel(b)} · {durationLabel(b)}</li>
                  ))}
                </ul>
                <p>
                  El beneficio termina según su duración; después se aplica el
                  precio base contratado.
                </p>
              </div>
            )}
            {modern && !confirm && !checkout && !s?.pending_plan_id && !s?.cancel_at_period_end &&
              (!s || (s.state === 'cancelled' && !s.manual_hold)) && modernCheckoutAvailable &&
              <div className="account-options">
                <div>
                  <h3>Paquete de expansión</h3>
                  <p>Nuthrick incluye todas las herramientas de consulta y hasta 10 pacientes activos sin mensualidad. La IA se paga con créditos aparte.</p>
                  {expansionOffer && activePatients >= 10 ? <div className="account-row">
                    <strong>Más de 10 pacientes activos</strong>
                    <span />
                    <b>{money(Math.round(Number(expansionOffer.monthly_price ?? 0) * 100), expansionOffer.currency)} / mes</b>
                    <button className="admin-link" disabled={busy || !expansionOffer.id} onClick={()=>setCheckout(expansionOffer)}>Activar expansión</button>
                  </div> : <p className="admin-note">La expansión estará disponible cuando llegues a 10 pacientes activos.</p>}
                  {!expansionOffer && <p className="admin-note">El paquete de expansión no está disponible en este momento.</p>}
                </div>
                <small>{data.mode === 'live'
                  ? 'Pago mensual en MXN · Stripe realizará el cobro real cuando confirmes.'
                  : 'Precio mensual en MXN · Entorno de prueba, sin cargos reales.'}</small>
              </div>}
            {checkout && modern && <CheckoutChoice plan={checkout} interval="monthly" close={()=>setCheckout(null)} />}
            <div id="plan-actions" className="plan-actions-card">
            {!modern && <>
            <p className="billing-step">02 · Gestiona tu acceso</p>
            <h3>Acciones disponibles</h3>
            <p className="admin-note">Consulta tus créditos, administra pagos o solicita un cambio cuando lo necesites.</p>
            </>}
            <div className={`billing-controls${!s || s.state === "cancelled" ? " has-plan-choice" : ""}`}>
              {!modern && <Link className="admin-button secondary" to="/app/credits">Ver créditos y recargar</Link>}
              {s && (
                <button
                  className="admin-button plan-payment-button"
                  disabled={busy}
                  onClick={() => void action("portal")}
                >
                  <CreditCard size={17} aria-hidden="true" />
                  Administrar pago y facturas
                </button>
              )}
              {s && !free && s.state !== "cancelled"
                ? (
                  <>
                    {s.cancel_at_period_end && !retention?.current
                      ? (
                        <button
                          className="admin-button secondary"
                          disabled={busy}
                          onClick={() => void action("resume")}
                        >
                          {modern ? 'Continuar Expansión' : 'Continuar mi suscripción'}
                        </button>
                      )
                      : (
                        <>
{!modern &&                           <button
                            className="admin-button secondary"
                            disabled={busy || s.state !== "active" ||
                              s.manual_hold}
                            onClick={() => {
                              setTarget(s.plan_id);
                              setInterval(s.interval);
                              setConfirm("change");
                              operation.current = crypto.randomUUID();
                            }}
                          >
                            Cambiar plan
                          </button>}
                          <button
                            className="admin-button secondary"
                            disabled={busy}
                            onClick={() => {
                              setCancelError("");
                              setConfirm("cancel");
                              operation.current = crypto.randomUUID();
                            }}
                          >
                            {waitingForCancellation ? "Ver solicitud de cancelación" : modern ? "Cancelar Expansión" : "Cancelar suscripción"}
                          </button>
                        </>
                      )}
                  </>
                )
                : !free && <Link className="admin-button choose-plan-cta" to="/planes">Ver acceso y opciones de pago <span aria-hidden="true">→</span></Link>}
            </div>
            {!modern && retention && <RetentionStatus offer={retention} />}
            {confirm === "cancel" && (
              <dialog
                ref={cancellationDialog}
                className="billing-cancellation-dialog"
                aria-labelledby="billing-cancellation-title"
                aria-describedby="billing-cancellation-description"
                onCancel={(event) => {
                  event.preventDefault();
                  if (!busy) setConfirm(null);
                }}
              >
                <div role="status">
                  <h3 id="billing-cancellation-title" className="font-semibold">
                    {expansionCancellationConfirmed ? "Cancelación confirmada"
                      : waitingForCancellation ? "Solicitud de cancelación enviada"
                      : modern ? "Cancelar Expansión al terminar tu periodo" : "Cancelar al terminar tu período"}
                  </h3>
                  <p id="billing-cancellation-description" className="my-3">
                    {expansionCancellationConfirmed
                      ? <>Tu Expansión seguirá activa hasta el <strong>{dateLabel(s?.paid_through ?? s?.period_end)}</strong>. Al terminar el periodo, volverás al acceso gratuito con hasta 10 pacientes activos y sin otro cobro de Expansión.</>
                      : waitingForCancellation
                      ? "Estamos esperando que se actualice el estado de Stripe. Puedes cerrar este aviso y consultar el estado desde Acceso y pagos."
                      : modern
                      ? <>Tu Expansión sigue activa hasta el <strong>{dateLabel(s?.paid_through ?? s?.period_end)}</strong>. Luego vuelves al acceso gratuito con hasta 10 pacientes activos. Conservas tus expedientes y créditos de IA.</>
                      : <>Puedes conservar tu suscripción{cheaperPlans.length > 0 ? " o revisar un plan más económico" : ""}. Si prefieres cancelar, puedes hacerlo aquí mismo.</>}
                  </p>
                </div>
                {!modern && retention && <RetentionOffer offer={retention} busy={busy} onConfirm={ids => {
                  const selection = JSON.stringify(ids);
                  if (retention.retry_operation_key) {
                    operation.current = retention.retry_operation_key;
                  } else if (selection !== retentionSelection.current) {
                    operation.current = crypto.randomUUID();
                    retentionSelection.current = selection;
                  }
                  void action("retention", ids);
                }} />}
                {cheaperPlans.length > 0 && s?.state === "active" && !s.manual_hold && (
                  <div className="billing-controls" aria-label="Alternativas de plan">
                    {cheaperPlans.map((p) => (
                      <button
                        key={p.id}
                        className="admin-button secondary"
                        disabled={busy}
                        onClick={() => {
                          setTarget(p.id);
                          setInterval(s.interval);
                          operation.current = crypto.randomUUID();
                          setConfirm("change");
                        }}
                      >
                        Ver {p.name} · {money(p.price * 100, s.currency)} / {intervalLabel(s.interval)}
                      </button>
                    ))}
                  </div>
                )}
                {!modern && <p className="my-3">
                  Mantienes acceso hasta{" "}
                  {dateLabel(s?.period_end)}. Se cancelan los cambios de plan
                  pendientes. Tus pacientes, consultas y archivos se conservan.
                  {" "}Después podrás entrar, consultar y exportar información básica; para volver a trabajar necesitarás un plan vigente.
                </p>}
                {cancelError && <p className="admin-error" role="alert">{cancelError}</p>}
                <div className="billing-cancellation-actions">
                  {waitingForCancellation && <button
                    type="button"
                    className="admin-button secondary"
                    onClick={() => void load()}
                  >
                    Actualizar estado
                  </button>}
                  <button
                    type="button"
                    className={expansionCancellationConfirmed ? "nuth-button" : "admin-button secondary"}
                    disabled={busy}
                    onClick={() => setConfirm(null)}
                    autoFocus
                  >
                    {expansionCancellationConfirmed ? "Entendido"
                      : waitingForCancellation ? "Cerrar"
                      : modern ? "Conservar Expansión" : "Conservar suscripción"}
                  </button>
                  {!expansionCancellationConfirmed && !waitingForCancellation && <button
                    type="button"
                    className="admin-button danger"
                    disabled={busy}
                    onClick={() => void action("cancel")}
                  >
                    {busy ? "Procesando…" : modern ? "Confirmar cancelación" : "Confirmar cancelación al vencimiento"}
                  </button>}
                </div>
              </dialog>
            )}
            {confirm === "change" && (
              <div className="billing-confirm">
                <h3 className="font-semibold">Cambiar plan</h3>
                {modern ? <p>{selected?.name} · ${selected?.monthly_price} MXN al mes desde el {dateLabel(s?.period_end)}. Hoy no se realiza ningún cargo.</p> : <>
                <div className="billing-inline">
                  <label className="admin-field">
                    Plan<select
                      value={target}
                      onChange={(e) => {
                        setTarget(e.target.value);
                        operation.current = crypto.randomUUID();
                      }}
                    >
                      {plans.map((p) => (
                        <option key={p.id} value={p.id}>{p.name}</option>
                      ))}
                    </select>
                  </label>
                  <label className="admin-field">
                    Modalidad<select
                      value={interval}
                      onChange={(e) => {
                        setInterval(e.target.value as Interval);
                        operation.current = crypto.randomUUID();
                      }}
                    >
                      <option value="monthly">Mensual</option>
                      <option value="annual">Anual</option>
                    </select>
                  </label>
                </div>
                <p>
                  Precio base: {money(
                    (interval === "monthly"
                      ? selected?.monthly_price ?? 0
                      : selected?.annual_price ?? 0) * 100,
                  )} / {intervalLabel(interval)}.
                </p>
                <p className="admin-note mt-3">
                  Las mejoras en la misma modalidad se solicitan de inmediato y
                  Stripe calcula el prorrateo. Las reducciones y cambios entre
                  mensual/anual se aplican al final del período pagado. Los
                  créditos ya asignados se conservan hasta su vencimiento.
                </p>
                </>}
                <div className="billing-controls">
                  <button
                    className="admin-button"
                    disabled={busy || !target ||
                      (target === s?.plan_id && interval === s.interval)}
                    onClick={() => void action("change")}
                  >
                    Confirmar cambio
                  </button>
                  <button
                    className="admin-button secondary"
                    onClick={() => setConfirm(null)}
                  >
                    Volver
                  </button>
                </div>
              </div>
            )}
            </div>
          </section>
          <section id="plan-payments" className="admin-card billing-section plan-payments-card">
            {!modern && <p className="billing-step">03 · Comprobantes</p>}
            <h2>Historial de pagos</h2>
            {!data.payments.length
              ? <p className="admin-note">Aún no hay pagos registrados.</p>
              : (
                <div className="billing-table-wrap">
                  <table className="billing-table">
                    <thead>
                      <tr>
                        <th>Fecha</th>
                        <th>Importe</th>
                        <th>Estado</th>
                        <th>Comprobante</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.payments.map((p) => (
                        <tr key={p.provider_invoice_id}>
                          <td>{dateLabel(p.issued_at)}</td>
                          <td>
                            {money(
                              p.status === "paid"
                                ? p.amount_paid
                                : p.amount_due,
                              p.currency,
                            )} {p.currency}
                            {!!p.refunded_amount && <small className="block">Devuelto: {money(p.refunded_amount,p.currency)} {p.currency}</small>}
                          </td>
                          <td>
                            {paymentLabel(p)}
                          </td>
                          <td>
                            {hostedUrl(p.hosted_url, "invoice")
                              ? (
                                <a
                                  className="admin-link"
                                  href={hostedUrl(p.hosted_url, "invoice")!}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                >
                                  Ver en Stripe ↗
                                </a>
                              )
                              : "—"}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
          </section>
        </>
      )}
    </div>
  );
}
