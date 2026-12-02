import { supabase } from "@/src/lib/supabase";
import {
  type PhysicalActivity,
  type PregnancyType,
  type WeightSource,
} from "@/src/features/consultations/prenatalMeasurements";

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
};

export type PrenatalMeasurements = {
  records: PrenatalRecord[];
  measurements: Record<string, number | null>;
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

export async function savePrenatalMeasurements(
  consultationId: string, pregnancyId: string | null, context: PrenatalContext,
  measurements: Record<string, number | null>,
): Promise<PrenatalMeasurements> {
  const { data, error } = await supabase.rpc("save_prenatal_measurements", {
    p_consultation_id: consultationId,
    p_pregnancy_id: pregnancyId,
    p_context: context,
    p_measurements: measurements,
  });
  if (error || !data) {
    if (error?.code === "42501") throw new Error("Esta consulta ya no está disponible para guardar mediciones.");
    if (error?.code === "23514") throw new Error("Revisa las fechas y los valores capturados antes de guardar.");
    throw new Error("No pudimos guardar las mediciones prenatales. Tus cambios siguen en pantalla.");
  }
  return data;
}
