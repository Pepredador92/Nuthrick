import { accessMessages } from "@/src/features/admin/api";
import { supabase } from "@/src/lib/supabase";
import { AnswerSaveError, type AnswerState, type AnswerWrite } from '@/src/features/consultations/answerAutosave';
import { patientInstructionSourceKeys, patientInstructionText } from '../../../supabase/functions/_shared/patient-instructions';
import type {
  Consultation,
  ConsultationAnswer,
  ConsultationSnapshot,
  ConsultationSnapshotStructure,
  ConsultationTemplate,
  ConsultationTemplateQuestion,
  ConsultationTemplateSection,
} from "@/src/types/domain";

function fail(
  error: { code?: string; message?: string } | null,
  fallback = "No pudimos guardar. Tus cambios siguen en pantalla; vuelve a intentarlo.",
): never | void {
  if (!error) return;
  if (error.message && accessMessages[error.message]) throw new Error(accessMessages[error.message]);
  if (error.code === "23505")
    throw new Error(
      "Ya existe un registro con ese orden o identificador. Recarga para ver la versión actual.",
    );
  if (error.code === "42501" || error.code === "PGRST116")
    throw new Error(
      "No tienes autorización para modificar este registro, o ya no es un borrador.",
    );
  if (error.message?.includes("Reload"))
    throw new Error(
      "La versión cambió en otra ventana. Guarda una copia de tus cambios y recarga antes de continuar.",
    );
  throw new Error(fallback);
}

export interface LoadedTemplate {
  template: ConsultationTemplate;
  sections: ConsultationTemplateSection[];
  questions: ConsultationTemplateQuestion[];
}

export async function resetConsultationClinicalPlan(consultationId: string, revision: number, answersVersion: number, draftsVersion: number): Promise<AnswerState> {
  const { data, error } = await supabase.rpc('reset_consultation_clinical_plan', {
    p_consultation: consultationId, p_revision: revision,
    p_answers_version: answersVersion, p_drafts_version: draftsVersion,
  });
  if (error?.message === 'context_changed') throw new Error('El avance cambió mientras reiniciabas la revisión. Cierra el aviso, revisa los cambios y vuelve a intentarlo.');
  if (error?.message === 'consultation_revision_changed') throw new Error('La versión de la consulta cambió. Actualiza la página antes de reiniciar.');
  fail(error, 'No pudimos confirmar el reinicio. Actualiza la consulta antes de volver a intentarlo.');
  if (!data) throw new Error('No pudimos comprobar el reinicio. Actualiza la consulta antes de continuar.');
  return data as AnswerState;
}

export const canonicalSystemTemplateKeys = {
  initial: "system_initial_v2",
  follow_up: "system_follow_up_v1",
} as const satisfies Record<Consultation["consultation_type"], string>;

export async function loadTemplateById(
  templateId: string,
  includeInactive = false,
): Promise<LoadedTemplate> {
  const result = await supabase
    .from("consultation_templates")
    .select("*")
    .eq("id", templateId)
    .single();
  fail(result.error, "No encontramos la plantilla.");
  let sectionsQuery = supabase
    .from("consultation_template_sections")
    .select("*")
    .eq("template_id", templateId)
    .order("display_order");
  if (!includeInactive) sectionsQuery = sectionsQuery.eq("is_active", true);
  const sectionsResult = await sectionsQuery;
  fail(sectionsResult.error);
  const sections = (sectionsResult.data ?? []) as ConsultationTemplateSection[];
  let questions: ConsultationTemplateQuestion[] = [];
  if (sections.length) {
    let questionQuery = supabase
      .from("consultation_template_questions")
      .select("*")
      .in(
        "section_id",
        sections.map((section) => section.id),
      )
      .order("display_order");
    if (!includeInactive) questionQuery = questionQuery.eq("is_active", true);
    const questionResult = await questionQuery;
    fail(questionResult.error);
    questions = (questionResult.data ?? []) as ConsultationTemplateQuestion[];
  }
  return { template: result.data as ConsultationTemplate, sections, questions };
}

export async function loadSystemTemplate(
  type: Consultation["consultation_type"],
  includeInactive = false,
): Promise<LoadedTemplate> {
  const { data, error } = await supabase
    .from("consultation_templates")
    .select("id")
    .eq("template_key", canonicalSystemTemplateKeys[type])
    .eq("is_system", true)
    .eq("is_active", true)
    .single();
  fail(error, "No encontramos la plantilla predeterminada.");
  return loadTemplateById(data!.id, includeInactive);
}

