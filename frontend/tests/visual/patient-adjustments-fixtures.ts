import type { LongitudinalSeries } from "@/src/features/evolution/longitudinal";
import refs from "@/src/features/interpretations/references.json";
import { interpretResult } from "@/src/features/interpretations/engine";
import type { InterpretationReference } from "@/src/features/interpretations/types";
import type { Consultation, Patient } from "@/src/types/domain";
import type { CalculationCatalogItem } from "@/src/features/calculations/catalog";
export * from "../../src/services/patients";
export * from "../../src/services/appointments";
export * from "../../src/services/consultations";
export * from "../../src/features/admin/api";
export const supabase = { rpc: async () => ({ data: [], error: null }) };
export const useAuth = () => ({ user: { id: "visual-owner" } });
export const useAccess = () => ({ data: null });
export const patient = { id: "visual-patient", professional_id: "visual-owner", full_name: "Ana de demostración", height_cm: 174, weight_kg: 80, birth_date: "1992-06-10", equation_sex: "male", status: "active", timezone: "America/Mexico_City", email: null, phone: "+12025550100", country_code: "+1", whatsapp_phone_confirmed_at: "2026-12-09T12:00:00Z", gender: null, portal_access_enabled: false } as Patient;
let currentPatient = { ...patient };
export const getPatient = async () => structuredClone(currentPatient);
export const updatePatient = async (_id: string, input: Partial<Patient>) => {
  const phoneChanged = "phone" in input && input.phone !== currentPatient.phone;
  const countryChanged = "country_code" in input && input.country_code !== currentPatient.country_code;
  currentPatient = { ...currentPatient, ...input };
  if (phoneChanged || countryChanged) currentPatient.whatsapp_phone_confirmed_at = null;
  return structuredClone(currentPatient);
};
export const confirmPatientWhatsAppPhone = async (id: string, phone: string, confirmed: boolean) => {
  if (currentPatient.phone !== phone) throw new Error("El teléfono cambió.");
  return updatePatient(id, { whatsapp_phone_confirmed_at: confirmed ? new Date().toISOString() : null });
};
const demoVisits = [
  {
    id: "visual-followup",
    date: "2026-11-26T18:00:00Z",
    name: "Seguimiento de hábitos",
    type: "follow_up" as const,
    instructions: "Entre consultas: anota qué días pudiste hacer la pausa para comer que acordamos y qué se te dificultó.\n\nEn la próxima consulta: revisaremos qué funcionó y ajustaremos juntos el plan para los días más ocupados.",
  },
  {
    id: "visual-initial",
    date: "2026-11-12T18:00:00Z",
    name: "Consulta inicial",
    type: "initial" as const,
    instructions: "Entre consultas: anota a qué hora sueles comer los días de trabajo.\n\nEn la próxima consulta: revisaremos tus horarios y elegiremos un cambio que se adapte a tu rutina.",
  },
];
export const listConsultations = async (): Promise<Consultation[]> => demoVisits.map(visit => ({
  id: visit.id,
  professional_id: patient.professional_id,
  patient_id: patient.id,
  consultation_type: visit.type,
  sequence_number: 1,
  display_name: visit.name,
  consultation_date: visit.date,
  status: "completed",
  summary: null,
  completed_at: visit.date,
  created_at: visit.date,
  updated_at: visit.date,
}));
export const loadPatientAgreements = async (patientId: string, consultationId: string) => {
  const visit = demoVisits.find(item => item.id === consultationId);
  if (patientId !== patient.id || !visit) throw new Error("No encontramos la consulta de demostración.");
  return { revision: 1, text: visit.instructions };
};
export const listPatientNotes = async () => [];
const demoAppointmentStart = Date.now() + 24 * 60 * 60 * 1000;
export const listAppointments = async () => ({ appointments: [{
  id: "visual-appointment",
  patient_id: patient.id,
  professional_name: "Profesional de demostración",
  starts_at: new Date(demoAppointmentStart).toISOString(),
  ends_at: new Date(demoAppointmentStart + 60 * 60 * 1000).toISOString(),
  timezone: patient.timezone,
  modality: "online",
  status: "confirmed",
  requires_confirmation: false,
  location_snapshot: null,
}] });
export const appointmentInvitation = async () => ({
  url: "https://example.invalid/cita-de-demostracion",
  phone: patient.phone,
});
export const consultation = { id: "visual-consultation", patient_id: patient.id, consultation_date: "2026-09-20T12:00:00Z", status: "draft" };
const measurements = [["weight", "Peso corporal", "general", "kg"], ["height", "Altura", "general", "cm"], ["waist", "Cintura", "circumference", "cm"], ["hip", "Cadera", "circumference", "cm"], ["triceps", "Tricipital", "skinfold", "mm"], ["subscapular", "Subescapular", "skinfold", "mm"], ["humerus", "Diámetro de húmero", "bone_breadth", "cm"]];
export const catalog = measurements.map(([id, name, category, unit], i) => ({ id, code: id, name, display_name: name, clinical_name: name, category, subcategory: "", unit, data_type: "number", min_value: 0.001, max_value: id === "height" ? 300 : 1000, decimal_places: 2, description: "Medición registrada durante esta consulta.", synonyms: [], display_order: i, source_kind: "direct", choice_options: [] }));
let workspace = catalog.map((item) => item.id);
let values = [{ id: "weight-value", measurement_type_id: "weight", value: 87.6 }];
export async function loadConsultationMeasurements() { return { catalog, workspaceIds: workspace, values, hasFollowup: true, followupIds: workspace.filter(id => id !== "height"), previousValues: {} }; }
export async function saveMeasurementWorkspace(ids: string[]) { workspace = ids; return ids; }
export async function savePatientMeasurementWorkspace(_patientId: string, _profile: string, ids: string[]) {
  return saveMeasurementWorkspace(ids);
}
export async function savePrenatalSupplementaryMeasurements(_consultationId: string, values: Record<string, string | number | boolean | null>) {
  return values;
}
export async function savePatientMeasurementFollowup(_id: string, ids: string[]) { return ids; }
export async function saveConsultationMeasurements(_c: unknown, payload: Record<string, number>) { values = Object.entries(payload).map(([measurement_type_id, value]) => ({ id: measurement_type_id, measurement_type_id, value })); return values; }
export async function loadCalculationCatalog(): Promise<CalculationCatalogItem[]> { return [{ code: "bmi", name: "Índice de masa corporal", category: "index", method_version: "1.0.0", status: "implemented", display_order: 10, definition: { catalogVersion: 1, resultKey: "bmi", resultName: "Índice de masa corporal", methodName: "IMC", summary: "Peso y estatura.", unit: "kg/m²", decimalPlaces: 1, inputs: [{ key: "weight", label: "Peso", source: "consultation_measurement", measurementCode: "weight" }, { key: "height", label: "Estatura", source: "patient_record", patientField: "height_cm" }], dependencies: [], references: [], limitations: "No distingue grasa de músculo." } }]; }
export async function saveConsultationCalculationResults() { return []; }
export async function loadInterpretationData() { return { references: refs, saved: [], pregnant: false, pregnancyFromInterview: false }; }
export async function loadConsultationDeviceData() { return { devices: [], sessions: [] }; }
export async function saveDeviceMeasurements() { return {}; }
async function baseHistory() {
  return { consultations: [], series: catalog.map<LongitudinalSeries>((item, i) => ({ id: item.id, label: item.name, concept: item.name, conceptCode: item.code, category: "measurements", unit: item.unit, sourceType: "manual_measurement", method: null, provenance: null, graphable: true, points: [0, 1, 2].map((j) => ({ consultation_id: String(j), consultation_date: `2026-09-${String(1 + j * 9).padStart(2, "0")}T12:00:00Z`, raw_value: item.code === "height" ? 173 + j * 0.5 : 80 - j + i, display_value: String(item.code === "height" ? 173 + j * 0.5 : 80 - j + i), unit: item.unit, source_reference: {}, ...(i === 0 ? { referenceWeight: { value: 65, method: "Referencia registrada" } } : {}) })) })).concat([{ id: "bmi", label: "IMC", concept: "IMC", conceptCode: "bmi", category: "calculations", unit: "kg/m²", sourceType: "calculation", method: "IMC", provenance: "IMC", graphable: true, points: [28, 27.5, 27].map((raw_value, j) => ({ consultation_id: String(j), consultation_date: `2026-09-${String(1 + j * 9).padStart(2, "0")}T12:00:00Z`, raw_value, display_value: String(raw_value), unit: "kg/m²", source_reference: {}, interpretation: interpretResult("bmi", raw_value, "kg/m²", { age: 34, sex: "male", pregnant: false }, refs as InterpretationReference[], String(j)) })) }]) };
}

export async function loadLongitudinalHistory() {
  const history = await baseHistory();
  const bmi = history.series.find((item) => item.id === "bmi")!;
  bmi.points.forEach((point) => { point.heightCm = 174; if (point.interpretation) point.interpretation.context.bmi = Number(point.raw_value); });
  history.series.push({ ...bmi, id: "fat", label: "Grasa corporal · JP3 + Siri", conceptCode: "body_fat_percentage", unit: "%", method: "JP3 + Siri", provenance: "JP3 + Siri", points: bmi.points.map((point, index) => ({ ...point, unit: "%", raw_value: 24 - index, display_value: String(24 - index), interpretation: { ...point.interpretation!, state: "no_reference", rule: null, reference: null } })) });
  history.series.push({ ...bmi, id: "somato", label: "Somatocarta · Heath-Carter", conceptCode: "somatochart_coordinates", unit: null, method: "Heath-Carter", provenance: "Heath-Carter", visualization: "somatochart", points: bmi.points.map((point, index) => ({ ...point, unit: null, raw_value: -1.5 + index, display_value: "Coordenadas guardadas", coordinates: { x: -1.5 + index, y: 5 - index }, interpretation: null })) });
  return history;
}

export async function requireEntitlement() { return {}; }
