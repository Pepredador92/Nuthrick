import { bodyCompositionSeries } from "@/src/features/evolution/bodyComposition";
import type { LongitudinalSeries } from "@/src/features/evolution/longitudinal";
import calculationCatalog from "./measurement-calculations-fixture.json";
import catalog from "./measurement-catalog-fixture.json";
import type { MeasurementProfile } from '../../src/features/consultations/measurementProfiles';
import type { Consultation } from '../../src/types/domain';

const pediatricDemo = new URLSearchParams(location.search).has("pediatric");
const adultFields = [
  ['weight', 'Peso corporal', 'kg', 'general', 84],
  ['height', 'Estatura', 'cm', 'general', 174],
  ['usual_weight', 'Peso habitual', 'kg', 'general', 90],
  ['waist_circumference', 'Cintura', 'cm', 'circumference', 92],
  ['hip_circumference', 'Cadera', 'cm', 'circumference', 104],
  ['systolic_blood_pressure', 'Presión sistólica', 'mmHg', 'clinical', 120],
  ['diastolic_blood_pressure', 'Presión diastólica', 'mmHg', 'clinical', 78],
  ['relaxed_arm_circumference', 'Brazo relajado', 'cm', 'circumference', 29],
  ['triceps_skinfold', 'Pliegue tricipital', 'mm', 'skinfold', 15],
  ['calf_circumference', 'Pantorrilla', 'cm', 'circumference', 35],
  ['walk_distance_m', 'Distancia de la prueba de marcha', 'm', 'clinical', 4],
  ['walk_seconds', 'Tiempo de la prueba de marcha', 's', 'clinical', 5],
] as const;

const pediatricFields = [
  ['weight', 'Peso corporal', 'kg', 'general', 10.5],
  ['recumbent_length_cm', 'Longitud acostada', 'cm', 'clinical', 82],
  ['head_circumference', 'Perímetro cefálico', 'cm', 'circumference', 47.4],
  ['birth_weight_kg', 'Peso al nacer', 'kg', 'clinical', 3.2],
  ['birth_length_cm', 'Longitud al nacer', 'cm', 'clinical', 50],
] as const;
const fields = pediatricDemo ? pediatricFields : adultFields;

let workspace: { profile: MeasurementProfile; measurement_ids: string[] } | null = null;
let current: Consultation | undefined;
let values: Record<string, number | string | boolean> = Object.fromEntries(fields.map(([id, , , , value]) => [id, value]));

export async function loadConsultationMeasurements(consultation: Consultation) {
  current = consultation;
  return {
    catalog,
    values: Object.entries(values).map(([measurement_type_id, value]) => ({ measurement_type_id, value })),
    workspaceIds: ['weight', 'height'], hasFollowup: false, followupIds: [], previousValues: {},
    patientWorkspace: workspace,
  };
}

export async function saveConsultationMeasurements(_consultation: Consultation, next: typeof values) {
  values = next;
  return Object.entries(values).map(([measurement_type_id, value]) => ({ id: measurement_type_id, measurement_type_id, value }));
}
export async function savePatientMeasurementWorkspace(_patientId: string, profile: MeasurementProfile, measurement_ids: string[]) {
  workspace = { profile, measurement_ids };
}
export const saveMeasurementWorkspace = async (ids: string[]) => ids;
export const savePatientMeasurementFollowup = async (_patientId: string, ids: string[]) => ids;
export const loadCalculationCatalog = async () => calculationCatalog;
export const saveConsultationCalculationResults = async () => [];
export const loadInterpretationData = async () => ({ references: [], saved: [], pregnant: false, pregnancyFromInterview: false });
export const loadConsultationDeviceData = async () => ({ devices: [], catalog: [], measurements: [], standardByDevice: new Map(), sessions: [] });
export const saveDeviceMeasurements = async () => [];
export const hasSavedPrenatalMeasurements = async () => false;
export const loadPrenatalMeasurements = async () => ({ records: [], measurements: {}, weights: [] });
export const loadPrenatalProgress = async () => null;
export const savePrenatalMeasurements = loadPrenatalMeasurements;
export const savePrenatalWorkspace = async (_consultationId: string, ids: string[]) => ids;

export async function loadLongitudinalHistory() {
  const dates = pediatricDemo
    ? ['2026-06-12T12:00:00Z', '2026-08-12T12:00:00Z', current?.consultation_date ?? '2026-10-12T12:00:00Z']
    : ['2026-09-04T12:00:00Z', '2026-09-18T12:00:00Z', current?.consultation_date ?? '2026-10-02T12:00:00Z'];
  const visits = dates.map((date, i) => ({ ...current, id: 'preview-' + i, consultation_date: date }));
  const byMeasurement: Record<string, number[]> = pediatricDemo
    ? { weight: [9.4, 9.9], recumbent_length_cm: [75, 79], head_circumference: [45.9, 46.7] }
    : { weight: [90, 87], waist_circumference: [99, 96] };
  const series: LongitudinalSeries[] = fields.map(([conceptCode, label, unit]) => ({
      id: 'preview:' + conceptCode, label, concept: label, conceptCode, unit,
      sourceType: 'manual_measurement', category: 'measurements', graphable: true, method: null, provenance: null,
      points: visits.flatMap((visit, index) => {
        const value = index === 2 ? values[conceptCode]
          : byMeasurement[conceptCode]?.[index] ?? (conceptCode === 'usual_weight' ? 90 : undefined);
        return typeof value !== 'number' ? [] : [{
          consultation_id: visit.id, consultation_date: visit.consultation_date,
          raw_value: value, display_value: String(value), unit, source_reference: {},
        }];
      }),
    }));
  if (!pediatricDemo) {
    const fat = [33, 31, 28], lean = [57, 56, 56];
    const method = "Jackson & Pollock 7 + Siri";
    for (const [conceptCode, label, unit, code, data] of [
      ["fat_mass", "Masa grasa", "kg", "fat_mass_jp7_siri", fat],
      ["fat_free_mass", "Masa libre de grasa", "kg", "fat_free_mass_jp7_siri", lean],
      ["body_fat_percentage", "Porcentaje de grasa", "%", "body_fat_jp7_siri", fat.map((value, index) => value / (value + lean[index]) * 100)],
    ] as const) {
      series.push({
        id: "example:" + code, label, concept: label, conceptCode, unit, category: "calculations",
        sourceType: "calculation", method, provenance: method + " · ejemplo", graphable: true,
        points: visits.map((visit, index) => ({
          consultation_id: visit.id, consultation_date: visit.consultation_date, raw_value: data[index],
          display_value: data[index].toFixed(1), unit, source_reference: { calculation_code: code, method_version: "2.0.0" },
        })),
      });
    }
    series.push(...bodyCompositionSeries(series));
  }
  return { consultations: visits, series };
}

export async function savePrenatalSupplementaryMeasurements(_id: string, next: Record<string, string | number | boolean | null>) {
  for (const [id, value] of Object.entries(next)) {
    if (value === null) delete values[id];
    else values[id] = value;
  }
}
