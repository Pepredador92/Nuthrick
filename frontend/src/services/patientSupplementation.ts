import { supabase } from "@/src/lib/supabase";
import { isSupplementList, type SupplementItem } from "../../../supabase/functions/_shared/supplements";

export type PatientSupplementation = {
  id: string;
  patient_id: string;
  consultation_id: string | null;
  items: SupplementItem[];
  tags: string[];
  created_at: string;
  updated_at: string;
  source?: "workshop" | "published";
  plan_title?: string;
};

export async function listPatientSupplementation(patientId: string): Promise<PatientSupplementation[]> {
  const [independent, workshop, versions] = await Promise.all([
    supabase.from("patient_supplementation")
      .select("id, patient_id, consultation_id, items, tags, created_at, updated_at").eq("patient_id", patientId),
    supabase.from("nutrition_plans")
      .select("id, consultation_id, title, created_at, updated_at, items:macro_distribution->supplements, tags:macro_distribution->supplement_tags")
      .eq("patient_id", patientId).is("deleted_at", null).not("macro_distribution->supplements", "is", null),
    supabase.from("nutrition_plan_versions")
      .select("id, plan_id, consultation_id, published_at, title:snapshot->plan->>title, items:snapshot->prescription->macro_distribution->supplements, tags:snapshot->prescription->macro_distribution->supplement_tags")
      .eq("patient_id", patientId).is("retired_at", null).not("snapshot->prescription->macro_distribution->supplements", "is", null)
      .order("published_at", { ascending: false }),
  ]);
  if (independent.error || workshop.error || versions.error) throw new Error("No pudimos cargar el historial de suplementación.");
  const records = (independent.data ?? []) as PatientSupplementation[];
  const seenPlans = new Set<string>();
  const addPlan = (plan: { id: string; consultation_id: string | null; title: string | null; items: unknown; tags: unknown },
    planId: string, createdAt: string, updatedAt: string, source: PatientSupplementation["source"]) => {
    if (!isSupplementList(plan.items) || !plan.items.length) return;
    const tags = Array.isArray(plan.tags) ? plan.tags.filter((tag): tag is string => typeof tag === "string") : [];
    const key = JSON.stringify([planId, plan.consultation_id, plan.items, tags]);
    if (seenPlans.has(key)) return;
    seenPlans.add(key);
    records.push({
      id: plan.id, patient_id: patientId, consultation_id: plan.consultation_id, items: plan.items, tags,
      created_at: createdAt, updated_at: updatedAt, source, plan_title: plan.title ?? undefined,
    });
  };
  for (const version of versions.data ?? []) {
    addPlan(version, version.plan_id, version.published_at, version.published_at, "published");
  }
  for (const plan of workshop.data ?? []) {
    addPlan(plan, plan.id, plan.created_at, plan.updated_at, "workshop");
  }
  return records.sort((a, b) => b.updated_at.localeCompare(a.updated_at) || b.id.localeCompare(a.id));
}

export async function savePatientSupplementation(
  patientId: string,
  id: string,
  items: SupplementItem[],
  tags: string[],
  consultationId: string | null,
  expectedUpdatedAt?: string,
): Promise<PatientSupplementation> {
  if (!items.length || !isSupplementList(items) || items.some(item => !item.instructions.trim())) {
    throw new Error("Confirma las indicaciones de cada suplemento antes de guardar.");
  }
  const payload = { items, tags, consultation_id: consultationId };
  const table = supabase.from("patient_supplementation");
  const result = expectedUpdatedAt
    ? await table.update(payload).eq("id", id).eq("patient_id", patientId).eq("updated_at", expectedUpdatedAt).select().maybeSingle()
    : await table.insert({ id, patient_id: patientId, ...payload }).select().single();
  if (result.error?.code === "23505" && !expectedUpdatedAt) {
    const existing = await supabase.from("patient_supplementation").select().eq("id", id).eq("patient_id", patientId).maybeSingle();
    if (existing.data) return existing.data as PatientSupplementation;
  }
  if (result.error?.code === "23503") throw new Error("La consulta ya no está disponible para vincularla a este paciente.");
  if (result.error) throw new Error("No pudimos guardar la suplementación. Intenta nuevamente.");
  if (!result.data) throw new Error("El registro cambió en otra pestaña. Abre de nuevo el historial para actualizarlo.");
  return result.data as PatientSupplementation;
}
