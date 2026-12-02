import { useId, useState } from "react";
import {
  gestationalWeekLabel, iomReferenceUrl, maxReferenceGestation, prenatalRateStartWeek,
  type ClinicalRange, type PrenatalArmPoint, type PrenatalWeightPoint,
} from "@/src/features/consultations/prenatalMeasurements";
import { formatPatientDate } from "@/src/features/patients/patientUtils";
import { PrenatalTrendPlot } from "./PrenatalTrendPlot";

export const formatKg = (number: number, digits = 1) => number.toLocaleString("es-MX", {
  minimumFractionDigits: digits, maximumFractionDigits: digits,
});
const signedKg = (number: number) => `${number > 0 ? "+" : ""}${formatKg(number)} kg`;
const gainLabels = {
  inside: "Dentro del intervalo orientativo",
  below: "Por debajo del intervalo orientativo",
  above: "Por encima del intervalo orientativo",
};

export function PrenatalGainChart({ gain, range, position, weekLabel, category, notice }: {
  gain: number;
  range: ClinicalRange | null;
  position: keyof typeof gainLabels | null;
  weekLabel: string | null;
  category: string | null;
  notice: string | null;
}) {
  const min = range ? Math.min(0, Math.floor(gain - 0.5), Math.floor(range[0])) : 0;
  const max = range ? Math.max(Math.ceil((range[1] + 1) * 2) / 2, Math.ceil(gain + 0.5)) : 1;
  const percent = (value: number) => 100 * (value - min) / (max - min);
  const ends = [weekLabel, category ? `${category} pregestacional` : null].filter(Boolean).join(" · ");
  return (
    <section className="prenatal-card prenatal-gain">
      <h3>Ganancia de peso acumulada</h3>
      {ends && <p className="prenatal-muted">{ends}</p>}
      <p className="prenatal-gain-value" data-position={position}>{signedKg(gain)}</p>
      {range && <>
        <div className="prenatal-gauge" aria-hidden="true">
          <div className="prenatal-gauge-track">
            <div className="prenatal-gauge-range" style={{ left: `${percent(range[0])}%`, width: `${percent(range[1]) - percent(range[0])}%` }} />
            <div className="prenatal-gauge-marker" data-position={position} style={{ left: `${percent(gain)}%` }} />
          </div>
          <div className="prenatal-gauge-axis"><span>{formatKg(min)}</span><span>{formatKg(max)} kg</span></div>
        </div>
        <p className="prenatal-reference"><strong>{formatKg(range[0], 2)} a {formatKg(range[1], 2)} kg</strong> · Intervalo orientativo</p>
        {position && <p className="prenatal-gain-status" data-position={position}>{gainLabels[position]}</p>}
      </>}
      {notice && <p className="prenatal-muted">{notice}</p>}
    </section>
  );
}

export function PrenatalEvolutionChart({ points, baseline, rate, pointNotice, referenceNotice }: {
  points: PrenatalWeightPoint[];
  baseline: number;
  rate: ClinicalRange | null;
  pointNotice: string | null;
  referenceNotice: string | null;
}) {
  const id = useId();
  const [throughTerm, setThroughTerm] = useState(false);
  const showData = points.length > 0;
  const observations = points.toSorted((a, b) => a.days - b.days);
  const firstDay = observations[0]?.days;
  const latestDay = observations.at(-1)?.days;
  const hasReference = rate !== null && firstDay !== undefined && firstDay < maxReferenceGestation;
  const includesFirstTrimester = firstDay !== undefined && firstDay < prenatalRateStartWeek * 7;

  return (
    <section className="prenatal-card prenatal-history" aria-labelledby={id}>
      <div className="prenatal-chart-heading">
        <h3 id={id}>Seguimiento de ganancia gestacional</h3>
        {hasReference && latestDay !== undefined && latestDay < 40 * 7 &&
          <button type="button" className="nuth-button-secondary" onClick={() => setThroughTerm(open => !open)}>
            {throughTerm ? "Ver semanas registradas" : "Ver hasta la semana 40"}
          </button>}
      </div>
      <PrenatalTrendPlot labelledBy={id} axis="Ganancia (kg)" rate={rate} throughTerm={throughTerm} formatValue={signedKg}
        points={observations.map(point => ({ ...point, value: point.weight - baseline, detail: `Peso ${formatKg(point.weight, 2)} kg` }))} />
      <div className="prenatal-legend">
        {hasReference && <span data-band><i />Intervalo orientativo</span>}
        {showData && <span><i />Evolución de la paciente</span>}
      </div>
      {hasReference && <p className="prenatal-muted"><a href={iomReferenceUrl} target="_blank" rel="noreferrer">Referencia IOM 2009</a>
        {includesFirstTrimester ? " · El tramo punteado estima la ganancia del primer trimestre." : " · Intervalo calculado a partir del IMC pregestacional."}</p>}
      {pointNotice && <p className="prenatal-muted">{pointNotice}</p>}
      {referenceNotice && <p className="prenatal-muted">{referenceNotice}</p>}
      {showData && <details className="prenatal-chart-values">
        <summary>Ver valores de la gráfica</summary>
        <table><thead><tr><th>Edad gestacional</th><th>Peso</th><th>Ganancia</th></tr></thead><tbody>
          {observations.map(point => <tr key={point.id}>
            <td>{gestationalWeekLabel(point.days, point.daysKnown)}{point.date && <small className="block prenatal-muted">{formatPatientDate(point.date)}</small>}</td>
            <td>{formatKg(point.weight, 2)} kg</td><td>{signedKg(point.weight - baseline)}</td>
          </tr>)}
        </tbody></table>
      </details>}
    </section>
  );
}

const armLabel = (value: number) => `${value.toLocaleString("es-MX", { maximumFractionDigits: 2 })} cm`;

export function PrenatalArmEvolutionChart({ points }: { points: PrenatalArmPoint[] }) {
  const id = useId();
  if (points.length < 2) return null;
  return <section className="prenatal-card" aria-labelledby={id}>
    <h3 id={id}>Circunferencia del brazo relajado</h3>
    <PrenatalTrendPlot labelledBy={id} axis="Circunferencia (cm)" formatValue={armLabel}
      points={points.map(point => ({ ...point, value: point.circumference }))} />
    <details className="prenatal-chart-values">
      <summary>Ver valores del brazo</summary>
      <table><thead><tr><th>Edad gestacional</th><th>Circunferencia</th></tr></thead><tbody>
        {points.map(point => <tr key={point.id}>
          <td>{gestationalWeekLabel(point.days)}{point.date && <small className="block prenatal-muted">{formatPatientDate(point.date)}</small>}</td>
          <td>{armLabel(point.circumference)}</td>
        </tr>)}
      </tbody></table>
    </details>
  </section>;
}
