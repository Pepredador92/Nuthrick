export const prenatalOptionalFields = {
  arm: "Circunferencia media del brazo",
  blood_pressure: "Presión arterial",
  edema: "Edema",
  previous_weight: "Pesos por semana de gestación",
} as const;

export type PrenatalOptionalField = keyof typeof prenatalOptionalFields;
export const defaultPrenatalOptionalFields = Object.keys(prenatalOptionalFields) as PrenatalOptionalField[];
export const prenatalCommonWorkspaceCodes = ["weight", "height"];
export const prenatalCoreWorkspaceCodes = ["prenatal_weeks", "prenatal_days", "prenatal_type", "prenatal_weight_kg", "prenatal_weight_source"];
export const prenatalOptionalWorkspaceCodes: Record<PrenatalOptionalField, string[]> = {
  arm: ["relaxed_arm_circumference"],
  blood_pressure: ["systolic_blood_pressure", "diastolic_blood_pressure"],
  edema: ["presence_of_edema"],
  previous_weight: ["prenatal_previous_weight"],
};
export const prenatalWorkspaceCodes = new Set([
  ...prenatalCommonWorkspaceCodes, ...prenatalCoreWorkspaceCodes, "physical_activity_level",
  ...Object.values(prenatalOptionalWorkspaceCodes).flat(),
]);
export type PhysicalActivity = "inactive" | "low_active" | "active" | "very_active";
export type PregnancyType = "single" | "multiple";
export type WeightSource = "documented" | "reported" | "estimated" | "unspecified";
export type ClinicalRange = readonly [number, number];
export const prenatalRateStartWeek = 13;
export const maxReferenceGestation = 42 * 7 + 6;
const firstTrimesterGain: ClinicalRange = [0.5, 2];

export const activityOptions: Record<PhysicalActivity, string> = {
  inactive: "Inactiva",
  low_active: "Poco activa",
  active: "Activa",
  very_active: "Muy activa",
};

export const weightSourceOptions: Record<WeightSource, string> = {
  documented: "Registro previo",
  reported: "Referido por la paciente",
  estimated: "Estimado a partir de un registro temprano",
  unspecified: "Origen sin verificar",
};

const weightReferences = [
  { label: "Bajo peso", maxBmi: 18.5, total: [12.5, 18], rate: [0.44, 0.58], energy: 300 },
  { label: "Normopeso", maxBmi: 25, total: [11.5, 16], rate: [0.35, 0.5], energy: 200 },
  { label: "Sobrepeso", maxBmi: 30, total: [7, 11.5], rate: [0.23, 0.33], energy: 150 },
  { label: "Obesidad", maxBmi: Infinity, total: [5, 9], rate: [0.17, 0.27], energy: -50 },
] as const;

const energyCoefficients = {
  inactive: [1131.2, 0.34, 12.15],
  low_active: [693.35, 5.73, 10.2],
  active: [-223.84, 13.23, 8.15],
  very_active: [-779.72, 18.45, 8.73],
} satisfies Record<PhysicalActivity, number[]>;

export const iomReferenceUrl = "https://www.nationalacademies.org/read/12584/chapter/10";
export const driReferenceUrl = "https://www.nationalacademies.org/read/26818/chapter/7#1003";

export function clinicalNumber(value: unknown, min: number, max: number) {
  if (typeof value !== "number" && typeof value !== "string") return null;
  if (typeof value === "string" && !/^\d+(?:[,.]\d+)?$/.test(value.trim())) return null;
  const parsed = Number(typeof value === "string" ? value.trim().replace(",", ".") : value);
  return Number.isFinite(parsed) && parsed >= min && parsed <= max ? parsed : null;
}

export function gestationalAge(weeks: unknown, days: unknown) {
  const completedWeeks = clinicalNumber(weeks, 1, 43);
  const addedDays = clinicalNumber(days, 0, 6);
  if (completedWeeks === null || !Number.isInteger(completedWeeks)
    || (days !== null && days !== undefined && days !== "" && !Number.isInteger(addedDays))) return null;
  return completedWeeks * 7 + (addedDays ?? 0);
}

function normalizedAnswer(value: unknown) {
  return typeof value === "string" ? value.normalize("NFD").replace(/\p{Diacritic}/gu, "").trim().toLowerCase() : "";
}

export function extractPrenatalInterview(answers: Readonly<Record<string, unknown>>) {
  const typeAnswer = normalizedAnswer(answers.prenatal_type);
  const sourceAnswer = normalizedAnswer(answers.prenatal_weight_source);
  const activityAnswer = normalizedAnswer(answers.prenatal_activity ?? answers.physical_activity_level);
  const activity = (Object.keys(activityOptions) as PhysicalActivity[]).find(
    (key) => key === activityAnswer || normalizedAnswer(activityOptions[key]) === activityAnswer
  ) ?? null;
  const source: WeightSource | null = /estimad|tempran|primeras semanas|primer control prenatal/.test(sourceAnswer) ? "estimated"
    : /referid|recuerd/.test(sourceAnswer) && !/no (lo )?(recuerda|referido)/.test(sourceAnswer) ? "reported"
    : /medid|document|registro|expediente/.test(sourceAnswer) ? "documented" : null;
  const type: PregnancyType | null = /multiple|gemelar/.test(typeAnswer) ? "multiple" : /unic/.test(typeAnswer) ? "single" : null;
  return {
    weeks: clinicalNumber(answers.prenatal_weeks, 1, 43),
    days: clinicalNumber(answers.prenatal_days, 0, 6),
    type,
    preWeight: source ? clinicalNumber(answers.prenatal_weight_kg, 0.1, 1000) : null,
    source,
    activity,
    typePending: typeAnswer === "por confirmar",
    gestationPending: normalizedAnswer(answers.life_stage) === "por confirmar",
  };
}

