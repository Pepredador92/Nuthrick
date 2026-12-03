import { downloadBlob, imageData, type ProfessionalDocumentInfo } from "@/src/features/consultations/exportText";
import { consultationLabel, formatPatientDate } from "@/src/features/patients/patientUtils";
import { getProfessionalDocumentInfo } from "@/src/services/professionalDocuments";
import type { Patient } from "@/src/types/domain";
import { pdfFooters, pdfLayout } from "../../../../supabase/functions/agenda/pdf-layout";
import type { PdfDesign } from "../../../../supabase/functions/agenda/document-design";
import type { DocumentField } from "../../../../supabase/functions/agenda/document-layout";
import { goalStatuses, strategyStatuses, type ProgressDocument, type ProgressReview, type ProgressSource } from "./clinicalProgress";
import { prenatalExportLines, type PrenatalExport } from "@/src/features/evolution/prenatalEvolution";
import { drawPrenatalEvolution } from "@/src/features/evolution/prenatalEvolutionPdf";

type ExportPatient = Pick<Patient, "full_name" | "professional_id">;
type ProgressField = DocumentField & { compact?: boolean };

const title = "Progreso del paciente";
const confidential = "Documento privado · Información clínica confidencial";

function progressContent(patient: ExportPatient, source: ProgressSource, review: ProgressReview | null, document: ProgressDocument) {
  const details = [
    { label: "Paciente", value: patient.full_name },
    { label: "Consulta de origen", value: `${consultationLabel(source)} · ${formatPatientDate(source.consultation_date)}` },
    { label: "Versión", value: review ? `Revisión ${review.version} · ${formatPatientDate(review.recorded_at)}` : "Acuerdos originales" },
    ...(review?.review_consultation_date ? [{ label: "Consulta de seguimiento", value: formatPatientDate(review.review_consultation_date) }] : []),
  ];
  const sections = [
    {
      title: "Objetivos acordados",
      cards: document.goals.map((goal, index) => ({
        title: `Objetivo ${index + 1}`,
        fields: [
          { value: goal.text },
          { label: "Avance", value: goalStatuses[goal.assessment.status], compact: true },
          { label: "Resultado observado", value: goal.assessment.result, compact: !goal.assessment.result.includes("\n") && goal.assessment.result.length <= 80 },
          { label: "Nota de seguimiento", value: goal.assessment.note },
          { label: "Última revisión", value: goal.assessment.date ? formatPatientDate(goal.assessment.date) : "" },
        ] satisfies ProgressField[],
      })),
    },
    {
      title: "Estrategias acordadas",
      cards: document.strategies.map((strategy, index) => ({
        title: `Estrategia ${index + 1}`,
        fields: [
          { value: strategy.text },
          { label: "Objetivos vinculados", value: document.goals.flatMap((goal, i) => strategy.goalIds.includes(goal.id) ? [`Objetivo ${i + 1}`] : []).join(", "), compact: true },
          { label: "¿Se aplicó?", value: strategyStatuses[strategy.assessment.status], compact: true },
          { label: "Última revisión", value: strategy.assessment.date ? formatPatientDate(strategy.assessment.date) : "" },
        ] satisfies ProgressField[],
      })),
    },
    {
      title: "Indicaciones de la consulta",
      cards: document.instructions.trim() ? [{ title: "Indicaciones acordadas", fields: [{ value: document.instructions }] as ProgressField[] }] : [],
    },
  ];
  return { details, sections };
}

export async function buildProgressPdf(patient: ExportPatient, source: ProgressSource, review: ProgressReview | null, document: ProgressDocument, professional: ProfessionalDocumentInfo, design: PdfDesign, prenatal?: PrenatalExport) {
  const { jsPDF } = await import("jspdf");
  const pdf = new jsPDF({ unit: "mm", format: "a4" });
  const logo = professional.logoUrl ? await imageData(professional.logoUrl) : null;
  const { details, sections } = progressContent(patient, source, review, document);
  const layout = pdfLayout(pdf, professional, logo, design, { title, continuation: patient.full_name, contacts: true });
  layout.section(title);
  layout.card("Datos del seguimiento", details.map((field) => ({ ...field, inlineLabel: true })), { tone: "blue", columns: 2, spaceAfter: 3 });
  const cardOptions = { spaceAfter: 2 };
  for (const section of sections) {
    if (!section.cards.length) continue;
    const singleBlock = section.title === "Indicaciones de la consulta" && section.cards.length === 1;
    layout.topic(section.title);
    for (const card of section.cards) {
      const [description, ...metadata] = card.fields;
      const summaries = metadata.filter(({ value }) => value.trim());
      // Keep the agreements together and put short labels on the same line.
      const summary = [
        summaries.filter((field) => "compact" in field && field.compact)
          .map(({ label, value }) => `${label}: ${value}`).join(" · "),
        ...summaries.filter((field) => !("compact" in field && field.compact))
          .map(({ label, value }) => `${label}: ${value}`),
      ].filter(Boolean).join("\n");
      const fields = [{ value: [description.value, summary].filter((value) => value.trim()).join("\n") }];
      layout.card(card.title, fields, { ...cardOptions, flow: singleBlock });
    }
  }
  drawPrenatalEvolution(layout, prenatal);
  pdfFooters(pdf, design, confidential);
  return pdf;
}

export function progressTextExport(patient: ExportPatient, source: ProgressSource, review: ProgressReview | null, document: ProgressDocument, prenatal?: PrenatalExport) {
  const { details, sections } = progressContent(patient, source, review, document);
  const fieldLine = ({ label, value }: DocumentField) => label ? `${label}: ${value}` : value;
  const prenatalLines = prenatalExportLines(prenatal);
  return [
    title, "", ...details.map(fieldLine),
    ...sections.filter(section => section.cards.length).flatMap(section => ["", section.title,
      ...section.cards.flatMap(card => ["", card.title, ...card.fields.filter(field => field.value.trim()).map(fieldLine)]),
    ]),
    ...(prenatalLines.length ? ["", "Evolución prenatal", ...prenatalLines] : []),
    "", confidential, "",
  ].join("\n");
}

function filename(source: ProgressSource, review: ProgressReview | null, extension: string) {
  return `progreso-${source.consultation_date.slice(0, 10)}-${review ? `revision-${review.version}` : "original"}.${extension}`;
}

export async function downloadProgressPdf(patient: ExportPatient, source: ProgressSource, review: ProgressReview | null, document: ProgressDocument, design: PdfDesign, prenatal?: PrenatalExport) {
  const professional = await getProfessionalDocumentInfo(patient.professional_id);
  const pdf = await buildProgressPdf(patient, source, review, document, professional, design, prenatal);
  downloadBlob(filename(source, review, "pdf"), pdf.output("blob"));
}

export function downloadProgressText(patient: ExportPatient, source: ProgressSource, review: ProgressReview | null, document: ProgressDocument, prenatal?: PrenatalExport) {
  const text = progressTextExport(patient, source, review, document, prenatal);
  downloadBlob(filename(source, review, "txt"), new Blob([text], { type: "text/plain;charset=utf-8" }));
}
