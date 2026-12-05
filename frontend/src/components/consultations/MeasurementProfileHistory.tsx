import { useEffect, useState } from 'react';
import { EvolutionChartCard, graphableSeries } from '@/src/components/patients/EvolutionCharts';
import type { MeasurementProfile } from '@/src/features/consultations/measurementProfiles';
import { profileSeries } from '@/src/features/evolution/measurementProfileSeries';
import type { LongitudinalHistory } from '@/src/features/evolution/longitudinal';
import { formatPatientDate } from '@/src/features/patients/patientUtils';
import { loadLongitudinalHistory } from '@/src/services/longitudinalHistory';

export function MeasurementProfileHistory({ patientId, profile, revision, view }: {
  patientId: string; profile: MeasurementProfile | null; revision: number; view: "charts" | "history";
}) {
  const [history, setHistory] = useState<LongitudinalHistory | null>(null);
  const [error, setError] = useState(false);
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    let active = true;
    void loadLongitudinalHistory(patientId).then(data => {
      if (active) { setHistory(data); setError(false); }
    }).catch(() => { if (active) setError(true); });
    return () => { active = false; };
  }, [patientId, revision, retry]);
  const series = history ? profile && profile !== "prenatal" ? profileSeries(history, profile) : graphableSeries(history) : null;
  const records = history?.series.flatMap(item => item.category === "measurements" || item.category === "bioimpedance"
    ? item.points.map(point => ({ item, point })) : []).sort((a, b) => b.point.consultation_date.localeCompare(a.point.consultation_date));

  return <section className="mt-5 rounded-xl border p-4" aria-label={view === "charts" ? "Gráficas de seguimiento" : "Historial de mediciones"}>
    <h3 className="font-semibold">{view === "charts" ? "Gráficas de seguimiento" : "Historial de mediciones"}</h3>
    {error ? <p role="alert">No pudimos cargar el historial. <button type="button" onClick={() => { setError(false); setRetry(current => current + 1); }}>Reintentar</button></p>
      : series === null ? <p role="status">Cargando mediciones guardadas…</p>
      : view === "history" ? (records?.length ? <div className="mt-3 overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead><tr><th scope="col">Fecha</th><th scope="col">Medición</th><th scope="col">Valor</th><th scope="col">Método</th></tr></thead>
          <tbody>{records.map(({ item, point }, index) => <tr key={`${item.id}:${point.consultation_id}:${index}`} className="border-t">
            <td className="p-2">{formatPatientDate(point.consultation_date)}</td><td className="p-2">{item.label}</td>
            <td className="p-2">{point.display_value} {point.unit}</td><td className="p-2">{item.method ?? item.provenance ?? (item.category === "bioimpedance" ? "Equipo" : "Captura directa")}</td>
          </tr>)}</tbody>
        </table>
      </div> : <p>Aún no hay mediciones en el historial.</p>)
      : series.length === 0 ? <p>Aún no hay mediciones numéricas guardadas para graficar.</p>
      : <div className="mt-3 grid min-w-0 gap-3 lg:grid-cols-2">{series.map(item => <EvolutionChartCard key={item.id} series={item} compact />)}</div>}
  </section>;
}
