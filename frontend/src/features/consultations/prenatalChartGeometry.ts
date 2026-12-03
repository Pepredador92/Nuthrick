import {
  expectedGain, maxReferenceGestation, prenatalRateStartWeek, type ClinicalRange, type PrenatalObservation,
} from "./prenatalMeasurements";

export type TrendPoint = PrenatalObservation & { value: number; detail?: string };
type PlottedPoint = TrendPoint & { x: number; y: number; label: string };
type LabelBox = { id: string; x: number; y: number; width: number; text: string };
const termWeek = 40;
export const rateStartDay = prenatalRateStartWeek * 7;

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

export function prenatalTrendLayout(
  points: TrendPoint[], rate: ClinicalRange | null, throughTerm: boolean, width: number, height: number,
  formatValue: (value: number) => string, selected: string | null = null,
) {
  const ordered = points.toSorted((a, b) => a.days - b.days);
  const first = ordered[0]?.days;
  const last = ordered.at(-1)?.days;
  const minWeek = first === undefined ? prenatalRateStartWeek : Math.max(0, Math.floor(first / 7) - 1);
  const maxWeek = Math.max(minWeek + 3, Math.ceil((last ?? 0) / 7), throughTerm || first === undefined ? termWeek : 0);
  const bandEnd = Math.min(maxWeek * 7, maxReferenceGestation);
  const band = referenceBand(first, bandEnd, rate);
  const markRateStart = band.some(segment => segment.start <= rateStartDay && segment.end >= rateStartDay);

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
  const weeks = weekTicks(minWeek, maxWeek, right - left, markRateStart, ordered.map(point => Math.floor(point.days / 7)));
  const ticks = Array.from({ length: Math.round((upper - lower) / step) + 1 }, (_, index) => lower + index * step);
  return { left, right, bottom, x, y, chartPoints, band, markRateStart, labels, weeks, ticks };
}