export async function loadActiveTemplate(
  type: Consultation["consultation_type"],
  includeInactive = false,
): Promise<LoadedTemplate> {
  const { data, error } = await supabase
    .from("consultation_templates")
    .select("id")
    .eq("consultation_type", type)
    .eq("is_default", true)
    .eq("is_active", true)
    .maybeSingle();
  fail(error);
  return data
    ? loadTemplateById(data.id, includeInactive)
    : loadSystemTemplate(type, includeInactive);
}

export async function listAvailableTemplates(
  type: Consultation["consultation_type"],
  includeInactive = false,
  includeInactiveContent = includeInactive,
): Promise<LoadedTemplate[]> {
  let query = supabase
    .from("consultation_templates")
    .select("id")
    .eq("consultation_type", type)
    .or(
      `is_system.eq.false,template_key.eq.${canonicalSystemTemplateKeys[type]},template_key.like.system_catalog_*`,
    )
    .order("is_default", { ascending: false })
    .order("is_system", { ascending: true })
    .order("display_order")
    .order("created_at");
  if (!includeInactive) query = query.eq("is_active", true);
  const { data, error } = await query;
  fail(error, "No pudimos cargar las plantillas disponibles.");
  const loaded = await Promise.all(
    (data ?? []).map((item) =>
      loadTemplateById(item.id, includeInactiveContent),
    ),
  );
  if (includeInactive || includeInactiveContent) return loaded;
  return loaded.filter(item => item.sections.some(section =>
    section.is_active && item.questions.some(question => question.is_active && question.section_id === section.id),
  ));
}

export const listAvailableSystemTemplates = listAvailableTemplates;

export function createSnapshotStructure(
  type: Consultation["consultation_type"],
  sections: ConsultationTemplateSection[],
  questions: ConsultationTemplateQuestion[],
): ConsultationSnapshotStructure {
  return structuredClone({
    consultation_type: type,
    sections: sections
      .filter((s) => s.is_active)
      .sort((a, b) => a.display_order - b.display_order)
      .map((section) => ({
        section_key: section.section_key,
        title: section.title,
        description: section.description,
        questions: questions
          .filter((q) => q.section_id === section.id && q.is_active)
          .sort((a, b) => a.display_order - b.display_order)
          .map((q) => ({
            question_key: q.question_key,
            label: q.label,
            help_text: q.help_text,
            question_type: q.question_type,
            response_area: q.response_area,
            is_required: q.is_required,
            configuration: q.configuration,
            visibility_condition: q.visibility_condition,
          })),
      })),
  });
}

export async function beginConsultation(
  patientId: string,
  type: Consultation["consultation_type"],
): Promise<Consultation> {
  const { data, error } = await supabase
    .rpc("start_consultation_draft", {
      target_patient: patientId,
      requested_type: type,
    })
    .single();
  fail(error, "No pudimos iniciar la consulta.");
  return data as Consultation;
}

export async function linkConsultationToAppointment(
  consultationId: string,
  appointmentId: string,
): Promise<Consultation> {
  const { data, error } = await supabase.rpc("link_consultation_to_appointment", {
    p_consultation_id: consultationId,
    p_appointment_id: appointmentId,
  });
  if (error?.code === "23505") throw new Error("Esta cita ya está vinculada a otra consulta.");
  if (error?.code === "23514") throw new Error("La cita y la consulta no corresponden al mismo paciente, o ya están vinculadas a otro registro.");
  fail(error, "No pudimos vincular la consulta con la cita.");
  return data as Consultation;
}

export async function unlinkConsultationFromAppointment(
  consultationId: string,
  appointmentId: string,
): Promise<void> {
  const { error } = await supabase.rpc("unlink_consultation_from_appointment", {
    p_consultation_id: consultationId,
    p_appointment_id: appointmentId,
  });
  if (error?.message === "consultation_appointment_changed") {
    throw new Error("La vinculación cambió en otra ventana. Cierra este aviso, actualiza la agenda y vuelve a intentarlo.");
  }
  if (error?.code === "42501" && !accessMessages[error.message]) {
    throw new Error("No tienes permiso para desvincular esta consulta o la cita ya no está disponible.");
  }
  fail(error, "No pudimos desvincular la consulta. Vuelve a intentarlo.");
}

