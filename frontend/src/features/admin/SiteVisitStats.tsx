import { useEffect, useState } from 'react';
import { fetchSiteAnalytics, type SiteAnalytics } from './api';

const mexicoDate = new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Mexico_City', year: 'numeric', month: '2-digit', day: '2-digit' });
const dayLabel = (day: string) => new Intl.DateTimeFormat('es-MX', {day: 'numeric', month: 'short', timeZone: 'UTC'}).format(new Date(`${day.slice(0,10)}T12:00:00Z`));
export function SiteVisitStats() {
  const [stats, setStats] = useState<SiteAnalytics | null>(null);
  const [error, setError] = useState('');
  useEffect(() => {
    let active = true;
    void fetchSiteAnalytics().then(value => { if (active) setStats(value); }).catch(() => { if (active) setError('No pudimos cargar las visitas públicas. Actualiza la página para reintentar.'); });
    return () => { active = false; };
  }, []);
  const today = stats?.daily.find(day => day.day.slice(0, 10) === mexicoDate.format(new Date()));
  const max = Math.max(1, ...stats?.daily.map(day => day.pageviews) ?? []);
  return <section className="admin-card" aria-labelledby="admin-visits-title">
    <h2 id="admin-visits-title" className="admin-home-metrics-title">Visitas a Nuthrick</h2>
    <p className="admin-note">Tráfico de páginas públicas · Zona horaria: Ciudad de México</p>
    {error ? <p role="alert" className="admin-note">{error}</p> : !stats ? <p role="status" className="admin-note">Cargando visitas…</p> : <>
      <h3 className="admin-metric-period">Hoy</h3>
      <dl className="admin-home-summary admin-home-summary-today">
        <div><dt>Visitas de hoy</dt><dd>{(today?.pageviews ?? 0).toLocaleString('es-MX')}</dd></div>
        <div><dt>Sesiones de hoy</dt><dd>{(today?.visitors ?? 0).toLocaleString('es-MX')}</dd></div>
      </dl>
      <h3 className="admin-metric-period">Panorama general</h3>
      <dl className="admin-home-summary admin-home-summary-visits">
        <div><dt>Visitas desde la activación</dt><dd>{stats.total.toLocaleString('es-MX')}</dd></div>
        <div><dt>Visitas · últimos {stats.days} días</dt><dd>{stats.pageviews.toLocaleString('es-MX')}</dd></div>
        <div><dt>Sesiones · últimos {stats.days} días</dt><dd>{stats.visitors.toLocaleString('es-MX')}</dd></div>
      </dl>
      {stats.total === 0 && <p className="admin-note mt-4">Aún no hay visitas registradas. El conteo comienza al activar esta función.</p>}
      <section className="mt-5" aria-labelledby="admin-daily-visits-title">
      <h3 id="admin-daily-visits-title" className="admin-metric-period">Visitas por día</h3>
      <ul className="mt-3 max-h-72 space-y-2 overflow-y-auto text-sm" aria-label="Visitas por día">
        {[...stats.daily].reverse().map(day => <li key={day.day} className="grid grid-cols-[4rem_1fr_auto] items-center gap-3">
          <span>{dayLabel(day.day)}</span><div aria-hidden="true" className="h-2 overflow-hidden rounded-full bg-[#edf1ed]"><div className="h-full rounded-full bg-[#3b8170]" style={{width: `${day.pageviews / max * 100}%`}}/></div><span>{day.pageviews} visitas · {day.visitors} sesiones</span>
        </li>)}
      </ul>
      </section>
      <p className="admin-note mt-4">Se cuenta una visita por sesión, página y día. Una sesión puede abrir varias páginas y no equivale a una persona única. No incluye fichas, Super Link ni enlaces de confirmación.</p>
    </>}
  </section>;
}