/** IOM 2009 Table S-1 and the illustrative two-stage curves in figures 8-2 to 8-5. */
export function expectedGain(days: number, rate: ClinicalRange): ClinicalRange | null {
  if (!Number.isFinite(days) || days < 0 || days > maxReferenceGestation) return null;
  const week = days / 7;
  if (week < prenatalRateStartWeek) {
    // Interpolate the trimester total from the pre-pregnancy baseline for display.
    const fraction = week / prenatalRateStartWeek;
    return [firstTrimesterGain[0] * fraction, firstTrimesterGain[1] * fraction];
  }
  const elapsed = week - prenatalRateStartWeek;
  return [firstTrimesterGain[0] + elapsed * rate[0], firstTrimesterGain[1] + elapsed * rate[1]];
}

export function evaluatePrenatalMeasurements(input: {
  age: number | null;
  height: number | null;
  preWeight: number | null;
  weight: number | null;
  days: number | null;
  type: PregnancyType | null;
  activity: PhysicalActivity | null;
}) {
  const { age, height, preWeight, weight, days, type, activity } = input;
  const bmi = preWeight && height ? preWeight / (height / 100) ** 2 : null;
  const category = bmi !== null && age !== null && age >= 18 ? weightReferences.find((entry) => bmi < entry.maxBmi) ?? null : null;
  const reference = type === "single" ? category : null;
  const gain = preWeight !== null && weight !== null ? weight - preWeight : null;
  const range = reference && days !== null ? expectedGain(days, reference.rate) : null;
  let energy: number | null = null;
  if (reference && age !== null && height !== null && weight !== null && days !== null && days >= 14 * 7 && days <= maxReferenceGestation && activity) {
    const [intercept, heightCoefficient, weightCoefficient] = energyCoefficients[activity];
    energy = intercept - 2.04 * age + heightCoefficient * height + weightCoefficient * weight + 9.16 * (days / 7) + reference.energy;
  }
  const position: "below" | "above" | "inside" | null = gain === null || !range || days === null || days < prenatalRateStartWeek * 7 ? null
    : gain < range[0] - 1e-9 ? "below" : gain > range[1] + 1e-9 ? "above" : "inside";
  return { bmi, category, gain, reference, range, energy, position };
}

export type PrenatalWeeklyWeight = { gestation_days: number; days_known: boolean; weight: number };
export type PrenatalObservation = { id: string; days: number; date?: string; daysKnown?: boolean; current?: boolean };
export type PrenatalWeightPoint = PrenatalObservation & { weight: number };
export type PrenatalArmPoint = PrenatalObservation & { circumference: number };

export function gestationalWeekLabel(days: number, daysKnown = true) {
  const week = `Semana ${Math.floor(days / 7)}`;
  return !daysKnown ? `${week} · días sin registrar` : days % 7 ? `${week} + ${days % 7} días` : week;
}

export function daysBetween(first: string, last: string) {
  return Math.round((Date.parse(last + "T00:00:00Z") - Date.parse(first + "T00:00:00Z")) / 86_400_000);
}

export function gainVelocity(points: readonly PrenatalWeightPoint[], current: PrenatalWeightPoint | null) {
  if (!current) return null;
  const previous = points.findLast((point) => point.daysKnown !== false && point.days < current.days
    && (!point.date || !current.date || point.date < current.date));
  return previous ? { rate: (current.weight - previous.weight) * 7 / (current.days - previous.days), previous } : null;
}

export function prenatalWeightPoints(records: Array<{
  date: string; gestation_days: number | null; weight: number | null; previous_weight: number | null; previous_date: string | null;
}>, current: PrenatalWeightPoint | null, weekly: PrenatalWeeklyWeight[]): PrenatalWeightPoint[] {
  const points = new Map<string, PrenatalWeightPoint>();
  const chronological = records.toReversed();
  for (const record of chronological) {
    if (record.previous_weight !== null && record.previous_date && record.gestation_days !== null) {
      const days = record.gestation_days - daysBetween(record.previous_date, record.date);
      if (days >= 0 && days < record.gestation_days) {
        points.set(record.previous_date, { id: `visit:${record.previous_date}`, date: record.previous_date, days, weight: record.previous_weight });
      }
    }
  }
  for (const record of chronological) {
    if (record.weight !== null && record.gestation_days !== null) {
      points.set(record.date, { id: `visit:${record.date}`, date: record.date, days: record.gestation_days, weight: record.weight });
    }
  }
  if (current?.date) points.set(current.date, current);
  const byWeek = weekly.map(point => ({
    id: `week:${point.gestation_days}`, days: point.gestation_days, daysKnown: point.days_known, weight: point.weight,
  }));
  return [...byWeek, ...points.values()].sort((a, b) => a.days - b.days);
}

export function prenatalReferenceGuidance(gestationPending: boolean, type: PregnancyType | null, age: number | null, height: number | null) {
  if (type === "multiple") return "El intervalo orientativo de este espacio corresponde a embarazos únicos.";
  if (age !== null && age < 18) return "El intervalo orientativo de este espacio corresponde a pacientes adultas.";
  if (gestationPending) return "Confirma la gestación en la entrevista para mostrar el intervalo orientativo.";
  if (type === null) return "Confirma el tipo de embarazo para mostrar el intervalo orientativo.";
  if (height === null && age === null) return "Registra la talla y completa la fecha de nacimiento en la ficha para mostrar el intervalo orientativo.";
  if (height === null) return "Registra la talla para mostrar el intervalo orientativo.";
  if (age === null) return "Completa la fecha de nacimiento en la ficha para mostrar el intervalo orientativo.";
  return null;
}
