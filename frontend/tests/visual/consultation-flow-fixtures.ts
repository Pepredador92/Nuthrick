import { resolveMeasurementProfile } from "../../src/features/consultations/measurementProfiles";
import type { LoadedTemplate } from "../../src/services/consultations";
import { listAvailableTemplates as interviewPreviewCatalog } from './template-editor-fixtures';
// Offline fixture for the actual consultation screen. No real patient data or AI calls.
import {
  composeObjective,
  type ObjectivePlan,
} from "../../../supabase/functions/_shared/objectives";
import {
  clinicalObjective as previewObjective,
  reviewFacts,
  runAIRequest as previewAIRequest,
  supabase as previewSupabase,
} from "./clinical-copilot-fixtures";
import { initialInterview } from "../../src/features/consultations/interviewTemplate";
import type { AnswerWrite } from "../../src/features/consultations/answerAutosave";
import type { PatientNote } from "../../src/types/domain";
import { withWorkflowSections } from "../../src/features/consultations/consultationWorkflow";
export * from "../../src/services/consultations";
export * from "../../src/services/patients";
export * from "./clinical-copilot-fixtures";
export { reviewClinicalAIBatch } from "../../src/services/ai";
const params = new URLSearchParams(location.search);
const startsFromPatient = params.has("patient");
const demoProfile = params.get("profile") ?? (params.has("pediatric") ? "pediatric" : params.has("composition") ? "weight" : null);
const pediatricDemo = demoProfile === "pediatric";
const followUp = params.has("follow-up");
const consultation = {
  id: "demo",
  patient_id: "patient",
  professional_id: "owner",
  consultation_type: followUp ? "follow_up" : "initial",
  status: "draft",
  consultation_date: "2026-10-12T12:00:00Z",
  sequence_number: 0,
};
const catalog = await interviewPreviewCatalog(consultation.consultation_type) as unknown as LoadedTemplate[];
const profileTemplate = demoProfile ? catalog.find(({ template }) =>
  resolveMeasurementProfile(template.template_key, template.name) === demoProfile ||
  template.template_key === `system_catalog_${demoProfile}_${consultation.consultation_type}`
) : undefined;

function snapshotStructure(chosen: LoadedTemplate) {
  return withWorkflowSections({
    consultation_type: chosen.template.consultation_type,
    sections: chosen.sections.map(section => ({
      ...section,
      questions: chosen.questions.filter(question => question.section_id === section.id),
    })),
  });
}
const snapshot = {
  id: "snapshot",
  consultation_id: "demo",
  patient_id: "patient",
  revision: 1,
  template_id: profileTemplate?.template.id ?? "template",
  template_version: profileTemplate?.template.version ?? 3,
  template_name: profileTemplate?.template.name ?? (followUp ? "Entrevista de seguimiento" : "Entrevista inicial"),
  structure: profileTemplate ? snapshotStructure(profileTemplate) : withWorkflowSections(
    followUp
      ? {
        consultation_type: "follow_up",
        sections: [{
          section_key: "progress",
          title: "Cambios desde la última consulta",
          questions: [{
            question_key: "changes_since_last",
            label: "¿Qué ha cambiado?",
            question_type: "long_text",
            response_area: "patient_reported",
            is_required: false,
            configuration: {},
          }],
        }],
      }
      : initialInterview,
  ),
};
const template = {
  template: {
    id: "template",
    name: snapshot.template_name,
    version: 3,
    consultation_type: consultation.consultation_type,
    is_system: true,
  },
  sections: [],
  questions: [],
};
export const getPatient = async () => ({
  id: "patient",
  full_name: pediatricDemo ? "Paciente pediátrico de demostración" : "Paciente de demostración",
  ...(pediatricDemo ? { birth_date: "2025-06-12" } : {}),
  timezone: "America/Mexico_City",
});
const demoNotes: PatientNote[] = [];
export const listPatientNotes = async (patientId: string, consultationId?: string) =>
  demoNotes.filter(note => note.patient_id === patientId && (!consultationId || note.consultation_id === consultationId));
