import { downloadBlob, imageData, type ProfessionalDocumentInfo } from "@/src/features/consultations/exportText";
import { formatPatientDate } from "@/src/features/patients/patientUtils";
import { getProfessionalDocumentInfo } from "@/src/services/professionalDocuments";
import type { PatientSupplementation } from "@/src/services/patientSupplementation";
import type { Patient } from "@/src/types/domain";
import { pdfFooters, pdfLayout } from "../../../../supabase/functions/agenda/pdf-layout";
import type { PdfDesign } from "../../../../supabase/functions/agenda/document-design";
import { patientSupplements } from "../../../../supabase/functions/_shared/supplements";

const supplementTitle = "Indicaciones de suplementación";
const instructionsTitle = "Indicaciones para el paciente";
export type PatientCareInstructions = { consultationId: string; consultation: string; text: string };

function documentTitle(record?: PatientSupplementation, instructions?: PatientCareInstructions) {
  if (record && instructions) return "Suplementación e indicaciones";
  return record ? supplementTitle : instructionsTitle;
}

function filename(record: PatientSupplementation | undefined, instructions: PatientCareInstructions | undefined, format: "txt" | "pdf") {
  const topic = record && instructions ? "suplementacion-e-indicaciones" : record ? "suplementacion" : "indicaciones";
  return `nuthrick-${topic}-${(record?.id ?? instructions?.consultationId ?? "paciente").slice(0, 8)}.${format}`;
}

function supplementationContent(patient: Pick<Patient, "full_name">, record: PatientSupplementation, consultation?: string) {
  const details = [
    { label: "Paciente", value: patient.full_name },
    { label: "Fecha de indicación", value: formatPatientDate(record.updated_at) },
    ...(consultation ? [{ label: "Consulta vinculada", value: consultation }] : []),
  ];
  const products = patientSupplements(record.items).map(item => ({
    name: item.name,
    presentation: [item.brand, item.presentation].filter(Boolean).join(" · "),
    directions: item.instructions.startsWith(item.quantity + ".")
      ? item.instructions : [item.quantity, item.instructions].filter(Boolean).join("\n"),
  }));
  return { details, products };
}

export function supplementationTextExport(
  patient: Pick<Patient, "full_name">, record?: PatientSupplementation, consultation?: string, instructions?: PatientCareInstructions,
): string {
  const content = record && supplementationContent(patient, record, consultation);
  return [
    `Nuthrick · ${documentTitle(record, instructions)}`,
    "",
    ...(content ? [
      ...(instructions ? [supplementTitle] : []),
      ...content.details.map(({ label, value }) => `${label}: ${value}`),
      ...content.products.flatMap(item => ["", [item.name, item.presentation, item.directions].filter(Boolean).join("\n")]),
    ] : [`Paciente: ${patient.full_name}`]),
    ...(instructions ? ["", ...(record ? [instructionsTitle] : []), `Consulta: ${instructions.consultation}`, "", instructions.text] : []),
    "",
  ].join("\n");
}

export function downloadSupplementationText(
  patient: Pick<Patient, "full_name">, record?: PatientSupplementation, consultation?: string, instructions?: PatientCareInstructions,
): void {
  const text = supplementationTextExport(patient, record, consultation, instructions);
  downloadBlob(filename(record, instructions, "txt"), new Blob([text], { type: "text/plain;charset=utf-8" }));
}

export async function buildSupplementationPdf(
  patient: Pick<Patient, "full_name">, record: PatientSupplementation | undefined,
  professional: ProfessionalDocumentInfo, design: PdfDesign, consultation?: string, instructions?: PatientCareInstructions,
) {
  const { jsPDF } = await import("jspdf");
  const pdf = new jsPDF({ unit: "mm", format: "a4" });
  const logo = professional.logoUrl ? await imageData(professional.logoUrl) : null;
  const layout = pdfLayout(pdf, professional, logo, design, { title: documentTitle(record, instructions), continuation: patient.full_name, contacts: true });
  if (record) {
    const { details, products } = supplementationContent(patient, record, consultation);
    layout.topic(supplementTitle);
    layout.card("Datos de la indicación", details, { tone: "blue", columns: 2 });
    for (const item of products) {
      layout.card(item.name, [
        { value: item.presentation },
        { value: item.directions },
      ].filter(field => field.value), { tone: "mint", flow: true, spaceAfter: 3 });
    }
  }
  if (instructions) {
    layout.topic(instructionsTitle);
    layout.card(patient.full_name, [{ label: "Consulta", value: instructions.consultation }], { tone: "blue" });
    layout.card("Indicaciones acordadas", [{ value: instructions.text }], { tone: "mint", flow: true });
  }
  layout.contacts();
  pdfFooters(pdf, design, "Documento privado · Indicaciones para el paciente");
  return pdf;
}

export async function downloadSupplementationPdf(
  patient: Pick<Patient, "full_name" | "professional_id">,
  record: PatientSupplementation | undefined, design: PdfDesign, consultation?: string, instructions?: PatientCareInstructions,
) {
  const professional = await getProfessionalDocumentInfo(patient.professional_id);
  const pdf = await buildSupplementationPdf(patient, record, professional, design, consultation, instructions);
  downloadBlob(filename(record, instructions, "pdf"), pdf.output("blob"));
}
