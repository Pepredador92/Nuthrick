import { useRef, useState, type ChangeEvent } from 'react';
import { FileUp } from 'lucide-react';
import { metaReportNote, parseMetaAdsCsv, pesos, summarizeMetaAds, type MetaAdsReport } from './metaAdsReport';
import { dayLabel, number, percentage } from './registrationJourneyMetrics';

export function MetaAdsMetrics({ report, onReport }: { report: MetaAdsReport | null; onReport: (report: MetaAdsReport | null) => void }) {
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
      if (attempt === latestImport.current) onReport(parsed);
    } catch (caught) {
      if (attempt === latestImport.current) setError(caught instanceof Error ? caught.message : 'No pudimos leer el archivo.');
    } finally {
      if (attempt === latestImport.current) setLoading(false);
    }
  }

  const totals = report ? summarizeMetaAds(report) : null;
  const ads = report?.ads.toSorted((a, b) => b.linkClicks - a.linkClicks);
  const maxClicks = Math.max(1, ...(ads?.map(ad => ad.linkClicks) ?? []));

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
          <input type="file" accept=".csv,text/csv" aria-label="CSV de anuncios de Meta" onChange={importReport} />
        </label>
        {report && <button className="admin-link" type="button" onClick={() => {
          latestImport.current++;
          setLoading(false);
          setError('');
          try {
            onReport(null);
          } catch (caught) {
            setError(caught instanceof Error ? caught.message : 'No pudimos limpiar el informe.');
          }
        }}>Limpiar informe</button>}
      </div>
    </header>
    {loading && <p role="status" className="admin-note">Leyendo el CSV…</p>}
    {error && <p role="alert" className="admin-note">{error}</p>}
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
    {!report && <p className="admin-note">{metaReportNote} Las cifras se guardan en este navegador para tu cuenta. El archivo CSV se usa solo para leerlas.</p>}
  </section>;
}