export const createPatientNote = async (patientId: string, content: string, consultationId?: string | null) => {
  const now = new Date().toISOString();
  const note: PatientNote = {
    id: crypto.randomUUID(), professional_id: "owner", patient_id: patientId, consultation_id: consultationId ?? null,
    content: content.trim(), created_at: now, updated_at: now, deleted_at: null,
  };
  demoNotes.unshift(note);
  return note;
};
export const updatePatientNote = async (id: string, content: string) => {
  const index = demoNotes.findIndex(note => note.id === id);
  if (index < 0) throw new Error("La nota ya no está disponible.");
  const updated = { ...demoNotes[index], content: content.trim(), updated_at: new Date().toISOString() };
  demoNotes[index] = updated;
  return updated;
};
export const deletePatientNote = async (id: string) => {
  const index = demoNotes.findIndex(note => note.id === id);
  if (index >= 0) demoNotes.splice(index, 1);
};
let discarded = false;
let previewConsultation = consultation;
const designPreview = location.search.includes("clinical-design");
const pesParts = {
  pes_problem: "Patrón de comidas inconsistente",
  pes_etiology:
    "Dificultad para organizar las comidas durante la jornada laboral",
  pes_evidence: "Omisión de la comida referida en los días de trabajo",
  pes_statement:
    "Patrón de comidas inconsistente relacionado con dificultad para organizar las comidas durante la jornada laboral, evidenciado por omisión de la comida referida en los días de trabajo.",
};
const previewPlan: ObjectivePlan = {
  version: 1,
  pesApprovedAt: "2026-10-19T12:00:00Z",
  goals: [{
    outcome: "Organizar las comidas durante la jornada laboral",
    etiology: pesParts.pes_etiology,
    sign: pesParts.pes_evidence,
    indicator: "Comidas realizadas durante los días laborales",
    baseline: "La persona refiere omitir la comida durante su jornada",
    target: "",
    timeframe: "",
    monitoring: "Registro de comidas para revisar en seguimiento",
    feasibility: "",
    agreement: "pending",
  }],
};
const objectiveKey = followUp ? "next_objectives" : "treatment_objective";
const seededAnswers = {
  main_reason: "Mejorar hábitos",
  expectations: ["Organizar comidas"],
  interview_notes:
    "La persona desea encontrar opciones compatibles con su horario laboral. Datos ficticios de demostración.",
  ...pesParts,
  [objectiveKey]: composeObjective(previewPlan.goals[0]),
};
if (designPreview && !localStorage.getItem("qa-design-seeded")) {
  localStorage.setItem(
    "qa-clinical-records",
    JSON.stringify({
      pes: {
        approved_at: previewPlan.pesApprovedAt,
        problem: pesParts.pes_problem,
        etiology: pesParts.pes_etiology,
        signsSymptoms: [pesParts.pes_evidence],
        pesStatement: pesParts.pes_statement,
      },
      recall: {
        narrative: "Desayuno y comida de demostración.",
        approved_at: "2026-10-19T11:50:00Z",
        method: "ai_estimate",
        items: [],
        estimate: {
          confidence: "low",
          assumptions: ["Porciones de demostración."],
          uncertainties: [],
          meals: [{
            mealLabel: "Desayuno",
            description: "Ejemplo de un desayuno registrado.",
            energy_kcal: 500,
            protein_g: 20,
            carbohydrate_g: 60,
            fat_g: 20,
          }],
        },
      },
    }),
  );
  localStorage.setItem(
    "qa-objective-plans",
    JSON.stringify({ [objectiveKey]: previewPlan }),
  );
  localStorage.setItem("qa-pes-parts", JSON.stringify(seededAnswers));
  localStorage.setItem("qa-design-answers", JSON.stringify(seededAnswers));
  localStorage.setItem("qa-design-seeded", "true");
}
let answers: Record<string, unknown> = designPreview
  ? JSON.parse(
    localStorage.getItem("qa-design-answers") || JSON.stringify(seededAnswers),
  )
  : pediatricDemo ? { stage: "Lactante mayor · 6–23 meses" } : {};
export async function clinicalObjective(
  ...args: Parameters<typeof previewObjective>
) {
  const workspace = await previewObjective(...args);
  return { ...workspace, facts: [...workspace.facts, ...reviewFacts] };
}
export const listConsultations = async () => discarded || startsFromPatient ? [] : [consultation];
export const discardConsultationDraft = async () => {
  discarded = true;
  answers = {};
};
export const beginConsultation = async (_patientId: string, type: "initial" | "follow_up") => {
  discarded = false;
  previewConsultation = { ...consultation, consultation_type: type };
  return previewConsultation;
};
export const updateConsultationDate = async (_id: string, date: string) => ({
  ...previewConsultation,
  consultation_date: date + "T12:00:00Z",
});
export const loadActiveTemplate = async () => template;
export const ensureSnapshot = async (_consultation: unknown, chosen: import("../../src/services/consultations").LoadedTemplate) => startsFromPatient ? {
  ...snapshot,
  template_id: chosen.template.id,
  template_version: chosen.template.version ?? 1,
  template_name: chosen.template.name,
  structure: snapshotStructure(chosen),
} : snapshot;
export const listAvailableTemplates = async (type: string) => startsFromPatient ? interviewPreviewCatalog(type) : [template];
export const getSnapshot = async () => startsFromPatient ? null : snapshot;
export const prepareConsultationWorkflow = async (value = snapshot) => value;
export const loadTemplateById = async (id: string) => {
  const available = await interviewPreviewCatalog(previewConsultation.consultation_type);
  return available.find(item => item.template.id === id) ?? template;
};
export const loadSystemTemplate = async () => template;
export const saveAnswers = async (
  _consultation: unknown,
  _snapshot: unknown,
  values: Record<string, unknown>,
) => {
  answers = structuredClone(values);
};
export const listAnswers = async () =>
  Object.entries(answers).map(([question_key, value]) => ({
    question_key,
    value,
  }));
