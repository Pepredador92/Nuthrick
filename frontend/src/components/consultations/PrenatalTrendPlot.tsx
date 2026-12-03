import { useEffect, useRef, useState } from "react";
import { gestationalWeekLabel, prenatalRateStartWeek, type ClinicalRange } from "@/src/features/consultations/prenatalMeasurements";
import { prenatalTrendLayout, rateStartDay, type TrendPoint } from "@/src/features/consultations/prenatalChartGeometry";
import { formatPatientDate } from "@/src/features/patients/patientUtils";

export function PrenatalTrendPlot({ points, labelledBy, axis, formatValue, rate = null, throughTerm = false }: {
  points: TrendPoint[];
  labelledBy: string;
  axis: string;
  formatValue: (value: number) => string;
  rate?: ClinicalRange | null;
  throughTerm?: boolean;
}) {
  const plot = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(340);
  const [selected, setSelected] = useState<string | null>(null);
  useEffect(() => {
    const element = plot.current;
    if (!element || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(([entry]) => {
      if (entry.contentRect.width > 0) setWidth(Math.max(180, Math.round(entry.contentRect.width)));
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  const height = width < 430 ? 239 : 296;
  const { left, right, bottom, x, y, chartPoints, band, markRateStart, labels, weeks, ticks } =
    prenatalTrendLayout(points, rate, throughTerm, width, height, formatValue, selected);
  const describe = (point: typeof chartPoints[number]) => [gestationalWeekLabel(point.days, point.daysKnown), point.label, point.detail,
    point.date ? formatPatientDate(point.date) : null].filter(Boolean).join(" · ");
  const selectedPoint = chartPoints.find(point => point.id === selected);

  return <>
    <div ref={plot} className="prenatal-plot">
      <svg viewBox={`0 0 ${width} ${height}`} width="100%" role="group" aria-labelledby={labelledBy}>
        <text x={5} y={15}>{axis}</text>
        {ticks.map(value => (
          <g key={value}>
            <line className="prenatal-gridline" x1={left} x2={right} y1={y(value)} y2={y(value)} />
            <text x={left - 8} y={y(value)} textAnchor="end" dominantBaseline="central">{value}</text>
          </g>
        ))}
        {band.map(({ start, end, from, to }) => <path key={start} className="prenatal-band" data-estimated={start < rateStartDay || undefined}
          d={`M ${x(start / 7)} ${y(from[0])} L ${x(end / 7)} ${y(to[0])} L ${x(end / 7)} ${y(to[1])} L ${x(start / 7)} ${y(from[1])} Z`} />)}
        {chartPoints.length > 1 && <polyline className="prenatal-line" points={chartPoints.map(point => `${point.x},${point.y}`).join(" ")} />}
        {chartPoints.map(point => <g key={point.id} className="prenatal-plot-marker" tabIndex={0} role="button" aria-label={describe(point)}
          aria-pressed={selected === point.id} onClick={() => setSelected(point.id)} onKeyDown={event => {
            if (event.key === "Enter" || event.key === " ") { event.preventDefault(); setSelected(point.id); }
          }}>
          <title>{describe(point)}</title>
          <circle cx={point.x} cy={point.y} r={12} fill="transparent" />
          <circle className="prenatal-point" data-current={point.current || undefined} cx={point.x} cy={point.y} r={point.current ? 5.5 : 4.5} />
        </g>)}
        {labels.map(label => <text key={label.id} className="prenatal-point-label" x={label.x} y={label.y} textAnchor="middle"
          dominantBaseline="central" aria-hidden="true">{label.text}</text>)}
        {weeks.map(week => (
          <text key={week} x={x(week)} y={bottom + 19} className={markRateStart && week === prenatalRateStartWeek
            ? "prenatal-week-tick prenatal-reference-tick" : "prenatal-week-tick"} textAnchor="middle">{week}</text>
        ))}
      </svg>
    </div>
    <p className="prenatal-axis-label">Semanas de gestación</p>
    {selectedPoint && <p className="prenatal-plot-selection" role="status">{describe(selectedPoint)}</p>}
    {labels.length < points.length && <p className="prenatal-muted">Selecciona un punto para ver su valor.</p>}
  </>;
}
