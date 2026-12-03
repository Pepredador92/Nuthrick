import { useEffect, useState } from 'react';
import { supabase } from '@/src/lib/supabase';
import type { RegistrationKind } from '../../../../supabase/functions/_shared/site-analytics';
import './RegistrationJourneyStats.css';

type Activity = { kind: RegistrationKind; clicks: number; sessions: number };
type PlanActivity = { id: string; name: string; clicks: number; sessions: number; monthly: number; annual: number; confirmed: number };
type Day = { day: string; landing: number; starts: number; plans: number };
type SessionEvent = {
  kind: RegistrationKind; at: string; plan: string | null; confirmed: boolean;
  surface: 'landing' | 'plans' | 'chat' | null; interval: 'monthly' | 'annual' | null;
};
type Journey = { id: string; latest: string; reached: number; events: SessionEvent[] };
export type RegistrationStats = {
  days: number; since: string | null; landingVisits: number; confirmed: number; trials: number;
  sessionPage: number; totalJourneys: number;
  funnel: { step: number; sessions: number }[]; clicks: Activity[]; plans: PlanActivity[]; daily: Day[]; recent: Journey[];
};

const stages = [
  'Entró al landing', 'Exploró planes o registro', 'Eligió un plan', 'Confirmó su acceso',
  'Completó su perfil', 'Pulsó Continuar a Stripe', 'Preparó el checkout de Stripe', 'Activó su suscripción',
];
const eventLabels: Record<RegistrationKind, string> = {
  landing: 'Entró al landing', start_free: 'Comenzar gratis', register_link: 'Enlace al registro',
  plans_view: 'Abrió la página de planes', plan_click: 'Elegir un plan', registration_open: 'Abrió el registro',
  account_google: 'Continuar con Google', account_email: 'Continuar con correo', account_ready: 'Acceso confirmado',
  profile_submit: 'Continuar con el perfil', profile_ready: 'Perfil completado', checkout_submit: 'Continuar a Stripe',
  checkout_ready: 'Checkout de Stripe preparado',
};
const clickKinds: RegistrationKind[] = [
  'start_free', 'register_link', 'plan_click', 'account_google', 'account_email', 'profile_submit', 'checkout_submit',
];
const lines = [
  { key: 'landing', label: 'Visitas al landing', color: 'var(--journey-landing)' },
  { key: 'starts', label: 'Sesiones que pulsaron Comenzar gratis', color: 'var(--journey-start)' },
  { key: 'plans', label: 'Sesiones que pulsaron Elegir un plan', color: 'var(--journey-plan)' },
] as const;
const surfaceLabels = { landing: 'Landing', plans: 'Página de planes', chat: 'Chat' };

const number = (value: number) => value.toLocaleString('es-MX');
const percentage = (fraction: number) => fraction.toLocaleString('es-MX', { style: 'percent', maximumFractionDigits: 1 });
const localDate = new Intl.DateTimeFormat('es-MX', { day: 'numeric', month: 'short', timeZone: 'America/Mexico_City' });
const localInstant = new Intl.DateTimeFormat('es-MX', { dateStyle: 'short', timeStyle: 'short', timeZone: 'America/Mexico_City' });
const dayLabel = (day: string) => localDate.format(new Date(`${day}T12:00:00Z`));

