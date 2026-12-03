import { supabase } from "@/src/lib/supabase";
import {
  type PhysicalActivity,
  type PregnancyType,
  type PrenatalWeeklyWeight,
  type WeightSource,
} from "@/src/features/consultations/prenatalMeasurements";
import { buildPrenatalEvolution } from "@/src/features/evolution/prenatalEvolution";
import type { Patient } from "@/src/types/domain";

export type PrenatalContext = {
  gestation_days: number | null;
  pregnancy_type: PregnancyType | null;
  pre_pregnancy_weight: number | null;
  weight_source: WeightSource | null;
  activity: PhysicalActivity | null;
  edema: boolean | null;
  previous_weight: number | null;
  previous_date: string | null;
};

export type PrenatalRecord = PrenatalContext & {
  consultation_id: string;
  pregnancy_id: string;
  date: string;
  weight: number | null;
  height: number | null;
  arm_circumference?: number | null;
};

export type PrenatalMeasurements = {
  records: PrenatalRecord[];
  measurements: Record<string, number | null>;
  weekly_weights?: (PrenatalWeeklyWeight & { pregnancy_id: string })[];
};

export async function hasSavedPrenatalMeasurements(consultationId: string) {
  const { data, error } = await supabase.from("consultation_prenatal_measurements")
    .select("consultation_id").eq("consultation_id", consultationId).maybeSingle();
  if (error) throw new Error("No pudimos comprobar las mediciones prenatales.");
  return Boolean(data);
}

export async function savePrenatalWorkspace(consultationId: string, measurementTypeIds: string[]) {
  const { data, error } = await supabase.rpc("save_prenatal_workspace", {
    p_consultation_id: consultationId,
    p_measurement_type_ids: measurementTypeIds,
  });
  if (error || !Array.isArray(data)) throw new Error("No pudimos guardar el espacio de Mediciones de esta consulta.");
  return data as string[];
}

export async function loadPrenatalMeasurements(consultationId: string): Promise<PrenatalMeasurements> {
  const { data, error } = await supabase.rpc("load_prenatal_measurements", {
    p_consultation_id: consultationId,
  });
  if (error || !data) throw new Error("No pudimos cargar las mediciones prenatales.");
  return data;
}

export async function loadPrenatalProgress(
  patient: Pick<Patient, "birth_date" | "height_cm">,
  sourceId: string,
  reviewId?: string | null,
) {
  const data = await loadPrenatalMeasurements(sourceId);
  const source = data.records.find(record => record.consultation_id === sourceId);
  const review = data.records.find(record => record.consultation_id === reviewId);
  const visit = review && (!source || review.pregnancy_id === source.pregnancy_id) ? review : source;
  return visit ? buildPrenatalEvolution(data, patient, visit.consultation_id) : null;
}

export async function savePrenatalMeasurements(
  consultationId: string, pregnancyId: string | null, context: PrenatalContext,
  measurements: Record<string, number | null>,
  weights?: { expected: PrenatalWeeklyWeight[]; next: PrenatalWeeklyWeight[] },
): Promise<PrenatalMeasurements> {
  const args = {
    p_consultation_id: consultationId,
    p_pregnancy_id: pregnancyId,
    p_context: context,
    p_measurements: measurements,
  };
  const { data, error } = weights
    ? await supabase.rpc("save_prenatal_measurements_with_weights", { ...args, p_expected: weights.expected, p_weights: weights.next })
    : await supabase.rpc("save_prenatal_measurements", args);
  if (error || !data) {
    if (error?.code === "42501") throw new Error("Esta consulta ya no está disponible para guardar mediciones.");
    if (error?.code === "40001") throw new Error("Los pesos se actualizaron en otra consulta o pestaña. Abre Mediciones de nuevo para consultar la versión guardada.");
    if (error?.code === "23514") throw new Error("Revisa la semana y los valores capturados antes de guardar.");
    throw new Error("No pudimos guardar las mediciones prenatales. Tus cambios siguen en pantalla.");
  }
  return data;
}
