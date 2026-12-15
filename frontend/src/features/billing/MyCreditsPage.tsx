import "./account.css";
import { CreditEstimates } from '@/src/components/ai/CreditEstimates';
import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { isSimulation } from '../simulator/state';
import { billingAction, dateLabel, goHosted, hostedUrl, money } from "./api";
import {
  creditNumber as n,
  type CreditQuote,
  getMyCredits,
  type MyCredits,
  purchaseState,
} from "./credits-api";
import "../admin/admin.css";
import "./billing.css";
import "./billingWorkspace.css";
const sources = {welcome: 'Bienvenida', promotion: 'Promoción', reward: 'Recompensa'};
const expiry = (date: string) => new Intl.DateTimeFormat('es-MX', {
  dateStyle: 'medium', timeStyle: 'short',
}).format(new Date(date));

export function MyCreditsPage() {
  const [data, setData] = useState<MyCredits | null>(null),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [showPackages, setShowPackages] = useState(false),
    [selected, setSelected] = useState(""),
    [code, setCode] = useState(""),
    [quote, setQuote] = useState<CreditQuote | null>(null),
    [waitingEnded, setWaitingEnded] = useState(false);
  const [params] = useSearchParams();
  const purchaseId = params.get("purchase");
  const operation = useRef(crypto.randomUUID());
  const load = useCallback(() =>
    getMyCredits().then((d) => {
      const end = d.balances.period_end;
      setData(end && Date.parse(end) <= Date.now()
        ? {...d, balances: {...d.balances, period_end: null}}
        : d);
      setError("");
      return d;
    }).catch((e: Error) => {
      setError(e.message);
      return null;
    }), []);
  useEffect(() => {
    void load();
    const refresh = () => { void load(); };
    const events = ['nuthrick:ai-consent-changed', 'nuthrick:ai-balance', 'focus'];
    events.forEach(event => window.addEventListener(event, refresh));
    return () => events.forEach(event => window.removeEventListener(event, refresh));
  }, [load]);
  useEffect(() => {
    const dates = [data?.balances.period_end, ...(data?.balances.lots ?? []).map(lot => lot.expires_at)];
    const next = Math.min(...dates.map(date => date ? Date.parse(date) : Infinity).filter(time => time > Date.now()));
    if (!Number.isFinite(next)) return;
    const timer = window.setTimeout(() => void load(), Math.min(next - Date.now() + 1000, 2147483647));
    return () => window.clearTimeout(timer);
  }, [data, load]);
  const returned = data?.purchases.find((p) => p.id === purchaseId);
  const confirmed = !!returned?.credited_at;
  const waiting = !!purchaseId && !confirmed &&
    !["failed", "cancelled"].includes(returned?.status ?? "");
  useEffect(() => {
    if (!waiting) return;
    let attempts = 0;
    const timer = window.setInterval(() => {
      void load();
      if (++attempts >= 12) {
        window.clearInterval(timer);
        setWaitingEnded(true);
      }
    }, 5000);
    return () => window.clearInterval(timer);
  }, [waiting, load]);
  const run = async (
    action: "credit_checkout" | "credit_preview" | "credit_expire",
  ) => {
    setBusy(true);
    setError("");
    try {
      const result = await billingAction<CreditQuote & { url?: string }>(
        action,
        {
          operation_key: operation.current,
          ...(action === "credit_expire" ? {} : { package_id: selected, code }),
        },
      );
      if (action === "credit_checkout") {
        if(isSimulation()){
          operation.current=crypto.randomUUID();setQuote(null);setShowPackages(false);
          await load();window.dispatchEvent(new Event('nuthrick:ai-balance'));return;
        }
        goHosted(result.url, "checkout");
        return;
      }
      operation.current = crypto.randomUUID();
      if (action === "credit_preview") setQuote(result);
      else {
        setQuote(null);
        await load();
      }
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const nextExpiry = [data?.balances.included ? data.balances.period_end : null,
    ...(data?.balances.lots ?? []).filter(l=>l.available>0).map(l=>l.expires_at)]
    .filter((date):date is string=>!!date).sort((a,b)=>Date.parse(a)-Date.parse(b))[0];
  const canBuy = data?.enabled && data.eligible && (data.mode === "live" || data.test_eligible);
  return (
    <div className="account-view billing-workspace">
      <header className="admin-heading billing-workspace-hero">
        <div>
          <p className="admin-eyebrow">CUENTA</p>
          <h1>Créditos IA</h1>
          <p className="admin-description">Tu saldo y tus recargas.</p>
        </div>
        <Link className="admin-link" to="/app/my-plan">Mi plan</Link>
      </header>
      {data?.mode === "test" && <p className="admin-note">
        Modo de prueba · Sin cargos reales.
      </p>}
      {error && <p role="alert" className="admin-error">{error}</p>}
      {waiting && (
        <p role="status" className="billing-benefits">
          {waitingEnded
            ? "La confirmación está tardando. Puedes actualizar el estado en unos momentos."
            : "Estamos confirmando tu pago…"}
        </p>
      )}
      {confirmed && returned?.status === "paid" && (
        <p role="status" className="billing-benefits">
          Tus créditos ya están disponibles.
        </p>
      )}
      {purchaseId && ["failed", "cancelled"].includes(returned?.status ?? "") &&
        (
          <p role="status" className="billing-test">
            No pudimos confirmar la recarga. Puedes volver a intentarlo.
          </p>
        )}
      {!data && !error && <p>Cargando tus créditos…</p>}
      {data && (
        <>
          <section className="account-panel">
            <div className="account-line"><div>
              <h2>Saldo disponible</h2>
              <p className="account-total">{n(data.balances.available)} <span>créditos</span></p>
              {nextExpiry && <p>Próximo vencimiento · {new Date(nextExpiry).toLocaleDateString('es-MX',{dateStyle:'medium'})}</p>}
            </div>
            <div className="billing-controls">
              <button
                className="admin-button"
                disabled={!canBuy || busy || !!data.pending} aria-expanded={showPackages && !data.pending}
                onClick={() => setShowPackages(!showPackages)}
              >
                Recargar créditos
              </button>
              <button
                className="admin-button secondary"
                disabled={busy}
                onClick={() => void load()}
              >
                Actualizar estado
              </button>
            </div>
            </div>
            <details><summary>Desglose del saldo y consumo</summary>
            <dl className="account-breakdown">
              <div>
                <dt>Incluidos este período</dt>
                <dd>{n(data.balances.included)}</dd>
                <small>{data.balances.period_end
                  ? 'Vencen el ' + expiry(data.balances.period_end) : 'Sin cuota mensual vigente'}</small>
              </div>
              <div>
                <dt>Recargas y adicionales</dt>
                <dd>{n(data.balances.additional)}</dd>
                <small>Los créditos adicionales no vencen.</small>
              </div>
              {data.balances.lots?.map((lot, index) => (
                <div key={lot.source + lot.expires_at + index}>
                  <dt>{sources[lot.source]}</dt>
                  <dd>{n(lot.available)}</dd>
                  <small>Vencen el {expiry(lot.expires_at)}</small>
                </div>
              ))}
            </dl>
            {!!data.balances.reserved && <p className="admin-note" role="status">
              {n(data.balances.reserved)} en reserva. Ya se descontaron del saldo disponible.
            </p>}
            <p className="admin-note">
              Primero se usan los créditos que vencen antes. Las recargas se usan al final.
              Al terminar cada solicitud se libera la parte de la reserva que no se utilizó.
            </p>
            <CreditEstimates estimates={data.balances.estimates} available={data.balances.available} />
            </details>
            {data.balances.debt > 0 && (
              <p role="status" className="billing-test">
                Hay {n(data.balances.debt)}{" "}
                créditos pendientes de regularizar por una reversión. Los nuevos
                usos de IA están pausados hasta cubrir ese saldo.
              </p>
            )}
            {data.balances.in_review && (
              <p role="status" className="billing-test">
                Una recarga está en revisión. Los nuevos usos de IA están
                pausados; contacta a administración.
              </p>
            )}
            {!data.eligible
              ? (
                <p className="admin-note">
                  Para recargar, revisa tu acceso y el aviso en
                  el menú de tu cuenta → Privacidad de IA.
                </p>
              )
              : (data.mode === "test" && !data.test_eligible) || !data.enabled
              ? (
                <p className="admin-note">
                  Las recargas aún no están habilitadas para tu cuenta.
                </p>
              )
              : null}
          </section>
          {data.pending && (
            <section className="admin-card billing-section credits-pending-card">
              <p className="billing-step">02 · Termina tu recarga</p>
              <h2>Recarga pendiente</h2>
              <p>
                Puedes continuar el pago o cancelar esta sesión antes de elegir
                otro paquete.
              </p>
              <div className="billing-controls">
                {hostedUrl(data.pending.url, "checkout") && (
                  <button
                    className="admin-button"
                    disabled={busy}
                    onClick={() => goHosted(data.pending?.url, "checkout")}
                  >
                    Continuar pago{data.mode === "test" ? " TEST" : ""}
                  </button>
                )}
                <button
                  className="admin-button secondary"
                  disabled={busy}
                  onClick={() => void run("credit_expire")}
                >
                  Cancelar sesión pendiente
                </button>
              </div>
            </section>
          )}
          {showPackages && canBuy && !data.pending && (
            <section className="account-panel">

              <h2>Elige tu recarga{data.mode === "test" ? " TEST" : ""}</h2>
              <p>Pago único · Sin vencimiento · MXN</p><div>
                {data.packages.map((p) => (
                  <button
                    type="button"
                    key={p.id}
                    className={`account-row recharge ${
                      selected === p.id ? "selected" : ""
                    }`}
                    aria-pressed={selected === p.id}
                    disabled={busy}
                    onClick={() => {
                      setSelected(p.id);
                      setQuote(null);
                      operation.current = crypto.randomUUID();
                    }}
                  >

                    <strong>{p.name}</strong><span>{n(p.credits)} créditos</span>
                    {p.bonus_credits > 0 && (
                      <span>+{n(p.bonus_credits)} de regalo</span>
                    )}
                    <b>{money(p.price_amount * 100, p.currency)}</b>
                    {p.description && <small>{p.description}</small>}
                  </button>
                ))}
              </div>
              {!data.packages.length && <p>Aún no hay paquetes disponibles.</p>}
              {selected && (
                <div className="billing-section">
                  <label className="admin-field">
                    Código promocional (opcional)<input
                      value={code}
                      maxLength={40}
                      disabled={busy}
                      onChange={(e) => {
                        setCode(e.target.value.toUpperCase());
                        setQuote(null);
                        operation.current = crypto.randomUUID();
                      }}
                    />
                  </label>
                  <div className="billing-controls">
                    <button
                      className="admin-button secondary"
                      disabled={busy}
                      onClick={() => void run("credit_preview")}
                    >
                      Revisar importe
                    </button>
                  </div>
                  {quote && (
                    <div className="billing-benefits">
                      <strong>
                        {n(quote.credits + quote.bonus)} créditos ·{" "}
                        {money(quote.amount, quote.currency)}
                      </strong>
                      {quote.campaign && (
                        <p>
                          {quote.campaign.code}
                          {quote.bonus > 0
                            ? ` · ${n(quote.bonus)} créditos de regalo`
                            : ""}
                        </p>
                      )}
                      <p>
                        Pago único{data.mode === "test" ? " TEST" : ""}. Los créditos se asignan al confirmar el
                        pago.
                      </p>
                      <button
                        className="admin-button"
                        disabled={busy}
                        onClick={() => void run("credit_checkout")}
                      >
                        {busy ? "Procesando…" : isSimulation() ? 'Confirmar recarga simulada' : `Comprar en Stripe${data.mode === "test" ? " TEST" : ""}`}
                      </button>
                    </div>
                  )}
                </div>
              )}
            </section>
          )}
          <section id="credits-history" className="account-panel">

            <h2>Recargas</h2>
            {!data.purchases.length
              ? <p className="admin-note">Aún no tienes recargas.</p>
              : (
                <div className="billing-table-wrap">
                  <table className="billing-table">
                    <thead>
                      <tr>
                        <th>Fecha</th>
                        <th>Recarga</th>
                        <th>Importe</th>
                        <th>Estado</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.purchases.map((p) => (
                        <tr key={p.id}>
                          <td>{dateLabel(p.created_at)}</td>
                          <td>
                            {p.package_name}
                            <br />
                            {n(p.credits_purchased + p.bonus_credits)}{" "}
                            créditos{p.reversed_credits > 0 && (
                              <small className="block">
                                {n(p.reversed_credits)} revertidos
                              </small>
                            )}
                          </td>
                          <td>
                            {money(
                              p.amount_paid ?? p.expected_amount,
                              p.currency,
                            )}
                            {p.refunded_amount > 0 && (
                              <small className="block">
                                {money(p.refunded_amount, p.currency)}{" "}
                                reembolsados
                              </small>
                            )}
                          </td>
                          <td>{purchaseState(p.status)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
          </section>
          <section className="admin-card billing-section credits-other-card">
            <h2>Otros movimientos</h2>
            {data.history.filter((h) => !h.credit_purchase_id).length === 0
              ? <p className="admin-note">Sin otros movimientos.</p>
              : (
                <ul className="credits-history">
                  {data.history.filter((h) => !h.credit_purchase_id).map(
                    (h) => (
                      <li key={h.id}>
                        <span>
                          {h.type === "BONUS" && h.source ? sources[h.source]
                            : h.type === "AI_COMPENSATION" ? "Reintegro de IA"
                            : h.type === "PLAN_ALLOCATION"
                            ? "Asignación del plan"
                            : h.type === "ADMIN_ADJUSTMENT"
                            ? "Ajuste administrativo"
                            : h.type === "PURCHASE"
                            ? "Créditos adicionales o cortesía"
                            : "Ajuste de saldo"}
                          <small>{dateLabel(h.created_at)}</small>
                        </span>
                        <strong>
                          {h.included_delta + h.purchased_delta + (h.bonus_delta ?? 0) > 0 ? "+" : ""}
                          {n(h.included_delta + h.purchased_delta + (h.bonus_delta ?? 0))}
                        </strong>
                      </li>
                    ),
                  )}
                </ul>
              )}
          </section>
        </>
      )}
    </div>
  );
}