function DailyChart({ daily }: { daily: Day[] }) {
  const ceiling = Math.max(1, ...daily.flatMap(day => [day.landing, day.starts, day.plans]));
  const top = 15, bottom = 157, left = 40, right = 626;
  const x = (index: number) => left + index * (right - left) / Math.max(1, daily.length - 1);
  const y = (value: number) => bottom - value * (bottom - top) / ceiling;
  const ticks = [...new Set([0, Math.round(ceiling / 2), ceiling])];
  const labels = [...new Set([0, Math.floor((daily.length - 1) / 2), daily.length - 1])].filter(index => index >= 0);

  return <section className="journey-block" aria-label="Actividad diaria">
    <h3>Actividad por día</h3>
    <svg viewBox="0 0 640 189" className="journey-chart" aria-hidden="true">
      {ticks.map(value => <g key={value}>
        <line x1={left} x2={right} y1={y(value)} y2={y(value)} className="journey-grid-line" />
        <text x={left - 9} y={y(value) + 4} textAnchor="end">{number(value)}</text>
      </g>)}
      {labels.map(index => <text key={index} x={x(index)} y={bottom + 21}
        textAnchor={index === 0 ? 'start' : index === daily.length - 1 ? 'end' : 'middle'}>{dayLabel(daily[index].day)}</text>)}
      {lines.map(series => <g key={series.key}>
        <polyline points={daily.map((day, index) => `${x(index)},${y(day[series.key])}`).join(' ')}
          fill="none" stroke={series.color} strokeWidth="2.5" vectorEffect="non-scaling-stroke" />
        {daily.filter((_, index) => daily.length <= 7 || labels.includes(index)).map(day => <circle key={day.day}
          cx={x(daily.indexOf(day))} cy={y(day[series.key])} r={3} fill={series.color} />)}
      </g>)}
    </svg>
    <ul className="journey-legend">{lines.map(series => <li key={series.key}><i style={{ background: series.color }} />{series.label}</li>)}</ul>
    <details className="journey-details">
      <summary>Ver datos por día</summary>
      <div className="journey-table-wrap"><table>
        <thead><tr><th scope="col">Día</th>{lines.map(series => <th key={series.key} scope="col">{series.label}</th>)}</tr></thead>
        <tbody>{[...daily].reverse().map(day => <tr key={day.day}><th scope="row">{dayLabel(day.day)}</th>
          {lines.map(series => <td key={series.key}>{number(day[series.key])}</td>)}</tr>)}</tbody>
      </table></div>
    </details>
  </section>;
}

function Funnel({ rows }: { rows: RegistrationStats['funnel'] }) {
  const entry = rows[0]?.sessions ?? 0;
  return <section className="journey-block" aria-label="Embudo de registro desde el landing">
    <h3>Embudo desde el landing</h3>
    <p className="admin-note">Cada sesión cuenta una vez por etapa. Los porcentajes de salida comparan un paso con el anterior.</p>
    <ol className="journey-funnel">
      {rows.map(({ step, sessions }, index) => {
        const previous = rows[index - 1]?.sessions;
        return <li key={step}>
          <div className="journey-bar-heading"><strong>{stages[step]}</strong><span>{number(sessions)} · {entry ? percentage(sessions / entry) : '—'}</span></div>
          <div className="journey-track" aria-hidden="true"><i style={{ width: entry ? `${100 * sessions / entry}%` : 0 }} /></div>
          {previous !== undefined && previous > 0 && <small>{number(previous - sessions)} sin pasar a esta etapa · {percentage((previous - sessions) / previous)}</small>}
        </li>;
      })}
    </ol>
  </section>;
}

function PlanChart({ plans }: { plans: PlanActivity[] }) {
  const largest = Math.max(1, ...plans.map(plan => plan.clicks));
  return <section className="journey-block" aria-label="Interés por plan">
    <h3>Interés por plan</h3>
    {!plans.length ? <p className="admin-note">Aún no hay interacciones con planes en este periodo.</p> : <ul className="journey-funnel">
      {plans.map(plan => <li key={plan.id}>
        <div className="journey-bar-heading"><strong>{plan.name}</strong><span>{number(plan.clicks)} clics · {number(plan.sessions)} sesiones</span></div>
        <div className="journey-track journey-plan-track" aria-hidden="true">
          <i style={{ width: `${100 * plan.monthly / largest}%` }} />
          <i style={{ width: `${100 * plan.annual / largest}%` }} />
        </div>
        <small>Mensual {number(plan.monthly)} · Anual {number(plan.annual)} · {number(plan.confirmed)} activaciones</small>
      </li>)}
    </ul>}
  </section>;
}

function RecentJourneys({ stats, loading, changePage }: {
  stats: RegistrationStats; loading: boolean; changePage: (page: number) => void;
}) {
  const { recent, sessionPage, totalJourneys } = stats;
  const lastPage = Math.ceil(totalJourneys / 20);
  return <details className="journey-details">
    <summary>Recorridos por sesión</summary>
    {!recent.length ? <p className="admin-note">Todavía no hay recorridos para mostrar.</p> : <ul className="journey-recent" aria-busy={loading}>
      {recent.map(session => <li key={session.id}>
        <details>
          <summary><strong>{stages[session.reached]}</strong><small>{localInstant.format(new Date(session.latest))} · Sesión {session.id}</small></summary>
          <ol>
            {session.events.map((event, index) => <li key={`${event.at}-${index}`}>
              <time dateTime={event.at}>{localInstant.format(new Date(event.at))}</time>
              <span>{eventLabels[event.kind]}{event.plan ? ` · ${event.plan}` : ''}
                {event.interval ? ` · ${event.interval === 'monthly' ? 'Mensual' : 'Anual'}` : ''}
                {event.surface ? ` · ${surfaceLabels[event.surface]}` : ''}
                {event.confirmed ? ' · Activación confirmada' : ''}</span>
            </li>)}
          </ol>
        </details>
      </li>)}
    </ul>}
    {lastPage > 1 && <div className="journey-pages">
      <button type="button" className="admin-link" disabled={loading || sessionPage === 1}
        onClick={() => changePage(sessionPage - 1)}>Anterior</button>
      <span role="status">{loading ? 'Cargando sesiones…' : `Página ${number(sessionPage)} de ${number(lastPage)}`}</span>
      <button type="button" className="admin-link" disabled={loading || sessionPage >= lastPage}
        onClick={() => changePage(sessionPage + 1)}>Siguiente</button>
    </div>}
  </details>;
}

