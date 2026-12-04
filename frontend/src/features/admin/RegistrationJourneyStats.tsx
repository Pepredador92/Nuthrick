import { useEffect, useState } from 'react';
import { Download, Printer } from 'lucide-react';
import { supabase } from '@/src/lib/supabase';
import {
  clickMetrics, dayLabel, eventLabels, funnelMetrics, funnelNote, lines, localInstant, number,
  percentage, registrationTrialRows, reportTitle, stages, trackingNote, type RegistrationStats, type RegistrationTrialMetrics,
} from './registrationJourneyMetrics';
import './RegistrationJourneyStats.css';

const surfaceLabels = { landing: 'Landing', plans: 'Página de planes', chat: 'Chat', demo: 'Demostración' };

function TrialJourney({ trial }: { trial: RegistrationTrialMetrics }) {
  return <section className="journey-block" aria-labelledby="registration-trial-metrics">
    <h3 id="registration-trial-metrics">Prueba gratuita sin tarjeta</h3>
    <p className="admin-note">Nuevo registro desde {localInstant.format(new Date(trial.launched_at))}.</p>
    <p className="mt-2"><strong>{trial.verified ? percentage(trial.consultations_completed / trial.verified) : '—'}</strong>
      {' '}de las cuentas verificadas completó su primera consulta durante la prueba.</p>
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

function DailyChart({ daily }: { daily: RegistrationStats['daily'] }) {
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

function Funnel({ rows, historical }: { rows: RegistrationStats['funnel']; historical: boolean }) {
  const title = historical ? 'Embudo del registro anterior' : 'Embudo desde el landing';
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
      {recent.map(session => {
        const last = session.events.at(-1)?.kind;
        const label = last === 'preview_started' || last === 'preview_completed' ? eventLabels[last] : stages[session.reached];
        return <li key={session.id}>
        <details>
          <summary><strong>{label}</strong><small>{localInstant.format(new Date(session.latest))} · Sesión {session.id}</small></summary>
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

export function RegistrationJourneyStats() {
  const [days, setDays] = useState(30);
  const [sessionPage, setSessionPage] = useState(1);
  const [stats, setStats] = useState<RegistrationStats | null>(null);
  const [error, setError] = useState(false);
  const [retry, setRetry] = useState(0);
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      try {
        const [{ data, error: failure }, trialResult] = await Promise.all([
          supabase.rpc('admin_registration_journey', { p_days: days, p_session_page: sessionPage }).abortSignal(controller.signal),
          supabase.rpc('admin_registration_trial_metrics', { p_days: days }).abortSignal(controller.signal),
        ]);
        if (controller.signal.aborted) return;
        if (failure || !data) setError(true);
        else {
          setStats({ ...(data as RegistrationStats), trial: trialResult.data as RegistrationTrialMetrics | undefined });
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
      await exportRegistrationJourney(selected, format, preview);
    } catch {
      preview?.close();
      setExportError('No pudimos preparar el informe. Intenta de nuevo.');
    } finally {
      setExporting(false);
    }
  }

  return <section className="admin-card registration-journey" aria-labelledby="registration-journey-title">
    <header className="journey-header">
      <div><h2 id="registration-journey-title">{reportTitle}</h2>
        <p className="admin-note">Del landing a la activación · Horario de Ciudad de México</p></div>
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
      <p className="admin-note">{trackingNote(selected.since)}</p>
      {selected.trial && <TrialJourney trial={selected.trial} />}
      <Funnel rows={selected.funnel} historical={Boolean(selected.trial)} />
      <DailyChart daily={selected.daily} />
      <PlanChart plans={selected.plans} />
      <details className="journey-details">
        <summary>Clics por paso del registro</summary>
        <div className="journey-table-wrap"><table>
          <thead><tr><th scope="col">Acción</th><th scope="col">Clics</th><th scope="col">Sesiones</th></tr></thead>
          <tbody>{clickMetrics(selected.clicks).map(row => <tr key={row.kind}>
            <th scope="row">{row.label}</th><td>{number(row.clicks)}</td><td>{number(row.sessions)}</td>
          </tr>)}</tbody>
        </table></div>
      </details>
      <RecentJourneys stats={selected} loading={selected.sessionPage !== sessionPage} changePage={setSessionPage} />
    </>}
  </section>;
}
