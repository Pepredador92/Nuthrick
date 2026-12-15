import { useEffect, useState, type ReactNode } from 'react';
import { Download, Printer } from 'lucide-react';
import { useAuth } from '@/src/features/auth/AuthProvider';
import { supabase } from '@/src/lib/supabase';
import {
  clickMetrics, dayLabel, eventLabels, funnelMetrics, funnelNote, dailyLines, dailyTableLines, localInstant, number,
  landingChartDays, percentage, registrationTrialRows, reportTitle, trackingNote,
  type LandingEntryMetrics, type RegistrationStats, type RegistrationTrialMetrics,
} from './registrationJourneyMetrics';
import { LandingEntrySummary } from './LandingEntrySummary';
import { MetaAdsMetrics } from './MetaAdsMetrics';
import { useMetaAdsHistory } from './useMetaAdsHistory';
import './RegistrationJourneyStats.css';

const mexicoDay = new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Mexico_City', year: 'numeric', month: '2-digit', day: '2-digit' });

const surfaceLabels = { landing: 'Landing', plans: 'Acceso y costos', chat: 'Chat', demo: 'Demostración' };

function TrialJourney({ trial }: { trial: RegistrationTrialMetrics }) {
  return <section className="journey-block" aria-labelledby="registration-trial-metrics">
    <h3 id="registration-trial-metrics">Registro con prueba anterior · histórico</h3>
    <p className="admin-note">Este flujo ya no está vigente. Datos desde {localInstant.format(new Date(trial.launched_at))}.</p>
    <p className="mt-2"><strong>{trial.verified ? percentage(trial.consultations_completed / trial.verified) : '—'}</strong>
      {' '}de las cuentas verificadas completó su primera consulta en el flujo anterior.</p>
    <div className="journey-table-wrap"><table>
      <thead><tr><th scope="col">Etapa</th><th scope="col">Total</th></tr></thead>
      <tbody>{registrationTrialRows(trial).map(([label, value]) => <tr key={label}><th scope="row">{label}</th><td>{value}</td></tr>)}</tbody>
    </table></div>
    {trial.campaigns.length > 0 && <details className="journey-details">
      <summary>Resultados por campaña y anuncio</summary>
      <div className="journey-table-wrap"><table>
        <thead><tr><th scope="col">Fuente y campaña</th><th scope="col">Registros</th><th scope="col">Primera consulta completada</th></tr></thead>
        <tbody>{trial.campaigns.map(row => <tr key={JSON.stringify(row.campaign)}>
          <th scope="row">{[row.campaign.source, row.campaign.campaign, row.campaign.ad, row.campaign.creative].filter(Boolean).join(' · ')}</th>
          <td>{number(row.registrations)}</td><td>{number(row.consultations)}</td>
        </tr>)}</tbody>
      </table></div>
    </details>}
  </section>;
}

function DailyChart({ daily, current = false }: { daily: RegistrationStats['daily']; current?: boolean }) {
  const lines = dailyLines(daily, current);
  const tableLines = dailyTableLines(daily, current);
  const ceiling = Math.max(1, ...daily.flatMap(day => lines.map(series => day[series.key] ?? 0)));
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
        <polyline points={daily.flatMap((day, index) => current && day[series.key] == null ? [] : [`${x(index)},${y(day[series.key] ?? 0)}`]).join(' ')}
          fill="none" stroke={series.color} strokeWidth="2.5" vectorEffect="non-scaling-stroke" />
        {daily.filter((day, index) => (!current || day[series.key] != null) && (daily.length <= 7 || labels.includes(index) || (index > 0 && daily[index - 1][series.key] == null))).map(day => <circle key={day.day}
          cx={x(daily.indexOf(day))} cy={y(day[series.key] ?? 0)} r={3} fill={series.color} />)}
      </g>)}
    </svg>
    <ul className="journey-legend">{lines.map(series => <li key={series.key}><i style={{ background: series.color }} />{series.label}</li>)}</ul>
    <details className="journey-details">
      <summary>Ver datos por día</summary>
      <div className="journey-table-wrap"><table>
        <thead><tr><th scope="col">Día</th>{tableLines.map(series => <th key={series.key} scope="col">{series.label}</th>)}</tr></thead>
        <tbody>{[...daily].reverse().map(day => <tr key={day.day}><th scope="row">{dayLabel(day.day)}</th>
          {tableLines.map(series => <td key={series.key}>{current && day[series.key] == null ? '—' : number(day[series.key] ?? 0)}</td>)}</tr>)}</tbody>
      </table></div>
    </details>
  </section>;
}