export async function updateConsultationDate(
  consultationId: string,
  date: string,
  timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone,
): Promise<Consultation> {
  const today = new Intl.DateTimeFormat("en-CA", { timeZone }).format(new Date());
  const parsedDate = new Date(`${date}T00:00:00.000Z`);
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
    Number.isNaN(parsedDate.getTime()) ||
    parsedDate.toISOString().slice(0, 10) !== date ||
    date > today
  ) {
    throw new Error("Selecciona una fecha válida que no sea futura.");
  }
  const { data, error } = await supabase
    .from("consultations")
    .update({ consultation_date: `${date}T12:00:00.000Z` })
    .eq("id", consultationId)
    .eq("status", "draft")
    .select("*")
    .single();
  fail(error, "No pudimos actualizar la fecha de consulta.");
  return data as Consultation;
}

export async function getSnapshot(
  consultationId: string,
): Promise<ConsultationSnapshot | null> {
  const { data, error } = await supabase
    .from("consultation_snapshots")
    .select("*")
    .eq("consultation_id", consultationId)
    .order("revision", { ascending: false })
    .limit(1)
    .maybeSingle();
  fail(error);
  return data as ConsultationSnapshot | null;
}

export async function listSnapshots(
  consultationId: string,
): Promise<ConsultationSnapshot[]> {
  const { data, error } = await supabase
    .from("consultation_snapshots")
    .select("*")
    .eq("consultation_id", consultationId)
    .order("revision", { ascending: false });
  fail(error);
  return (data ?? []) as ConsultationSnapshot[];
}

export async function adoptTemplate(
  consultation: Consultation,
  loaded: LoadedTemplate,
  expectedRevision: number,
): Promise<ConsultationSnapshot> {
  const { data, error } = await supabase
    .rpc("adopt_consultation_template", {
      target_consultation: consultation.id,
      target_template: loaded.template.id,
      expected_revision: expectedRevision,
    })
    .single();
  fail(
    error,
    "No pudimos cambiar de versión. El borrador anterior sigue intacto.",
  );
  return data as ConsultationSnapshot;
}

export async function ensureSnapshot(
  consultation: Consultation,
  loaded: LoadedTemplate,
): Promise<ConsultationSnapshot> {
  const existing = await getSnapshot(consultation.id);
  if (existing) return existing;
  try {
    return await adoptTemplate(consultation, loaded, 0);
  } catch (cause) {
    const concurrent = await getSnapshot(consultation.id);
    if (concurrent) return concurrent;
    throw cause;
  }
}

export async function prepareConsultationWorkflow(snapshot: ConsultationSnapshot): Promise<ConsultationSnapshot> {
  const { data, error } = await supabase.rpc('prepare_consultation_workflow', {
    p_consultation: snapshot.consultation_id,
    p_revision: snapshot.revision,
  }).single();
  fail(error, 'No pudimos preparar los pasos de esta consulta. Tus respuestas se conservan.');
  return data as ConsultationSnapshot;
}

export async function listAnswers(
  consultationId: string,
  revision?: number,
): Promise<ConsultationAnswer[]> {
  const selectedRevision =
    revision ?? (await getSnapshot(consultationId))?.revision;
  if (!selectedRevision) return [];
  const { data, error } = await supabase
    .from("consultation_answers")
    .select("*")
    .eq("consultation_id", consultationId)
    .eq("revision", selectedRevision);
  fail(error);
  return (data ?? []) as ConsultationAnswer[];
}

/** Load patient-facing agreements from the latest finalized revision of one consultation. */
export async function loadPatientAgreements(
  patientId: string,
  consultationId: string,
): Promise<{ revision: number; text: string }> {
  const consultation = await supabase
    .from("consultations")
    .select("id,completed_at")
    .eq("id", consultationId)
    .eq("patient_id", patientId)
    .eq("status", "completed")
    .is("deleted_at", null)
    .maybeSingle();
  fail(consultation.error, "No pudimos revisar el estado de la consulta.");
  if (!consultation.data) throw new Error("La consulta ya no está finalizada.");

  let snapshotQuery = supabase
    .from("consultation_snapshots")
    .select("revision,structure")
    .eq("consultation_id", consultationId)
    .eq("patient_id", patientId);
  if (consultation.data.completed_at) snapshotQuery = snapshotQuery.lte("created_at", consultation.data.completed_at);
  const snapshot = await snapshotQuery
    .order("revision", { ascending: false })
    .limit(1)
    .maybeSingle();
  fail(snapshot.error, "No pudimos cargar la revisión de la consulta.");
  if (!snapshot.data) throw new Error("La consulta no tiene una revisión disponible.");

  const answers = await supabase
    .from("consultation_answers")
    .select("question_key,value")
    .eq("consultation_id", consultationId)
    .eq("patient_id", patientId)
    .eq("revision", snapshot.data.revision)
    .in("question_key", patientInstructionSourceKeys(snapshot.data.structure));
  fail(answers.error, "No pudimos cargar las indicaciones de la consulta.");

  const values = Object.fromEntries((answers.data ?? []).map(answer => [answer.question_key, answer.value]));
  const text = patientInstructionText(values, snapshot.data.structure);
  return { revision: snapshot.data.revision, text };
}

