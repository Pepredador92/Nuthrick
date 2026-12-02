import { useEffect, useRef, useState } from "react";
import { expectedGain, gestationalWeekLabel, maxReferenceGestation, prenatalRateStartWeek,
  type ClinicalRange, type PrenatalObservation } from "@/src/features/consultations/prenatalMeasurements";
import { formatPatientDate } from "@/src/features/patients/patientUtils";

type TrendPoint = PrenatalObservation & { value: number; detail?: string };
type PlottedPoint = TrendPoint & { x: number; y: number; label: string };
type LabelBox = { id: string; x: number; y: number; width: number; text: string };
const termWeek = 40;
const rateStartDay = prenatalRateStartWeek * 7;

function weekTicks(first: number, last: number, plotWidth: number, reference: boolean, measuredWeeks: number[]) {
  const spacing = (last - first) * 18 / plotWidth;
  const ticks = reference ? [prenatalRateStartWeek] : [];
  const add = (week: number) => {
    if (ticks.every(tick => Math.abs(tick - week) >= spacing)) ticks.push(week);
  };
  for (const week of [...measuredWeeks, first, last]) add(week);
  const step = Math.max(1, Math.ceil(spacing * 1.6));
  for (let week = Math.ceil(first / step) * step; week < last; week += step) {
    add(week);
  }
  return ticks.sort((a, b) => a - b);
}

function referenceBand(firstDay: number | undefined, lastDay: number, rate: ClinicalRange | null) {
  if (!rate || firstDay === undefined || lastDay <= firstDay) return [];
  const boundaries = firstDay < rateStartDay && rateStartDay < lastDay
    ? [firstDay, rateStartDay, lastDay] : [firstDay, lastDay];
  return boundaries.slice(0, -1).flatMap((start, index) => {
    const end = boundaries[index + 1];
    const lowAndHighAtStart = expectedGain(start, rate);
    const lowAndHighAtEnd = expectedGain(end, rate);
    return lowAndHighAtStart && lowAndHighAtEnd ? [{ start, end, from: lowAndHighAtStart, to: lowAndHighAtEnd }] : [];
  });
}

function chartLabels(points: PlottedPoint[], selected: string | null, left: number, right: number, bottom: number) {
  // Let the selected and current measurements keep their labels if space is limited.
  const priority = (point: PlottedPoint) => point.id === selected ? 2 : point.current ? 1 : 0;
  const boxes: LabelBox[] = [];
  for (const { id, x, y, label } of points.toSorted((a, b) => priority(b) - priority(a))) {
    const width = label.length * 7 + 8;
    const center = Math.max(left + width / 2, Math.min(right - width / 2, x));
    const level = [-15, 16, -32, 33, -49, 50].map(offset => y + offset).find(candidate =>
      candidate >= 26 && candidate <= bottom - 1
      && boxes.every(box => Math.abs(box.x - center) >= (box.width + width) / 2 || Math.abs(box.y - candidate) >= 17)
      && points.every(point => Math.abs(point.x - center) >= width / 2 + 4 || Math.abs(point.y - candidate) >= 11),
    );
    if (level !== undefined) boxes.push({ id, x: center, y: level, width, text: label });
  }
  return boxes;
}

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

  const ordered = points.toSorted((a, b) => a.days - b.days);
  const first = ordered[0]?.days;
  const last = ordered.at(-1)?.days;
  const minWeek = first === undefined ? prenatalRateStartWeek : Math.max(0, Math.floor(first / 7) - 1);
  const maxWeek = Math.max(minWeek + 3, Math.ceil((last ?? 0) / 7), throughTerm || first === undefined ? termWeek : 0);
  const bandEnd = Math.min(maxWeek * 7, maxReferenceGestation);
  const band = referenceBand(first, bandEnd, rate);
  const markRateStart = band.some(segment => segment.start <= rateStartDay && segment.end >= rateStartDay);

  const height = width < 430 ? 239 : 296;
  const left = 43;
  const right = width - 18;
  const top = 43;
  const bottom = height - 32;
  const values = ordered.map(point => point.value);
  const bandValues = band.flatMap(segment => [...segment.from, ...segment.to]);
  const low = Math.min(...values, ...bandValues, ...(rate || !values.length ? [0] : []));
  const high = Math.max(...values, ...bandValues, ...(rate || !values.length ? [1] : []));
  const step = Math.max(1, Math.ceil((high - low) / 4));
  const lower = Math.floor(low / step) * step;
  const upper = Math.max(lower + step, Math.ceil(high / step) * step);
  const x = (week: number) => left + (week - minWeek) / (maxWeek - minWeek) * (right - left);
  const y = (value: number) => bottom - (value - lower) / (upper - lower) * (bottom - top);
  const chartPoints = ordered.map(point => ({ ...point, x: x(point.days / 7), y: y(point.value), label: formatValue(point.value) }));
  const labels = chartLabels(chartPoints, selected, left - 7, right + 5, bottom);
  const describe = (point: PlottedPoint) => [gestationalWeekLabel(point.days, point.daysKnown), point.label, point.detail,
    point.date ? formatPatientDate(point.date) : null].filter(Boolean).join(" · ");
  const selectedPoint = chartPoints.find(point => point.id === selected);

  return <>
    <div ref={plot} className="prenatal-plot">
      <svg viewBox={`0 0 ${width} ${height}`} width="100%" role="group" aria-labelledby={labelledBy}>
        <text x={5} y={15}>{axis}</text>
        {Array.from({ length: Math.round((upper - lower) / step) + 1 }, (_, index) => lower + index * step).map(value => (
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
        {weekTicks(minWeek, maxWeek, right - left, markRateStart, ordered.map(point => Math.floor(point.days / 7))).map(week => (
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