function Funnel({ rows, historical }: { rows: RegistrationStats['funnel']; historical: boolean }) {
  const title = historical ? 'Embudo del registro con membresías · histórico' : 'Embudo desde el landing';
  return <section className="journey-block" aria-label={title}>
    <h3>{title}</h3>
    <p className="admin-note">{funnelNote}</p>
    <ol className="journey-funnel">
      {funnelMetrics(rows).map(({ step, label, sessions, share, dropoff }) => <li key={step}>
        <div className="journey-bar-heading"><strong>{label}</strong><span>{number(sessions)} · {share === null ? '—' : percentage(share)}</span></div>
        <div className="journey-track" aria-hidden="true"><i style={{ width: `${100 * (share ?? 0)}%` }} /></div>
        {dropoff && <small>{number(dropoff.count)} sin pasar a esta etapa · {percentage(dropoff.share)}</small>}
      </li>)}
    </ol>
  </section>;
}

function PlanChart({ plans }: { plans: RegistrationStats['plans'] }) {
  const largest = Math.max(1, ...plans.map(plan => plan.clicks));
  return <section className="journey-block" aria-label="Interés por plan">
    <h3>Interés en membresías anteriores</h3>
    {!plans.length ? <p className="admin-note">No hay interacciones con ofertas comerciales en este periodo.</p> : <ul className="journey-funnel">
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

function JourneyTimeline({ session }: { session: RegistrationStats['recent'][number] }) {
  const events = new Set(session.events.map(event => event.kind));
  const steps = [
    { label: 'Landing', reached: events.has('landing') },
    ...(events.has('preview_started') || events.has('preview_step') || events.has('preview_completed')
      ? [{ label: 'Demostración', reached: true }] : []),
    ...(events.has('plans_view') ? [{ label: 'Consultó acceso y costos', reached: true }]
      : events.has('landing_plans_click') ? [{ label: 'Consultó acceso y costos', reached: true }] : []),
    { label: 'Inició el registro', reached: events.has('landing_google_click') || events.has('landing_email_click')
      || events.has('registration_open') || events.has('account_google') || events.has('account_email') },
    { label: 'Cuenta confirmada', reached: session.reached >= 3 },
    { label: 'Perfil completado', reached: session.reached >= 4 },
    ...(session.registeredAt ? [{ label: 'Acceso gratuito activado', reached: true }] : []),
    ...(session.reached >= 5 ? [{ label: 'Stripe · flujo anterior', reached: true }, { label: 'Membresía activada · histórico', reached: session.reached >= 7 }] : []),
  ];
  const lastReached = steps.reduce((last, step, index) => step.reached ? index : last, -1);
  return <ol className="journey-session-timeline" data-progress={lastReached} aria-label="Etapas del recorrido">
    {steps.map((step, index) => <li key={step.label} data-reached={step.reached} data-track-filled={index < lastReached} aria-current={index === lastReached ? 'step' : undefined}>
      <span className="journey-session-dot" aria-hidden="true" />
      <span>{step.label}<span className="sr-only">{step.reached ? ', alcanzada' : ', sin evento registrado'}</span></span>
    </li>)}
  </ol>;
}

function RecentJourneys({ stats, loading, changePage }: {
  stats: RegistrationStats; loading: boolean; changePage: (page: number) => void;
}) {
  const { recent, sessionPage, totalJourneys } = stats;
  const lastPage = Math.ceil(totalJourneys / 20);
  return <details className="admin-card journey-category journey-details">
    <summary>Recorridos recientes por sesión</summary>
    {!recent.length ? <p className="admin-note">Todavía no hay recorridos para mostrar.</p> : <ul className="journey-recent" aria-busy={loading}>
      {recent.map(session => {
        return <li key={session.id}>
        <p className="journey-session-meta">
          <strong>Sesión {session.id}</strong>
          <small>{mexicoDay.format(new Date(session.latest)) === mexicoDay.format(new Date()) ? 'Hoy · ' : ''}{localInstant.format(new Date(session.latest))}</small>
        </p>
        <JourneyTimeline session={session} />
        <details>
          <summary>Ver eventos</summary>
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
      </li>;
      })}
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

type JourneyProps = { accessSummary?: (newProfessionalsToday?: number) => ReactNode };

export function RegistrationJourneyStats(props: JourneyProps) {
  const { user } = useAuth();
  return <RegistrationJourney key={user?.id} accountId={user?.id} {...props} />;
}

function RegistrationJourney({ accessSummary, accountId }: JourneyProps & { accountId?: string }) {
  const [days, setDays] = useState(30);
  const [sessionPage, setSessionPage] = useState(1);
  const [stats, setStats] = useState<RegistrationStats | null>(null);
  const [error, setError] = useState(false);
  const [retry, setRetry] = useState(0);
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState('');
  const meta = useMetaAdsHistory(accountId);

  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      try {
        const [{ data, error: failure }, trialResult, landingResult] = await Promise.all([
          supabase.rpc('admin_registration_journey', { p_days: days, p_session_page: sessionPage }).abortSignal(controller.signal),
          supabase.rpc('admin_registration_trial_metrics', { p_days: days }).abortSignal(controller.signal),
          supabase.rpc('admin_landing_entry_metrics', { p_days: days }).abortSignal(controller.signal),
        ]);
        if (controller.signal.aborted) return;
        if (failure || !data) setError(true);
        else {
          setStats({
            ...(data as RegistrationStats),
            trial: trialResult.error ? undefined : (trialResult.data as RegistrationTrialMetrics | null) ?? undefined,
            landing: landingResult.error ? undefined : (landingResult.data as LandingEntryMetrics | null) ?? undefined,
          });
          setError(false);
        }
      } catch {
        if (!controller.signal.aborted) setError(true);
      }
    }
    void load();
    return () => controller.abort();
  }, [days, retry, sessionPage]);

  const selected = stats?.days === days ? stats : null;
  const todayKey = mexicoDay.format(new Date());
  const currentDaily = selected?.landing ? landingChartDays(selected.landing, selected.daily) : [];
  const today = currentDaily.find(day => day.day === todayKey);
  const trial = selected?.trial;
  const starts = selected?.clicks.find(item => item.kind === 'start_free');

  async function exportReport(format: 'pdf' | 'txt' | 'print') {
    if (!selected || error || exporting) return;
    setExportError('');
    setExporting(true);
    let preview: Window | null = null;
    try {
      if (format === 'print') {
        preview = window.open('', '_blank');
        if (!preview) {
          setExportError('El navegador bloqueó la ventana de impresión. Puedes descargar el PDF e imprimirlo desde allí.');
          return;
        }
        preview.opener = null;
      }
      const { exportRegistrationJourney } = await import('./exportRegistrationJourney');
      await exportRegistrationJourney(selected, format, preview, meta.report);
    } catch {
      preview?.close();
      setExportError('No pudimos preparar el informe. Intenta de nuevo.');
    } finally {
      setExporting(false);
    }
  }

  return <section className="registration-journey" aria-labelledby="registration-journey-title">
    <header className="journey-header">
      <div><h2 id="registration-journey-title">{reportTitle}</h2>
        <p className="admin-note">Del landing al acceso gratuito · Horario de Ciudad de México</p></div>
      <label>Periodo<select className="nuth-input mt-1" value={days} onChange={event => {
        setDays(Number(event.target.value)); setSessionPage(1); setError(false); setExportError('');
      }}>
        <option value={7}>Últimos 7 días</option><option value={30}>Últimos 30 días</option><option value={90}>Últimos 90 días</option>
      </select></label>
    </header>
    <div>
      <div className="journey-export-actions" role="group" aria-label="Exportar métricas del periodo" aria-busy={exporting}>
        <button type="button" className="admin-button secondary" disabled={!selected || error || exporting} onClick={() => void exportReport('pdf')}>
          <Download size={15} aria-hidden="true" /> Descargar PDF
        </button>
        <button type="button" className="admin-button secondary" disabled={!selected || error || exporting} onClick={() => void exportReport('txt')}>
          <Download size={15} aria-hidden="true" /> Descargar TXT
        </button>
        <button type="button" className="admin-button secondary" disabled={!selected || error || exporting} onClick={() => void exportReport('print')}>
          <Printer size={15} aria-hidden="true" /> Imprimir
        </button>
      </div>
      {exporting && <p role="status" className="admin-note">Preparando informe…</p>}
      {exportError && <p role="alert" className="admin-note">{exportError}</p>}
    </div>
    {accessSummary?.(selected?.newProfessionalsToday)}
    {error ? <p role="alert" className="admin-note">No pudimos cargar el recorrido. <button type="button" className="admin-link" onClick={() => {
      setError(false); setRetry(current => current + 1);
    }}>Reintentar</button></p> : !selected ? <p role="status" className="admin-note">Cargando recorrido…</p> : <>
      <section className="admin-card journey-category journey-current" aria-labelledby="admin-current-landing">
        <header className="journey-card-heading">
          <div><h3 id="admin-current-landing">Del landing a la primera consulta</h3>
            <p className="admin-note">Nuthrick · Últimos {days} días</p></div>
          {today && <p className="journey-today">Hoy <span>{number(today.landingSessions ?? today.landing)} sesiones</span><span>{today.starts == null ? '—' : number(today.starts)} iniciaron registro</span><span>{today.registered == null ? '—' : number(today.registered)} activaron acceso gratis</span></p>}
        </header>
        <LandingEntrySummary landing={selected.landing} />
        {currentDaily.length > 0 && <DailyChart daily={currentDaily} current />}
      </section>
      <MetaAdsMetrics meta={meta} />
      <RecentJourneys stats={selected} loading={selected.sessionPage !== sessionPage} changePage={setSessionPage} />
      <details className="admin-card journey-category journey-details">
        <summary>Historial y otras vías de registro</summary>
        <div className="journey-history">
      <section className="admin-card journey-category" aria-labelledby="journey-period-totals">
      <h3 id="journey-period-totals" className="admin-metric-period">Resumen general del periodo</h3>
      <dl className="admin-home-summary admin-home-summary-visits">
        <div><dt>Visitas al landing</dt><dd>{number(selected.landingVisits)}</dd></div>
        <div><dt>Sesiones con inicio de registro (histórico)</dt><dd>{number(starts?.sessions ?? 0)}</dd>
          <small>{number(starts?.clicks ?? 0)} clics</small></div>
        <div><dt>Suscripciones del modelo anterior activadas</dt><dd>{number(selected.confirmed)}</dd>
          <small>{number(selected.trials)} pruebas del modelo anterior</small></div>
      </dl>
      </section>
      <DailyChart daily={selected.daily} />
      {trial?.demo_started_sessions != null && trial.demo_completed_sessions != null && (
        <section className="admin-card journey-category" aria-labelledby="admin-demo-progress">
          <h3 id="admin-demo-progress" className="admin-metric-period">Demostración anterior</h3>
          <dl className="admin-home-summary admin-home-summary-visits">
            <div><dt>Sesiones que empezaron</dt><dd>{number(trial.demo_started_sessions)}</dd></div>
            <div><dt>Sesiones que terminaron</dt><dd>{number(trial.demo_completed_sessions)}</dd></div>
            <div><dt>Sesiones que pulsaron ir al registro</dt><dd>{trial.demo_registration_sessions == null ? '—' : number(trial.demo_registration_sessions)}</dd></div>
          </dl>
        </section>
      )}
      <p className="admin-note">{trackingNote(selected.since)}</p>
      <details className="admin-card journey-category journey-details">
        <summary>Historial de prueba y contratación (modelo anterior)</summary>
      {selected.trial && <TrialJourney trial={selected.trial} />}
      <Funnel rows={selected.funnel} historical={Boolean(selected.trial)} />
      </details>
      <details className="admin-card journey-category journey-details">
        <summary>Interés en membresías anteriores</summary>
        <PlanChart plans={selected.plans} />
      </details>
      <details className="admin-card journey-category journey-details">
        <summary>Sesiones y clics por paso del registro</summary>
        <div className="journey-table-wrap"><table>
          <thead><tr><th scope="col">Acción</th><th scope="col">Sesiones</th><th scope="col">Clics</th></tr></thead>
          <tbody>{clickMetrics(selected.clicks).map(row => <tr key={row.kind}>
            <th scope="row">{row.label}</th><td>{number(row.sessions)}</td><td>{number(row.clicks)}</td>
          </tr>)}</tbody>
        </table></div>
      </details>
        </div>
      </details>
    </>}
  </section>;
}