export async function saveAnswers(
  consultation: Consultation,
  snapshot: ConsultationSnapshot,
  values: Record<string, unknown>,
): Promise<void> {
  const { error } = await supabase.rpc("save_consultation_responses", {
    target_consultation: consultation.id,
    expected_revision: snapshot.revision,
    responses: values,
  });
  fail(error);
}

export async function syncConsultationAnswers(consultationId:string, revision:number, request:AnswerWrite|undefined, signal:AbortSignal):Promise<AnswerState> {
  const {data,error}=await supabase.rpc('sync_consultation_answers',{
    p_consultation:consultationId,p_revision:revision,
    ...(request?{p_version:request.version,p_changes:request.changes,p_request:request.requestId}:{}),
  }).abortSignal(signal);
  if(error?.message==='consultation_revision_changed') throw new Error('El cuestionario cambió. Conservamos tus cambios en esta pestaña; revisa la consulta antes de volver a guardar.');
  if(error?.message==='consultation_not_editable') throw new Error('La consulta ya no es editable. Tus cambios siguen en esta pestaña para revisión.');
  fail(error);
  if(!data || !Number.isSafeInteger(data.version) || data.version<0 || !data.answers || typeof data.answers!=='object' || Array.isArray(data.answers)) throw new AnswerSaveError('unavailable','No pudimos confirmar el guardado. Tus cambios siguen pendientes.');
  return data as AnswerState;
}

export async function finishConsultation(
  consultationId: string,
  summary: string | null,
): Promise<Consultation> {
  const { data, error } = await supabase
    .from("consultations")
    .update({
      status: "completed",
      summary: summary?.trim().slice(0, 4000) || null,
      completed_at: new Date().toISOString(),
    })
    .eq("id", consultationId)
    .eq("status", "draft")
    .select("*")
    .single();
  fail(error, "No pudimos finalizar la consulta.");
  return data as Consultation;
}

export async function reopenConsultationForEdit(
  consultationId: string,
): Promise<Consultation> {
  const { data, error } = await supabase
    .rpc("reopen_consultation_for_edit", {
      target_consultation: consultationId,
    })
    .single();
  fail(error, "No pudimos reabrir esta consulta para editarla.");
  return data as Consultation;
}

export async function deleteConsultationRecord(
  consultationId: string,
): Promise<void> {
  const { error } = await supabase.rpc("delete_consultation_record", {
    target_consultation: consultationId,
  });
  fail(error, "No pudimos eliminar la consulta.");
}

export async function discardConsultationDraft(consultationId: string): Promise<void> {
  const { error } = await supabase.rpc("discard_consultation_draft", { p_consultation: consultationId });
  if (error?.message === "consultation_history_protected") throw new Error("Esta consulta tiene antecedentes clínicos conservados. Guarda el borrador para continuar; su historial está protegido.");
  if (error?.message === "consultation_plan_linked" || error?.code === "23503") throw new Error("Esta consulta tiene un plan u otro registro vinculado. Guarda el borrador y revisa esos vínculos antes de eliminarla.");
  fail(error, "No pudimos eliminar el borrador. Tu consulta sigue disponible; vuelve a intentarlo.");
}

