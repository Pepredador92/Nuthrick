import { useRef, useState, type ChangeEvent } from 'react';
import { FileUp } from 'lucide-react';
import { metaReportNote, parseMetaAdsCsv, pesos, summarizeMetaAds } from './metaAdsReport';
import { dayLabel, localInstant, number, percentage } from './registrationJourneyMetrics';

import type { useMetaAdsHistory } from './useMetaAdsHistory';

export function MetaAdsMetrics({ meta }: { meta: ReturnType<typeof useMetaAdsHistory> }) {
  const { report, history } = meta;
  const latestImport = useRef(0);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function importReport(event: ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0];
    event.currentTarget.value = '';
    if (!file) return;
    const attempt = ++latestImport.current;
    setError('');
    setLoading(true);
    try {
      if (file.size > 2_000_000) throw new Error('Elige un CSV de hasta 2 MB.');
      const parsed = parseMetaAdsCsv(await file.text());
      if (attempt === latestImport.current) await meta.save(parsed);
    } catch (caught) {
      if (attempt === latestImport.current) setError(caught instanceof Error ? caught.message : 'No pudimos leer el archivo.');
    } finally {
      if (attempt === latestImport.current) setLoading(false);
    }
  }

  const totals = report ? summarizeMetaAds(report) : null;
  const ads = report?.ads.toSorted((a, b) => b.linkClicks - a.linkClicks);
  const maxClicks = ads?.reduce((max, ad) => Math.max(max, ad.linkClicks), 1) ?? 1;
  const disabled = loading || meta.busy;
  const highestPeriodClicks = Math.max(1, ...history.map(row => row.clicks));

  return <section className="admin-card journey-category journey-meta" aria-labelledby="meta-ads-title">
    <header className="journey-card-heading">
      <div>
        <h3 id="meta-ads-title">Campañas de Meta Ads</h3>
        <p className="admin-note">{report
          ? `${dayLabel(report.start)} a ${dayLabel(report.end)} · Periodo del CSV · ${report.end.slice(0, 4)}`
          : 'Carga la exportación de anuncios para ver resultados y costos.'}</p>
      </div>
      <div className="journey-meta-actions">
        <label className="admin-button secondary journey-csv">
          <FileUp size={16} aria-hidden="true" /> {report ? 'Cambiar CSV' : 'Cargar CSV'}
          <input type="file" accept=".csv,text/csv" aria-label="CSV de anuncios de Meta" disabled={disabled} onChange={importReport} />
        </label>
        {meta.hasActive && !meta.viewingHistory && <button className="admin-link" type="button" disabled={disabled}
          onClick={() => { setError(''); void meta.clear(); }}>Limpiar informe</button>}
        {meta.viewingHistory && <button className="admin-link" type="button" disabled={disabled}
          onClick={meta.showActive}>Volver al informe principal</button>}
      </div>
    </header>
    {loading && <p role="status" className="admin-note">Leyendo el CSV…</p>}
    {(error || meta.error) && <p role="alert" className="admin-note">{error || meta.error}{meta.error &&
      <button type="button" className="admin-link" disabled={disabled} onClick={() => void meta.changePage(meta.page)}>Reintentar carga</button>}</p>}
    {meta.busy && !loading && <p role="status" className="admin-note">Actualizando informes…</p>}
    {meta.localBackup && <p className="admin-note">Hay un informe guardado en este navegador.{' '}
      <button type="button" className="admin-link" disabled={disabled} onClick={() => {
        if (meta.localBackup) void meta.save(meta.localBackup);
      }}>Guardarlo en el sistema</button></p>}
    {meta.viewingHistory && <p className="admin-note">Viendo un informe del historial. Las exportaciones incluyen este informe.</p>}
    {report && totals && ads && <>
      <dl className="journey-kpis">
        <div><dt>Clics en el enlace</dt><dd>{number(totals.linkClicks)}</dd></div>
        <div><dt>Impresiones</dt><dd>{number(totals.impressions)}</dd></div>
        <div><dt>Gasto</dt><dd>{pesos(totals.spent)}</dd></div>
        <div><dt>Costo por clic</dt><dd>{totals.costPerClick == null ? '—' : pesos(totals.costPerClick)}</dd></div>
        <div><dt>CTR de enlace</dt><dd>{totals.clickRate == null ? '—' : percentage(totals.clickRate)}</dd></div>
      </dl>
      <h4>Clics en el enlace por anuncio</h4>
      <ul className="journey-funnel">
        {ads.map(ad => <li key={JSON.stringify([ad.adSet, ad.name])}>
          <div className="journey-bar-heading"><strong>{ad.name}</strong><span>{number(ad.linkClicks)} clics</span></div>
          <div className="journey-track" aria-hidden="true"><i style={{ width: `${100 * ad.linkClicks / maxClicks}%` }} /></div>
        </li>)}
      </ul>
      <details className="journey-details">
        <summary>Ver cifras por anuncio</summary>
        <div className="journey-table-wrap"><table>
          <thead><tr><th scope="col">Anuncio</th><th scope="col">Impresiones</th><th scope="col">Alcance</th>
            <th scope="col">Clics de enlace</th><th scope="col">Gasto</th><th scope="col">Costo por clic</th></tr></thead>
          <tbody>{ads.map(ad => <tr key={JSON.stringify([ad.adSet, ad.name])}>
            <th scope="row">{ad.name}<small>{ad.adSet}</small></th>
            <td>{number(ad.impressions)}</td><td>{ad.reach == null ? '—' : number(ad.reach)}</td>
            <td>{number(ad.linkClicks)}</td><td>{pesos(ad.spent)}</td><td>{ad.linkClicks ? pesos(ad.spent / ad.linkClicks) : '—'}</td>
          </tr>)}</tbody>
        </table></div>
      </details>
      <p className="admin-note">Atribución de Meta: {report.attribution || 'sin especificar'}. {metaReportNote}</p>
    </>}
    {!report && <p className="admin-note">{metaReportNote} Las cifras se guardan en Nuthrick. El archivo CSV se usa solo para leerlas.</p>}
    <details className="journey-details" open>
      <summary>Historial y comparación de campañas</summary>
      {history.length > 0 ? <>
        <p className="admin-note">Cada fila corresponde a un CSV. Si los periodos se traslapan, compara sus cifras por separado. El alcance se consulta en el detalle de cada anuncio.</p>
        <div className="journey-table-wrap"><table>
          <thead><tr><th scope="col">Periodo del CSV</th><th scope="col">Clics de enlace</th><th scope="col">Impresiones</th>
            <th scope="col">Gasto</th><th scope="col">CTR</th><th scope="col">Costo por clic</th><th scope="col">Informe</th></tr></thead>
          <tbody>{history.map(row => <tr key={row.id}>
            <th scope="row">{row.start} a {row.end}<small>Importado el {localInstant.format(new Date(row.importedAt))}</small></th>
            <td>{number(row.clicks)}<div className="journey-track" aria-hidden="true"><i style={{ width: `${100 * row.clicks / highestPeriodClicks}%` }} /></div></td>
            <td>{number(row.impressions)}</td><td>{pesos(row.spent)}</td>
            <td>{row.impressions ? percentage(row.clicks / row.impressions) : '—'}</td>
            <td>{row.clicks ? pesos(row.spent / row.clicks) : '—'}</td>
            <td>{meta.selectedId === row.id ? 'Visible' : <button className="admin-link" type="button" disabled={disabled}
              onClick={() => void meta.openReport(row.id)}>Ver informe</button>}</td>
          </tr>)}</tbody>
        </table></div>
        {meta.total > 10 && <div className="journey-pages">
          <button type="button" className="admin-link" disabled={disabled || meta.page === 1} onClick={() => void meta.changePage(meta.page - 1)}>Anterior</button>
          <span>Página {meta.page} de {Math.ceil(meta.total / 10)}</span>
          <button type="button" className="admin-link" disabled={disabled || meta.page * 10 >= meta.total} onClick={() => void meta.changePage(meta.page + 1)}>Siguiente</button>
        </div>}
      </> : !meta.busy && !meta.error && <p className="admin-note">Todavía no hay informes guardados.</p>}
    </details>
  </section>;
}