export function RegistrationJourneyStats() {
  const [days, setDays] = useState(30);
  const [sessionPage, setSessionPage] = useState(1);
  const [stats, setStats] = useState<RegistrationStats | null>(null);
  const [error, setError] = useState(false);
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      try {
        const { data, error: failure } = await supabase.rpc('admin_registration_journey', {
          p_days: days, p_session_page: sessionPage,
        }).abortSignal(controller.signal);
        if (controller.signal.aborted) return;
        if (failure || !data) setError(true);
        else { setStats(data as RegistrationStats); setError(false); }
      } catch {
        if (!controller.signal.aborted) setError(true);
      }
    }
    void load();
    return () => controller.abort();
  }, [days, retry, sessionPage]);

  const selected = stats?.days === days ? stats : null;
  const starts = selected?.clicks.find(item => item.kind === 'start_free');

  return <section className="admin-card registration-journey" aria-labelledby="registration-journey-title">
    <header className="journey-header">
      <div><h2 id="registration-journey-title">Recorrido de registro</h2>
        <p className="admin-note">Del landing a la activación · Horario de Ciudad de México</p></div>
      <label>Periodo<select className="nuth-input mt-1" value={days} onChange={event => {
        setDays(Number(event.target.value)); setSessionPage(1); setError(false);
      }}>
        <option value={7}>Últimos 7 días</option><option value={30}>Últimos 30 días</option><option value={90}>Últimos 90 días</option>
      </select></label>
    </header>
    {error ? <p role="alert" className="admin-note">No pudimos cargar el recorrido. <button type="button" className="admin-link" onClick={() => {
      setError(false); setRetry(current => current + 1);
    }}>Reintentar</button></p> : !selected ? <p role="status" className="admin-note">Cargando recorrido…</p> : <>
      <div className="admin-metrics journey-metrics">
        <div className="admin-metric"><p>Visitas al landing</p><strong>{number(selected.landingVisits)}</strong></div>
        <div className="admin-metric"><p>Clics en Comenzar gratis</p><strong>{number(starts?.clicks ?? 0)}</strong>
          <small>{number(starts?.sessions ?? 0)} sesiones</small></div>
        <div className="admin-metric"><p>Sesiones con activación confirmada</p><strong>{number(selected.confirmed)}</strong>
          <small>{number(selected.trials)} iniciaron la prueba gratis</small></div>
      </div>
      <p className="admin-note">{selected.since ? `El seguimiento de clics y registro comenzó el ${localDate.format(new Date(selected.since))}.`
        : 'Los datos de clics y registro aparecerán con las primeras interacciones.'}</p>
      <Funnel rows={selected.funnel} />
      <DailyChart daily={selected.daily} />
      <PlanChart plans={selected.plans} />
      <details className="journey-details">
        <summary>Clics por paso del registro</summary>
        <div className="journey-table-wrap"><table>
          <thead><tr><th scope="col">Acción</th><th scope="col">Clics</th><th scope="col">Sesiones</th></tr></thead>
          <tbody>{clickKinds.map(kind => {
            const row = selected.clicks.find(item => item.kind === kind);
            return <tr key={kind}><th scope="row">{eventLabels[kind]}</th><td>{number(row?.clicks ?? 0)}</td><td>{number(row?.sessions ?? 0)}</td></tr>;
          })}</tbody>
        </table></div>
      </details>
      <RecentJourneys stats={selected} loading={selected.sessionPage !== sessionPage} changePage={setSessionPage} />
    </>}
  </section>;
}