export async function renameConsultation(
  consultation: Consultation,
  name: string,
): Promise<Consultation> {
  const trimmed = name.trim();
  if (Array.from(trimmed).length > 120) throw new Error("El nombre puede tener hasta 120 caracteres.");
  const { data, error } = await supabase.rpc("rename_consultation", {
    target_consultation: consultation.id,
    requested_name: trimmed || null,
    expected_name: consultation.display_name ?? null,
  }).single();
  if (error?.message === "consultation_name_conflict") {
    throw new Error("El nombre cambió en otra ventana. Cierra este diálogo y recarga antes de renombrar.");
  }
  if (error?.code === "42501") {
    throw new Error("No tienes permiso para cambiar el nombre de esta consulta.");
  }
  fail(error, "No pudimos cambiar el nombre. Vuelve a intentarlo.");
  return { ...(data as Consultation), display_sequence_number: consultation.display_sequence_number };
}

export const listTemplate = (type: Consultation["consultation_type"]) =>
  loadActiveTemplate(type, true);

export async function createBlankTemplate(
  type: Consultation["consultation_type"],
  templateKey: string,
  sourceTemplateId: string | null = null,
): Promise<LoadedTemplate> {
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  fail(authError);
  if (!user) throw new Error("Inicia sesión para crear una entrevista.");
  const { data, error } = await supabase.from("consultation_templates").insert({
    professional_id: user.id,
    template_key: templateKey,
    name: type === "initial" ? "Nueva entrevista inicial" : "Nueva entrevista de seguimiento",
    consultation_type: type,
    version: 1,
    source_template_id: sourceTemplateId,
    is_system: false,
    is_default: false,
    is_active: true,
  }).select("*").single();
  fail(error, "No pudimos crear la entrevista.");
  return { template: data as ConsultationTemplate, sections: [], questions: [] };
}

export async function createPersonalTemplateCopy(
  source: LoadedTemplate,
  templateKey: string,
): Promise<LoadedTemplate> {
  const { data, error } = await supabase
    .rpc("copy_consultation_template", {
      source_id: source.template.id,
      new_key: templateKey,
    })
    .single();
  fail(
    error,
    "No pudimos crear la copia. Tu plantilla previa sigue disponible.",
  );
  return loadTemplateById((data as ConsultationTemplate).id, true);
}

export async function saveTemplate(
  loaded: LoadedTemplate,
  prenatalOptionalMeasurements?: ConsultationTemplate["prenatal_optional_measurements"],
): Promise<LoadedTemplate> {
  const { error } = await supabase.rpc("save_consultation_template_details", {
    target_template: loaded.template.id,
    expected_updated_at: loaded.template.updated_at,
    template_data: {
      name: loaded.template.name.trim(),
      description: loaded.template.description?.trim() || null,
      estimated_duration_minutes:
        loaded.template.estimated_duration_minutes,
      display_order: loaded.template.display_order,
      ...(prenatalOptionalMeasurements !== undefined && {
        prenatal_optional_measurements: prenatalOptionalMeasurements,
      }),
    },
    section_data: loaded.sections,
    question_data: loaded.questions,
  });
  fail(
    error,
    "No pudimos guardar la plantilla. Revisa los títulos y las opciones; tus cambios siguen en pantalla.",
  );
  return loadTemplateById(loaded.template.id, true);
}

export async function setDefaultTemplate(templateId: string): Promise<void> {
  const { error } = await supabase.rpc("set_consultation_template_default", {
    target_template: templateId,
  });
  fail(error, "No pudimos establecer la plantilla predeterminada.");
}

export async function archiveTemplate(templateId: string): Promise<void> {
  const { error } = await supabase
    .from("consultation_templates")
    .update({ is_active: false, is_default: false })
    .eq("id", templateId)
    .eq("is_system", false);
  fail(error, "No pudimos archivar la plantilla.");
}

export async function restoreTemplate(templateId: string): Promise<void> {
  const { error } = await supabase
    .from("consultation_templates")
    .update({ is_active: true })
    .eq("id", templateId)
    .eq("is_system", false);
  fail(error, "No pudimos reactivar la plantilla.");
}

export async function deleteTemplate(templateId: string): Promise<void> {
  const { error } = await supabase
    .from("consultation_templates")
    .delete()
    .eq("id", templateId)
    .eq("is_system", false);
  fail(error, "No pudimos eliminar la plantilla.");
}

export async function restoreSystemTemplate(
  type: Consultation["consultation_type"],
): Promise<void> {
  const { error } = await supabase
    .from("consultation_templates")
    .update({ is_default: false })
    .eq("consultation_type", type)
    .eq("is_system", false)
    .eq("is_default", true);
  fail(error, "No pudimos elegir la plantilla predeterminada.");
}