export const useAccess = () => ({ data: null });

let workingDraft = { version: 0, answers: {} as Record<string, unknown> };
export const supabase = {
  ...previewSupabase,
  rpc(name: string, args: { p_version?: number; p_changes?: Record<string, unknown> }) {
    if (name === "sync_consultation_drafts" && args.p_version === workingDraft.version && args.p_changes) {
      workingDraft = { version: workingDraft.version + 1, answers: { ...workingDraft.answers, ...args.p_changes } };
    }
    const request = Promise.resolve(name === "sync_consultation_drafts"
      ? { data: structuredClone(workingDraft), error: null }
      : { data: null, error: { message: "Operación no disponible en la demostración." } });
    return Object.assign(request, { abortSignal: () => request });
  },
};

let answerVersion = 0;
export const syncConsultationAnswers = async (
  _id: string,
  _revision: number,
  request?: AnswerWrite,
) => {
  if (request) {
    if (request.version !== answerVersion) {
      return {
        version: answerVersion,
        answers: structuredClone(answers),
        conflict: true,
      };
    }
    answers = { ...answers, ...structuredClone(request.changes) };
    if (designPreview) {
      localStorage.setItem("qa-design-answers", JSON.stringify(answers));
    }
    answerVersion += 1;
    localStorage.setItem("qa-pes-parts", JSON.stringify(answers));
    const goal = answers.treatment_objective ?? answers.next_objectives ??
      answers.objectives;
    localStorage.setItem("qa-goal-text", typeof goal === "string" ? goal : "");
  }
  return { version: answerVersion, answers: structuredClone(answers) };
};

// Rich objective proposals for the compact-list and modal review walkthrough.
export async function runAIRequest(
  request: Parameters<typeof previewAIRequest>[0],
) {
  if (designPreview && request.feature === "patient_instructions") return {
    generationId: crypto.randomUUID(), status: "succeeded", replay: false,
    output: { instructions: [
      { text: "Prepara la colación acordada antes de salir. Si tu horario cambia, registra qué alternativa te resultó práctica para conversarlo en la próxima consulta.", evidence: [{ source: "Objetivos aprobados", finding: "Organizar los momentos de comida durante la jornada laboral." }] },
      { text: "Lleva el registro que acordamos y anota qué momento del día fue más difícil de organizar. Revisaremos juntos las barreras en la próxima consulta.", evidence: [{ source: "Estrategia aprobada", finding: "Registrar el avance y conversar las barreras con el profesional." }] },
    ] },
  };
  if (!designPreview || request.feature !== "consultation_support") {
    return previewAIRequest(request);
  }
  const goals = [
    {
      outcome: "Organizar las comidas durante la jornada laboral",
      target:
        "Registrar las comidas de cuatro días para identificar el momento más difícil de organizar",
    },
    {
      outcome: "Reconocer qué facilita la organización de las comidas",
      target: "Identificar una alternativa práctica y revisarla con la persona",
    },
  ];
  return {
    generationId: crypto.randomUUID(),
    status: "succeeded",
    replay: false,
    output: {
      objectives: goals.map((goal) => ({
        goal: {
          ...previewPlan.goals[0],
          ...goal,
          textStyle: "patient_v1",
          targetOrigin: "proposed",
          timeframeOrigin: "proposed",
          timeframe: "Revisar el registro en la próxima consulta",
          feasibility: "Conversar las opciones que encajen con su horario",
          agreement: "pending",
        },
        evidence: [{
          source: "PES aprobado · Causa",
          finding: pesParts.pes_etiology,
        }, {
          source: "Entrevista · Expectativas",
          finding: "Organizar las comidas durante la jornada laboral",
        }],
        references: [{
          title: "Referencia de demostración",
          url: "https://www.eatrightpro.org/practice/nutrition-care-process",
        }],
      })),
    },
  };
}

export const canonicalSystemTemplateKeys = { initial: "system_initial_v2", follow_up: "system_follow_up_v1" } as const;
