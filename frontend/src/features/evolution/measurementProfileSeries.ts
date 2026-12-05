import { bodyCompositionCodes } from "./bodyComposition";
import { profileMeasurementCodes, profileResults, recommendedPediatricCodes, type MeasurementProfile } from '@/src/features/consultations/measurementProfiles';
import type { LongitudinalHistory, LongitudinalPoint, LongitudinalSeries } from './longitudinal';

export function profileSeries(history: LongitudinalHistory, profile: MeasurementProfile) {
  const codes = new Set(profile === 'pediatric'
    ? recommendedPediatricCodes()
    : profileMeasurementCodes(profile, null));
  const available = history.series.filter(series => series.graphable && !series.id.startsWith("profile:"));
  const direct = available.filter(series => series.sourceType === 'manual_measurement' && series.conceptCode && codes.has(series.conceptCode));
  if (profile === "pediatric") return direct;
  const derived = new Map<string, LongitudinalSeries>();
  for (const visit of history.consultations) {
    const inputs = new Map<string, number>();
    const ambiguous = new Set<string>();
    for (const series of direct) {
      const points = series.points.filter(point => point.consultation_id === visit.id);
      const point = points.length === 1 ? points[0] : undefined;
      if (point && typeof point.raw_value === 'number' && series.conceptCode) {
        if (inputs.has(series.conceptCode)) ambiguous.add(series.conceptCode);
        else inputs.set(series.conceptCode, point.raw_value);
      }
    }
    for (const result of profileResults(profile, code => ambiguous.has(code) ? undefined : inputs.get(code))) {
      if (result.result === undefined) continue;
      const series = derived.get(result.label) ?? {
        id: 'profile:' + result.label, label: result.label, concept: result.label, unit: result.unit,
        category: 'calculations', sourceType: 'calculation', graphable: true,
        method: 'Cálculo a partir de las mediciones de la consulta', provenance: null, points: [],
      };
      series.points.push({
        consultation_id: visit.id, consultation_date: visit.consultation_date, raw_value: result.result,
        display_value: result.result.toLocaleString('es-MX', { maximumFractionDigits: 2 }), unit: result.unit, source_reference: {},
      });
      derived.set(result.label, series);
    }
  }
  for (const series of direct) {
    const weightChange = ['weight', 'glp1', 'chronic', 'geriatric', 'oncology', 'neurological'].includes(profile)
      && series.conceptCode === 'weight' && series.unit === 'kg';
    if (!weightChange) continue;
    const label = 'Cambio de peso entre consultas';
    const unit = 'kg/semana';
    const ordered = [...series.points].sort((left, right) => Date.parse(left.consultation_date) - Date.parse(right.consultation_date));
    const points: LongitudinalPoint[] = [];
    for (let index = 1; index < ordered.length; index++) {
      const previous = ordered[index - 1];
      const current = ordered[index];
      if (typeof previous.raw_value !== 'number' || typeof current.raw_value !== 'number') continue;
      const days = (Date.parse(current.consultation_date) - Date.parse(previous.consultation_date)) / 86_400_000;
      if (!Number.isFinite(days) || days < 7) continue;
      const rate = (current.raw_value - previous.raw_value) * 7 / days;
      points.push({
        consultation_id: current.consultation_id, consultation_date: current.consultation_date,
        raw_value: rate, display_value: rate.toLocaleString('es-MX', { maximumFractionDigits: 2 }), unit,
        source_reference: { previous_consultation_id: previous.consultation_id, measurement_id: current.source_reference.measurement_id ?? null },
      });
    }
    if (points.length) derived.set(label, {
      id: 'profile:rate:' + series.id, label, concept: label, unit, category: 'calculations', sourceType: 'calculation',
      graphable: true, method: 'Cambio entre registros del mismo tipo de medición', provenance: null, points,
    });
  }
  const somatochart = available.filter(series => series.visualization === "somatochart");
  const included = new Set([...somatochart, ...direct].map(series => series.id));
  const related = available.filter(series => !included.has(series.id) && (
    (profile === 'chronic' && series.conceptCode === 'capillary_glucose')
    || (['weight', 'sport', 'glp1', 'geriatric', 'oncology', 'neurological'].includes(profile)
      && (bodyCompositionCodes.has(series.conceptCode ?? '') || series.id.startsWith('composition:')))
  ));
  return [...somatochart, ...direct, ...related, ...derived.values()];
}

export function withMeasurementProfileSeries(history: LongitudinalHistory, profile: MeasurementProfile): LongitudinalHistory {
  const relevant = profile === 'prenatal' ? [] : profileSeries(history, profile);
  const suggested = new Set(relevant.map(series => series.id));
  return {
    ...history,
    measurementProfile: { profile, seriesIds: [...suggested] },
    series: [...relevant, ...history.series.filter(series => !suggested.has(series.id) && (profile !== "pediatric" || series.category !== "calculations"))],
  };
}
