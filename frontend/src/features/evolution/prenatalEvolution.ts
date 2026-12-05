import {
  clinicalNumber, evaluatePrenatalMeasurements, gestationalWeekLabel, iomReferenceUrl, maxReferenceGestation,
  prenatalRateStartWeek, prenatalReferenceGuidance, prenatalWeightPoints, type ClinicalRange, type PrenatalWeightPoint,
} from "@/src/features/consultations/prenatalMeasurements";
import { calculateAge, formatPatientDate } from "@/src/features/patients/patientUtils";
import type { PrenatalMeasurements } from "@/src/services/prenatalMeasurements";
import type { Patient } from "@/src/types/domain";

export const prenatalCharts = [
  { id: "prenatal-gain", label: "Ganancia de peso acumulada" },
  { id: "prenatal-trend", label: "Seguimiento de ganancia gestacional" },
] as const;

export const formatKg = (number: number, digits = 1) => number.toLocaleString("es-MX", {
  minimumFractionDigits: digits, maximumFractionDigits: digits,
});

export const signedKg = (number: number) => `${number > 0 ? "+" : ""}${formatKg(number)} kg`;
export const gainLabels = {
  inside: "Dentro del intervalo orientativo",
  below: "Por debajo del intervalo orientativo",
  above: "Por encima del intervalo orientativo",
};

export function prenatalGaugeScale(gain: number, range: ClinicalRange) {
  const min = Math.min(0, Math.floor(gain - 0.5), Math.floor(range[0]));
  const max = Math.max(Math.ceil((range[1] + 1) * 2) / 2, Math.ceil(gain + 0.5));
  return { min, max, ratio: (value: number) => (value - min) / (max - min) };
}

export function prenatalTrendObservations(points: readonly PrenatalWeightPoint[], baseline: number) {
  return points.map(point => ({ ...point, value: point.weight - baseline, detail: `Peso ${formatKg(point.weight, 2)} kg` }));
}

export const prenatalTrendReference = (firstDay: number) => firstDay < prenatalRateStartWeek * 7
  ? "El tramo punteado estima la ganancia del primer trimestre."
  : "Intervalo calculado a partir del IMC pregestacional.";

export type PrenatalChartId = typeof prenatalCharts[number]["id"];
export type PrenatalEvolution = NonNullable<ReturnType<typeof buildPrenatalEvolution>>;
export type PrenatalExport = { evolution: PrenatalEvolution; ids: readonly PrenatalChartId[]; throughTerm?: boolean };

export function availablePrenatalCharts(evolution: PrenatalEvolution | null | undefined) {
  if (!evolution) return [];
  return prenatalCharts.filter(({ id }) => id === "prenatal-gain" ? evolution.gain !== null : evolution.trend !== null);
}

export function buildPrenatalEvolution(
  data: PrenatalMeasurements,
  patient: Pick<Patient, "birth_date" | "height_cm">,
  consultationId?: string,
) {
  const current = consultationId ? data.records.find(record => record.consultation_id === consultationId) : data.records[0];
  if (!current) return null;
  const visits = data.records.filter(record => record.pregnancy_id === current.pregnancy_id &&
    (!consultationId || record.date <= current.date));
  const weight = clinicalNumber(current.weight, 0.1, 1000);
  const baseline = clinicalNumber(current.pre_pregnancy_weight, 0.1, 1000);
  const days = current.gestation_days;
  const age = calculateAge(patient.birth_date, new Date(current.date + "T12:00:00"));
  const lastHeight = visits.find(visit => visit.date < current.date && visit.height !== null)?.height;
  const height = clinicalNumber(current.height ?? patient.height_cm ?? lastHeight, 20, 300);
  const results = evaluatePrenatalMeasurements({
    age, height, preWeight: baseline, weight, days, type: current.pregnancy_type, activity: current.activity,
  });
  const currentPoint = days !== null && weight !== null
    ? { id: `visit:${current.date}`, days, weight, date: current.date, current: true }
    : null;
  const weekly = (data.weekly_weights ?? []).filter(point => point.pregnancy_id === current.pregnancy_id &&
    (!consultationId || (days !== null && point.gestation_days <= days)));
  const points = prenatalWeightPoints(visits, currentPoint, weekly);
  const referenceNotice = prenatalReferenceGuidance(false, current.pregnancy_type, age, height);
  const gain = results.gain === null ? null : {
    gain: results.gain,
    range: results.range,
    position: results.position,
    weekLabel: days === null ? null : gestationalWeekLabel(days),
    category: results.category?.label ?? null,
    notice: referenceNotice ?? (days === null ? "Registra la edad gestacional para mostrar el intervalo orientativo."
      : days < prenatalRateStartWeek * 7 ? "Estimación del primer trimestre."
      : days > maxReferenceGestation ? "El intervalo orientativo está disponible hasta la semana 42 con 6 días." : null),
  };
  const rate: ClinicalRange | null = results.reference?.rate ?? null;
  const trend = baseline !== null && points.length ? {
    points, baseline, rate, referenceNotice,
    pointNotice: currentPoint ? null : "Completa el peso y la edad gestacional de la consulta para ubicarla en la gráfica.",
  } : null;
  return { consultationId: current.consultation_id, date: current.date, gain, trend };
}

export function prenatalGainContext(gain: NonNullable<PrenatalEvolution["gain"]>) {
  return [gain.weekLabel, gain.category ? `${gain.category} pregestacional` : null].filter(Boolean).join(" · ");
}

export function prenatalExportLines(selection?: PrenatalExport) {
  if (!selection) return [];
  const { evolution: { gain, trend }, ids } = selection;
  const lines: string[] = [];
  let usesReference = false;
  if (gain && ids.includes("prenatal-gain")) {
    const context = prenatalGainContext(gain);
    lines.push(prenatalCharts[0].label, ...(context ? [context] : []), signedKg(gain.gain));
    if (gain.range) lines.push(`Intervalo orientativo: ${formatKg(gain.range[0], 2)} a ${formatKg(gain.range[1], 2)} kg`);
    if (gain.position) lines.push(gainLabels[gain.position]);
    if (gain.notice) lines.push(gain.notice);
    usesReference = Boolean(gain.range);
    lines.push("");
  }
  if (trend && ids.includes("prenatal-trend")) {
    lines.push(prenatalCharts[1].label, `Peso pregestacional: ${formatKg(trend.baseline, 2)} kg`);
    for (const point of trend.points) {
      const date = point.date ? ` · ${formatPatientDate(point.date)}` : "";
      lines.push(`- ${gestationalWeekLabel(point.days, point.daysKnown)}${date} · Peso ${formatKg(point.weight, 2)} kg · Ganancia ${signedKg(point.weight - trend.baseline)}`);
    }
    if (trend.rate && trend.points[0].days < maxReferenceGestation) {
      lines.push(prenatalTrendReference(trend.points[0].days));
      usesReference = true;
    }
    if (trend.referenceNotice) lines.push(trend.referenceNotice);
    if (trend.pointNotice) lines.push(trend.pointNotice);
    lines.push("");
  }
  if (usesReference) lines.push(`Referencia IOM 2009: ${iomReferenceUrl}`, "");
  return lines;
}
