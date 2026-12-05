import {PdfExportDialog} from "@/src/components/documents/PdfExportDialog";
import type {PdfDesign} from "@/src/components/documents/PdfDesignSelector";
import {loadConsultationDocumentData} from '@/src/services/consultationDocuments';
import { ScheduleAppointmentButton } from "@/src/components/agenda/ScheduleAppointmentButton";
import "./PatientsPage.css";
import { UpcomingAppointments } from "@/src/components/agenda/UpcomingAppointments";
import { useEffect, useState } from "react";
import type { ChangeEvent, FormEvent } from "react";
import {
  Archive,
  ArrowLeft,
  CalendarPlus,
  Check,
  Clock3,
  Edit3,
  FileDown,
  FileText,
  LoaderCircle,
  Link2,
  Plus,
  RotateCcw,
  Salad,
  ShieldCheck,
  Trash2,
  X,
} from "lucide-react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { Field, Input, Textarea } from "@/src/components/ui/FormField";
import {
  EmptyState,
  ErrorState,
  LoadingState,
  SuccessNote,
} from "@/src/components/ui/Status";
import {PublishedPlanHistory} from "@/src/components/patients/PublishedPlanHistory";
import { PatientEvolutionTable } from "@/src/components/patients/PatientEvolutionTable";
import { PatientSupplementationActions } from "@/src/components/patients/PatientSupplementationActions";
import { ClinicalProgress } from "@/src/components/patients/ClinicalProgress";
import { PatientEvolutionCharts } from "@/src/components/patients/EvolutionCharts";
import { emptyProgressReferences, type ProgressReferenceOptions } from "@/src/features/evolution/progressReferences";
import { EvolutionExportDialog } from "@/src/components/patients/EvolutionExportDialog";
import { useAuth } from "@/src/features/auth/AuthProvider";
import {
  calculateAge,
  consultationLabel,
  formatPatientDate,
  normalizePhone,
  patientInitials,
  patientStatusLabel,
  withConsultationDisplayNumbers,
} from "@/src/features/patients/patientUtils";
import {
  getSignedPatientPhotoUrl,
  uploadPatientProgressPhoto,
} from "@/src/services/media";
import {
  archivePatient,
  createPatientNote,
  deletePatientNote,
  deletePatient,
  getPatient,
  listPatientNotes,
  listProgressPhotos,
  listConsultations,
  registerProgressPhoto,
  restorePatient,
  updatePatient,
  updatePatientNote,
} from "@/src/services/patients";
import { SnapshotHistory } from "@/src/components/consultations/SnapshotHistory";
import { ConsultationNameDialog } from "@/src/components/consultations/ConsultationNameDialog";
import {
  consultationTextExport,
  downloadConsultationPdf,
  downloadConsultationText,
  type ProfessionalDocumentInfo,
} from "@/src/features/consultations/exportText";
import {
  deleteConsultationRecord,
  getSnapshot,
  listAnswers,
} from "@/src/services/consultations";
import { getProfessionalDocumentInfo } from "@/src/services/professionalDocuments";
import type {
  Consultation,
  Patient,
  PatientMeasurement,
  PatientNote,
  PatientProgressPhoto,
  QuestionnaireResponse,
  QuestionnaireSubmission,
} from "@/src/types/domain";

type HistoryTab = "timeline" | "consultations" | "plans" | "supplementation" | "notes";
type ConfirmAction =
  "archive" | "delete" | "note-delete" | "consultation-delete";

const consultationStates = {
  draft: { label: "Pendiente de cerrar", color: "border-amber-200 bg-amber-50 text-amber-900", Icon: Clock3 },
  completed: { label: "Consulta cerrada", color: "border-emerald-200 bg-emerald-50 text-emerald-800", Icon: Check },
  cancelled: { label: "Consulta cancelada", color: "border-slate-200 bg-slate-100 text-slate-700", Icon: X },
} as const;

function ConsultationStatus({ status }: { status: Consultation["status"] }) {
  const { label, color, Icon } = consultationStates[status];
  return <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1.5 text-xs font-semibold ${color}`}><Icon size={14} aria-hidden="true" />{label}</span>;
}

const countries = [
  ["+52", "México (+52)"],
  ["+1", "Estados Unidos / Canadá (+1)"],
  ["+34", "España (+34)"],
  ["+57", "Colombia (+57)"],
  ["+54", "Argentina (+54)"],
] as const;
const timezones = [
  "America/Mexico_City",
  "America/Bogota",
  "America/Santiago",
  "Europe/Madrid",
  "America/New_York",
];

function ConfirmDialog({
  action,
  patientName,
  busy,
  onCancel,
  onConfirm,
}: {
  action: ConfirmAction;
  patientName: string;
  busy: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  const note = action === "note-delete";
  const consultation = action === "consultation-delete";
  const title = note
    ? "¿Eliminar esta nota?"
    : consultation
      ? "¿Eliminar esta consulta?"
      : action === "archive"
        ? "¿Archivar este paciente?"
        : "¿Eliminar este paciente?";
  const description = note
    ? "La nota dejará de mostrarse en el historial."
    : consultation
      ? "La consulta dejará de aparecer en Consultas recientes y en el historial de consultas. Sus datos, mediciones, notas y planes se conservarán con su procedencia; los valores seguirán disponibles en Evolución."
      : action === "archive"
        ? `La ficha de ${patientName} dejará de aparecer entre los activos, pero conservará su historial.`
        : `La ficha de ${patientName} dejará de aparecer en tus listados. Su información histórica se conservará de forma segura.`;
  return (
    <div
      className="fixed inset-0 z-50 grid place-items-center bg-[#102d27]/45 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="patient-confirm-title"
    >
      <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl">
        <h2 id="patient-confirm-title" className="text-xl font-semibold">
          {title}
        </h2>
        <p className="mt-2 text-sm leading-6 text-[#74817d]">{description}</p>
        <div className="mt-6 flex justify-end gap-3">
          <button
            type="button"
            className="nuth-button-secondary"
            onClick={onCancel}
          >
            Cancelar
          </button>
          <button
            type="button"
            disabled={busy}
            className={`nuth-button ${action !== "archive" ? "!bg-[#9b493a]" : ""}`}
            onClick={onConfirm}
          >
            {busy ? (
              <LoaderCircle className="animate-spin" size={16} />
            ) : (
              <Trash2 size={16} />
            )}
            {note
              ? "Eliminar nota"
              : consultation
                ? "Eliminar consulta"
                : action === "archive"
                  ? "Archivar paciente"
                  : "Eliminar paciente"}
          </button>
        </div>
      </div>
    </div>
  );
}

// Preserved for a future dedicated consultation-detail route; the History
// modal deliberately renders only the concise overview below.
// eslint-disable-next-line @typescript-eslint/no-unused-vars
function ConsultationDetail({
  consultation,
  measurements,
  submissions,
  responses,
  onEdit,
  onExport,
  onExportPdf,
  onDelete,
}: {
  consultation: Consultation | null;
  measurements: PatientMeasurement[];
  submissions: QuestionnaireSubmission[];
  responses: Record<string, QuestionnaireResponse[]>;
  onEdit: (consultation: Consultation) => void;
  onExport: (consultation: Consultation) => void;
  onExportPdf: (consultation: Consultation) => void;
  onDelete: (consultation: Consultation) => void;
}) {
  if (!consultation)
    return (
      <EmptyState
        title="Aún no hay consultas registradas."
        description="Crea la primera consulta para comenzar el historial longitudinal."
      />
    );
  const measurement = measurements.find(
    (item) => item.consultation_id === consultation.id,
  );
  const related = submissions.filter(
    (item) => item.consultation_id === consultation.id,
  );
  return (
    <div className="space-y-5">
      <div className="rounded-2xl border border-[#dfe5e1] bg-[#fbfcfa] p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-xs font-bold uppercase tracking-wide text-[#82908a]">
              {consultationLabel(consultation)}
            </p>
            <h3 className="mt-2 text-2xl font-semibold">
              {formatPatientDate(consultation.consultation_date)}
            </h3>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              className="nuth-button-secondary !px-3 !py-2 !text-xs"
              onClick={() => onEdit(consultation)}
            >
              <Edit3 size={14} />
              Editar
            </button>
            <button
              type="button"
              className="nuth-button-secondary !px-3 !py-2 !text-xs"
              onClick={() => onExport(consultation)}
            >
              <FileText size={14} />
              Exportar .txt
            </button>
            <button
              type="button"
              className="nuth-button-secondary !px-3 !py-2 !text-xs"
              onClick={() => onExportPdf(consultation)}
            >
              <FileText size={14} />
              Exportar PDF
            </button>
            <button
              type="button"
              className="rounded-xl px-3 py-2 text-xs font-semibold text-[#9b493a] hover:bg-[#fbe9e5]"
              onClick={() => onDelete(consultation)}
            >
              <Trash2 size={14} />
              Eliminar
            </button>
          </div>
        </div>
        {consultation.summary && (
          <p className="mt-3 whitespace-pre-wrap text-sm leading-6 text-[#5f6f68]">
            {consultation.summary}
          </p>
        )}
        <div className="mt-4 flex flex-wrap gap-2 text-xs text-[#60726a]">
          {measurement && (
            <span className="rounded-full bg-white px-3 py-1.5">
              {measurement.weight_kg} kg · IMC {measurement.bmi}
            </span>
          )}
          {related.length > 0 && (
            <span className="rounded-full bg-white px-3 py-1.5">
              Cuestionario asociado
            </span>
          )}
        </div>
      </div>
      <SnapshotHistory key={consultation.id} consultation={consultation} />
      {related.map((submission) => {
        const grouped = (responses[submission.id] ?? []).reduce<
          Record<string, QuestionnaireResponse[]>
        >((acc, response) => {
          (acc[response.section_key] ??= []).push(response);
          return acc;
        }, {});
        return (
          <section
            key={submission.id}
            className="rounded-2xl border border-[#dfe5e1] bg-white p-5"
          >
            <h4 className="font-semibold">
              Cuestionario{" "}
              {submission.questionnaire_type === "initial"
                ? "de inicio"
                : "de seguimiento"}{" "}
              · v{submission.version}
            </h4>
            {Object.keys(grouped).length === 0 ? (
              <p className="mt-3 text-sm text-[#74817d]">
                No hay respuestas capturadas.
              </p>
            ) : (
              <div className="mt-4 space-y-2">
                {Object.entries(grouped).map(
                  ([section, sectionResponses], index) => (
                    <details
                      key={section}
                      open={index < 1}
                      className="rounded-xl bg-[#f5f7f3] p-3"
                    >
                      <summary className="cursor-pointer font-semibold text-[#315e4f]">
                        {section}
                      </summary>
                      <dl className="mt-3 space-y-2 text-sm">
                        {sectionResponses.map((response) => (
                          <div
                            key={response.id}
                            className="grid gap-1 sm:grid-cols-[minmax(0,180px)_1fr]"
                          >
                            <dt className="text-[#74817d]">
                              {response.question_key}
                            </dt>
                            <dd className="break-words text-[#42564d]">
                              {typeof response.value === "string"
                                ? response.value
                                : JSON.stringify(response.value)}
                            </dd>
                          </div>
                        ))}
                      </dl>
                    </details>
                  ),
                )}
              </div>
            )}
          </section>
        );
      })}
    </div>
  );
}

function ConsultationHistoryOverview({
  consultation,
  onView,
  onEdit,
  onRename,
  onExport,
  onExportPdf,
  onDelete,
  onProgress,
}: {
  consultation: Consultation | null;
  onView: (consultation: Consultation) => void;
  onEdit: (consultation: Consultation) => void;
  onRename: (consultation: Consultation) => void;
  onExport: (consultation: Consultation) => void;
  onExportPdf: (consultation: Consultation) => void;
  onDelete: (consultation: Consultation) => void;
  onProgress: (consultation: Consultation) => void;
}) {
  if (!consultation) {
    return <EmptyState title="Aún no hay consultas registradas." description="Crea la primera consulta para comenzar el historial." />;
  }
  return (
    <article className="rounded-2xl border border-[#dfe5e1] bg-[#fbfcfa] p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <p className="break-words text-sm font-semibold text-[#60726a]">{consultationLabel(consultation)}</p>
            <button type="button" className="rounded-lg p-2 hover:bg-[#eaf3ed]" aria-label={`Cambiar nombre de ${consultationLabel(consultation)}`} onClick={() => onRename(consultation)}><Edit3 size={15} aria-hidden="true" /></button>
          </div>
          <h3 className="mt-2 text-2xl font-semibold">{formatPatientDate(consultation.consultation_date)}</h3>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <ConsultationStatus status={consultation.status} />
          <button type="button" className="nuth-button !px-3 !py-2 !text-xs" onClick={() => onView(consultation)}><FileText size={14} />Ver consulta</button>
          {consultation.status === "completed" && <button type="button" className="nuth-button-secondary !px-3 !py-2 !text-xs" onClick={() => onProgress(consultation)}>Ver acuerdos y progreso</button>}
          <button
            type="button"
            className="nuth-button-secondary !px-3 !py-2 !text-xs"
            onClick={() => onEdit(consultation)}
          >
            {consultation.status === "cancelled" ? (
              <RotateCcw size={14} />
            ) : (
              <Edit3 size={14} />
            )}
            {consultation.status === "draft" ? "Editar" : "Reabrir y editar"}
          </button>
          <button type="button" className="nuth-button-secondary !px-3 !py-2 !text-xs" onClick={() => onExport(consultation)}><FileText size={14} />Exportar .txt</button>
          <button type="button" className="nuth-button-secondary !px-3 !py-2 !text-xs" onClick={() => onExportPdf(consultation)}><FileText size={14} />Exportar PDF</button>
          <button type="button" className="rounded-xl px-3 py-2 text-xs font-semibold text-[#9b493a] hover:bg-[#fbe9e5]" onClick={() => onDelete(consultation)}><Trash2 size={14} />Eliminar</button>
        </div>
      </div>
      {consultation.status !== "cancelled" && <div className="mt-5 border-t border-[#e3eae4] pt-4 text-sm leading-6 text-[#60726a]">
        <p>{consultation.status === "draft"
          ? "Para compartir sus mediciones, entra en Editar y usa Revisar cierre de consulta. Después selecciona los resultados en Superlink y publícalos para el paciente."
          : "Esta consulta ya está cerrada. Para que el paciente vea sus gráficas, selecciona los resultados en Superlink y pulsa Publicar para el paciente."}</p>
        <Link className="mt-3 inline-flex items-center gap-2 font-semibold text-[#315e4f]" to={`/app/patients/${consultation.patient_id}/portal`}><Link2 size={15} aria-hidden="true" />Configurar gráficas en Superlink</Link>
      </div>}
    </article>
  );
}

function HistoryModal({
  error,
  notice,
  tab,
  onTab,
  onClose,
  consultations,
  selectedConsultationId,
  initialViewingConsultationId,
  onSelectConsultation,
  patient,
  notes,
  onCreateNote,
  onEditNote,
  onDeleteNote,
  onEditConsultation,
  onRenameConsultation,
  onExportConsultation,
  onExportConsultationPdf,
  onDeleteConsultation,
  onProgress,
}: {
  error: string;
  notice: string;
  tab: HistoryTab;
  onTab: (tab: HistoryTab) => void;
  onClose: () => void;
  consultations: Consultation[];
  selectedConsultationId: string | null;
  initialViewingConsultationId: string | null;
  onSelectConsultation: (id: string) => void;
  patient: Pick<Patient, "id" | "full_name" | "professional_id">;
  notes: PatientNote[];
  onCreateNote: (event: FormEvent<HTMLFormElement>) => void;
  onEditNote: (note: PatientNote) => void;
  onDeleteNote: (note: PatientNote) => void;
  onEditConsultation: (consultation: Consultation) => void;
  onRenameConsultation: (consultation: Consultation) => void;
  onExportConsultation: (consultation: Consultation) => void;
  onExportConsultationPdf: (consultation: Consultation) => void;
  onDeleteConsultation: (consultation: Consultation) => void;
  onProgress: (consultation: Consultation) => void;
}) {
  const selectedConsultation =
    consultations.find((item) => item.id === selectedConsultationId) ??
    consultations[0] ??
    null;
  const [noteDraft, setNoteDraft] = useState("");
  const [editingNote, setEditingNote] = useState<PatientNote | null>(null);
  const [viewingConsultationId, setViewingConsultationId] = useState<string | null>(initialViewingConsultationId);
  const beginEdit = (note: PatientNote) => {
    setEditingNote(note);
    setNoteDraft(note.content);
  };
  const submitEdit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (editingNote && noteDraft.trim()) {
      onEditNote({ ...editingNote, content: noteDraft.trim() });
      setEditingNote(null);
      setNoteDraft("");
    }
  };
  return (
    <div
      className="fixed inset-0 z-40 grid place-items-center bg-[#102d27]/45 p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="history-title"
    >
      <div className="flex h-[100dvh] w-full flex-col overflow-hidden bg-white sm:h-[90vh] sm:max-w-6xl sm:rounded-[28px] sm:shadow-2xl">
        <header className="flex items-center justify-between gap-4 border-b border-[#e3eae4] px-5 py-4 sm:px-7">
          <div>
            <p className="nuth-eyebrow">Historial longitudinal</p>
            <h2 id="history-title" className="mt-1 text-2xl font-semibold">
              Historial del paciente
            </h2>
          </div>
          <button
            type="button"
            className="rounded-xl p-2 text-[#74817d] hover:bg-[#f3f7f3]"
            onClick={onClose}
            aria-label="Cerrar historial"
          >
            <X size={20} />
          </button>
        </header>
        {error ? <p role="alert" className="mx-5 mt-3 rounded-xl bg-red-50 p-3 text-sm text-red-800">{error}</p> : notice ? <p role="status" className="mx-5 mt-3 rounded-xl bg-emerald-50 p-3 text-sm text-emerald-800">{notice}</p> : null}
        <nav className="flex gap-1 overflow-x-auto border-b border-[#e3eae4] px-5 sm:px-7">
          {(
            [
              ["timeline", "Todo"],
              ["consultations", "Consultas"],
              ["plans", "Planes"],
              ["supplementation", "Suplementación e indicaciones"],
              ["notes", "Notas"],
            ] as const
          ).map(([key, label]) => (
            <button
              type="button"
              key={key}
              onClick={() => onTab(key)}
              className={`whitespace-nowrap border-b-2 px-3 py-3 text-sm font-semibold ${tab === key ? "border-[#3d705d] text-[#285647]" : "border-transparent text-[#86918c]"}`}
            >
              {label}
            </button>
          ))}
        </nav>
        <div className="min-h-0 flex-1 overflow-y-auto p-5 sm:p-7">
          {tab === "consultations" && (
            <div className="grid gap-5 lg:grid-cols-[250px_1fr]">
              <div>
                <div className="lg:hidden">
                  <label
                    className="text-xs font-semibold uppercase tracking-wide text-[#82908a]"
                    htmlFor="consultation-select"
                  >
                    Seleccionar consulta
                  </label>
                  <select
                    id="consultation-select"
                    className="nuth-input mt-2"
                    value={selectedConsultation?.id ?? ""}
                    onChange={(event) =>
                      onSelectConsultation(event.target.value)
                    }
                  >
                    {consultations.map((item) => (
                      <option key={item.id} value={item.id}>
                        {consultationLabel(item)} ·{" "}
                        {formatPatientDate(item.consultation_date)}
                        {" · "}{consultationStates[item.status].label}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="hidden space-y-2 lg:block">
                  <p className="text-xs font-bold uppercase tracking-wide text-[#82908a]">
                    Consultas
                  </p>
                  {consultations.map((item) => (
                    <button
                      type="button"
                      key={item.id}
                      className={`w-full rounded-xl p-3 text-left ${selectedConsultation?.id === item.id ? "bg-[#eaf3ed]" : "hover:bg-[#f5f7f3]"}`}
                      onClick={() => onSelectConsultation(item.id)}
                    >
                      <span className="block text-sm font-semibold text-[#315e4f]">
                        {consultationLabel(item)}
                      </span>
                      <span className="mt-1 block text-xs text-[#74817d]">
                        {formatPatientDate(item.consultation_date)}
                      </span>
                      <span className="mt-2 block"><ConsultationStatus status={item.status} /></span>
                    </button>
                  ))}
                  {!consultations.length && (
                    <p className="mt-3 text-sm text-[#74817d]">
                      Aún no hay consultas.
                    </p>
                  )}
                </div>
              </div>
              <div className="min-w-0">
                {selectedConsultation && viewingConsultationId === selectedConsultation.id ? (
                  <div className="space-y-4">
                    <button type="button" className="nuth-button-secondary !px-3 !py-2 !text-xs" onClick={() => setViewingConsultationId(null)}><ArrowLeft size={14} />Volver al resumen</button>
                    <section aria-label="Consulta en lectura" className="rounded-2xl border border-[#dfe5e1] bg-[#fbfcfa] p-5">
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div>
                          <p className="text-sm font-semibold text-[#60726a]">{consultationLabel(selectedConsultation)}</p>
                          <h3 className="mt-2 text-2xl font-semibold">{formatPatientDate(selectedConsultation.consultation_date)}</h3>
                        </div>
                        <ConsultationStatus status={selectedConsultation.status} />
                      </div>
                      {selectedConsultation.status === "completed" && <button type="button" className="nuth-button-secondary mt-3" onClick={() => onProgress(selectedConsultation)}>Ver acuerdos y progreso</button>}
                      <p className="mt-3 text-xs text-[#60726a]">Vista de solo lectura. Consultar esta información no cambia el estado de la consulta.</p>
                      {selectedConsultation.summary && <p className="mt-4 whitespace-pre-wrap text-sm leading-6 text-[#42564d]">{selectedConsultation.summary}</p>}
                    </section>
                    <SnapshotHistory key={selectedConsultation.id} consultation={selectedConsultation} />
                  </div>
                ) : (
                  <ConsultationHistoryOverview
                    consultation={selectedConsultation}
                    onView={(consultation) => setViewingConsultationId(consultation.id)}
                    onEdit={onEditConsultation}
                    onRename={onRenameConsultation}
                    onExport={onExportConsultation}
                    onExportPdf={onExportConsultationPdf}
                    onDelete={onDeleteConsultation}
                    onProgress={onProgress}
                  />
                )}
              </div>
            </div>
          )}
          {(tab === "plans" || tab === "timeline") && <PublishedPlanHistory key={tab} patientId={patient.id} consultations={tab === "timeline" ? consultations : []} onConsultation={id=>{onSelectConsultation(id);onTab("consultations");}}/>}
          {tab === "supplementation" && <PatientSupplementationActions key={patient.id} patient={patient} consultations={consultations} inHistory />}
          {tab === "notes" && (
            <div className="grid gap-5 lg:grid-cols-[.8fr_1.2fr]">
              <form
                className="rounded-2xl border border-[#dfe5e1] bg-[#fbfcfa] p-5"
                onSubmit={onCreateNote}
              >
                <p className="text-sm font-semibold">Crear nota libre</p>
                <p className="mt-1 text-xs leading-5 text-[#74817d]">
                  Puedes asociarla a una consulta o dejarla como nota general.
                </p>
                <Textarea
                  name="content"
                  className="mt-4"
                  placeholder="Escribe una nota para recordar…"
                  required
                />
                <select name="consultation_id" className="nuth-input mt-3">
                  <option value="">Nota general</option>
                  {consultations.map((item) => (
                    <option key={item.id} value={item.id}>
                      {consultationLabel(item)}
                    </option>
                  ))}
                </select>
                <button className="nuth-button mt-4">
                  <Plus size={16} />
                  Guardar nota
                </button>
              </form>
              <div className="space-y-3">
                {notes.length ? (
                  notes.map((note) => (
                    <article
                      key={note.id}
                      className="rounded-2xl border border-[#dfe5e1] bg-white p-4"
                    >
                      <p className="whitespace-pre-wrap text-sm leading-6 text-[#42564d]">
                        {note.content}
                      </p>
                      <p className="mt-3 text-xs text-[#82908a]">
                        {formatPatientDate(note.updated_at)}
                        {note.consultation_id
                          ? " · Asociada a consulta"
                          : " · Nota general"}
                      </p>
                      <div className="mt-3 flex gap-3">
                        <button
                          type="button"
                          className="text-xs font-semibold text-[#3d705d]"
                          onClick={() => beginEdit(note)}
                        >
                          Editar
                        </button>
                        <button
                          type="button"
                          className="text-xs font-semibold text-[#9b493a]"
                          onClick={() => onDeleteNote(note)}
                        >
                          Eliminar
                        </button>
                      </div>
                    </article>
                  ))
                ) : (
                  <EmptyState
                    title="Aún no has creado notas."
                    description="Las notas libres aparecerán aquí."
                  />
                )}
                {editingNote && (
                  <form
                    className="rounded-2xl border border-[#dfe5e1] bg-white p-4"
                    onSubmit={submitEdit}
                  >
                    <p className="text-sm font-semibold">Editar nota</p>
                    <Textarea
                      value={noteDraft}
                      onChange={(event) => setNoteDraft(event.target.value)}
                      className="mt-3"
                      required
                    />
                    <div className="mt-3 flex gap-2">
                      <button className="nuth-button">
                        <Check size={16} />
                        Guardar cambios
                      </button>
                      <button
                        type="button"
                        className="nuth-button-secondary"
                        onClick={() => setEditingNote(null)}
                      >
                        Cancelar
                      </button>
                    </div>
                  </form>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function EvolutionModal({
  patientId,
  patientName,
  prenatalPatient,
  consultations,
  onClose,
  onExport,
  onOpenConsultation,
}: {
  patientId: string;
  patientName: string;
  prenatalPatient: Pick<Patient, "birth_date" | "height_cm">;
  consultations: Consultation[];
  onClose: () => void;
  onExport: () => void;
  onOpenConsultation: (consultation: Consultation) => void;
}) {
  return (
    <div
      className="fixed inset-0 z-40 grid place-items-center bg-[#102d27]/45 p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="evolution-title"
    >
      <div className="flex h-[100dvh] w-full flex-col overflow-hidden bg-white sm:h-[90vh] sm:max-w-7xl sm:rounded-[28px] sm:shadow-2xl">
        <header className="flex items-center justify-between gap-4 border-b border-[#e3eae4] px-5 py-4 sm:px-7">
          <div>
            <p className="nuth-eyebrow">Seguimiento clínico</p>
            <h2 id="evolution-title" className="mt-1 text-2xl font-semibold">
              Evolución de {patientName}
            </h2>
          </div>
          <div className="flex items-center gap-2">
            <button type="button" className="nuth-button-secondary !px-3 !py-2 !text-xs" onClick={onExport}>
              <FileDown size={15} />
              Exportar
            </button>
            <button
              type="button"
              className="rounded-xl p-2 text-[#74817d] hover:bg-[#f3f7f3]"
              onClick={onClose}
              aria-label="Cerrar evolución"
            >
              <X size={20} />
            </button>
          </div>
        </header>
        <div className="min-h-0 flex-1 overflow-y-auto p-5 sm:p-7">
          <PatientEvolutionTable
            patientId={patientId}
            prenatalPatient={prenatalPatient}
            compactHeader
            onOpenConsultation={(consultationId) => {
              const consultation = consultations.find((item) => item.id === consultationId);
              if (consultation) onOpenConsultation(consultation);
            }}
          />
        </div>
      </div>
    </div>
  );
}

function RecentConsultations({
  consultations,
  onOpen,
  onRename,
}: {
  consultations: Consultation[];
  onOpen: (id: string) => void;
  onRename: (consultation: Consultation) => void;
}) {
  if (!consultations.length) {
    return (
      <EmptyState
        title="Aún no hay consultas registradas."
        description="Registra una nueva consulta para comenzar."
      />
    );
  }
  return (
    <div className="mt-5 space-y-2">
      {consultations.slice(0, 5).map((item) => (
        <div key={item.id} className="flex items-center rounded-xl border border-[#e4eae5]">
          <button type="button" className="flex min-w-0 flex-1 items-center justify-between gap-3 rounded-xl p-4 text-left hover:bg-[#f5f7f3]" onClick={() => onOpen(item.id)}>
            <span className="min-w-0">
              <span className="block break-words font-semibold text-[#315e4f]">{consultationLabel(item)}</span>
              <span className="mt-1 block text-xs text-[#82908a]">{formatPatientDate(item.consultation_date)}</span>
            </span>
            <span className="shrink-0 text-sm text-[#3d705d]">Ver →</span>
          </button>
          <button type="button" className="mr-2 shrink-0 rounded-lg p-3 text-[#315e4f] hover:bg-[#eaf3ed]" aria-label={`Cambiar nombre de ${consultationLabel(item)}`} title="Cambiar nombre" onClick={() => onRename(item)}><Edit3 size={16} aria-hidden="true" /></button>
        </div>
      ))}
    </div>
  );
}

export function PatientDetailPage() {
  const { patientId } = useParams();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { user } = useAuth();
  const [pdfConsultation,setPdfConsultation] = useState<Consultation | null>(null);
  const [patient, setPatient] = useState<Patient | null>(null);
  const [progressFromHistory, setProgressFromHistory] = useState<{ patientId: string; consultationId: string } | null>(null);
  const [consultations, setConsultations] = useState<Consultation[]>([]);
  const [renamingConsultation, setRenamingConsultation] = useState<Consultation | null>(null);
  const [notes, setNotes] = useState<PatientNote[]>([]);
  const [photos, setPhotos] = useState<PatientProgressPhoto[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [agendaRevision, setAgendaRevision] = useState(0);
  const [editing, setEditing] = useState(false);
  const historyOpen = searchParams.get("view") === "history";
  const setHistoryOpen = (open: boolean) => setSearchParams((current) => {
    const next = new URLSearchParams(current);
    if (open) next.set("view", "history"); else { next.delete("view"); next.delete("consultationId"); }
    return next;
  }, { replace: !open });
  const [evolutionOpen, setEvolutionOpen] = useState(false);
  const [referenceState, setReferenceState] = useState({ patientId, value: emptyProgressReferences });
  const progressReferences = referenceState.patientId === patientId ? referenceState.value : emptyProgressReferences;
  const setProgressReferences = (value: ProgressReferenceOptions) => setReferenceState({ patientId, value });
  const [evolutionExportOpen, setEvolutionExportOpen] = useState(false);
  const [historyTab, setHistoryTab] = useState<HistoryTab>("consultations");
  const [selectedConsultationId, setSelectedConsultationId] = useState<
    string | null
  >(searchParams.get("view") === "history" ? searchParams.get("consultationId") : null);
  const [initialViewingConsultationId, setInitialViewingConsultationId] = useState<string | null>(
    searchParams.get("view") === "history" ? searchParams.get("consultationId") : null,
  );
  const [confirm, setConfirm] = useState<{
    action: ConfirmAction;
    note?: PatientNote;
    consultation?: Consultation;
  } | null>(null);
  const [busy, setBusy] = useState(false);
  const [photoBusy, setPhotoBusy] = useState(false);
  const load = async () => {
    if (!patientId) return;
    setLoading(true);
    setError("");
    try {
      const [p, c, n, ph] = await Promise.all([
        getPatient(patientId),
        listConsultations(patientId),
        listPatientNotes(patientId),
        listProgressPhotos(patientId),
      ]);
      if (!p) {
        setPatient(null);
        setError(
          "No encontramos este paciente o no tienes autorización para verlo.",
        );
        return;
      }
      setPatient(p);
      setConsultations(c);
      setNotes(n);
      setSelectedConsultationId((current) => current ?? c[0]?.id ?? null);
      setPhotos(
        await Promise.all(
          ph.map(async (item) => ({
            ...item,
            signedUrl:
              (await getSignedPatientPhotoUrl(item.storage_path)) ?? undefined,
          })),
        ),
      );
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "No se pudo cargar la ficha.",
      );
    } finally {
      setLoading(false);
    }
  };
  useEffect(() => {
    // Loading is intentionally triggered when the route changes.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [patientId]);
  if (loading) return <LoadingState label="Cargando ficha del paciente…" />;
  if (!patient)
    return (
      <div>
        <Link
          to="/app/patients"
          className="inline-flex items-center gap-2 text-sm font-semibold text-[#3d705d]"
        >
          <ArrowLeft size={16} />
          Volver a pacientes
        </Link>
        <div className="mt-6">
          <ErrorState
            message={error || "Paciente no encontrado."}
            onRetry={() => void load()}
          />
        </div>
      </div>
    );
  const age = calculateAge(patient.birth_date);
  const openHistory = (tab: HistoryTab = "consultations") => {
    setHistoryTab(tab);
    setInitialViewingConsultationId(null);
    setSelectedConsultationId(
      (current) => current ?? consultations[0]?.id ?? null,
    );
    setHistoryOpen(true);
  };
  const run = async (action: () => Promise<void>, message: string) => {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await action();
      setNotice(message);
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "No se pudo completar la acción.",
      );
    } finally {
      setBusy(false);
    }
  };
  const save = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const email = String(form.get("email") || "").trim();
    const localPhone = String(form.get("phone") || "").trim();
    const countryCode = String(form.get("country_code") || "");
    const heightInput = String(form.get("height_cm") || "").trim();
    const heightCm = heightInput ? Number(heightInput) : null;
    if (localPhone && localPhone.replace(/\D/g, "").length < 7) {
      setError("Escribe un número de teléfono válido.");
      return;
    }
    if (heightCm !== null && (!Number.isFinite(heightCm) || heightCm < 20 || heightCm > 300)) {
      setError("La estatura debe estar entre 20 y 300 cm.");
      return;
    }
    await run(async () => {
      const updated = await updatePatient(patient.id, {
        full_name: String(form.get("full_name") || "").trim(),
        email: email || null,
        country_code: localPhone ? countryCode : null,
        phone: localPhone ? normalizePhone(countryCode, localPhone) : null,
        timezone: String(form.get("timezone") || patient.timezone),
        birth_date: String(form.get("birth_date") || "") || null,
        height_cm: heightCm,
        gender: String(form.get("gender") || "") || null,
        equation_sex: (String(form.get("equation_sex") || "") ||
          null) as Patient["equation_sex"],
        portal_access_enabled: Boolean(form.get("portal_access_enabled")),
      });
      setPatient(updated);
      setEditing(false);
    }, "Datos actualizados.");
  };
  const editConsultation = (consultation: Consultation) => {
    navigate(`/app/patients/${patient.id}/consultations/${consultation.id}`);
  };
  const professionalDocumentInfo =
    async (requireConfiguredLogo = false): Promise<ProfessionalDocumentInfo> => {
      if (!user) throw new Error("Tu sesión expiró. Vuelve a iniciar sesión.");
      return getProfessionalDocumentInfo(user.id, requireConfiguredLogo);
    };
  const exportConsultation = async (consultation: Consultation) => {
    await run(async () => {
      const snapshot = await getSnapshot(consultation.id);
      if (!snapshot)
        throw new Error(
          "Esta consulta aún no tiene un cuestionario para exportar.",
        );
      const answers = await listAnswers(consultation.id, snapshot.revision);
      const values = Object.fromEntries(
        answers.map((answer) => [answer.question_key, answer.value]),
      );
      const clinical = await loadConsultationDocumentData(patient.id, snapshot, values);
      const filename = `nuthrick-${patient.full_name.toLowerCase().replace(/[^a-z0-9]+/gi, "-")}-${consultation.id.slice(0, 8)}.txt`;
      const professional = await professionalDocumentInfo();
      downloadConsultationText(
        filename,
        consultationTextExport(
          patient,
          consultation,
          snapshot,
          values,
          professional,
          clinical,
        ),
      );
    }, "Documento de texto preparado.");
  };
  const exportConsultationPdf = async (consultation: Consultation, design:PdfDesign) => {
      const snapshot = await getSnapshot(consultation.id);
      if (!snapshot)
        throw new Error(
          "Esta consulta aún no tiene un cuestionario para exportar.",
        );
      const answers = await listAnswers(consultation.id, snapshot.revision);
      const values = Object.fromEntries(
        answers.map((answer) => [answer.question_key, answer.value]),
      );
      const clinical = await loadConsultationDocumentData(patient.id, snapshot, values);
      const filename = `nuthrick-${patient.full_name.toLowerCase().replace(/[^a-z0-9]+/gi, "-")}-${consultation.id.slice(0, 8)}.pdf`;
      await downloadConsultationPdf(
        filename,
        patient,
        consultation,
        snapshot,
        values,
        await professionalDocumentInfo(),
        clinical,
        design,
      );
      setNotice("PDF preparado.");
  };
  const deleteConsultation = async () => {
    if (!confirm?.consultation) return;
    const id = confirm.consultation.id;
    setConfirm(null);
    await run(async () => {
      await deleteConsultationRecord(id);
      setConsultations((current) => withConsultationDisplayNumbers(current.filter((item) => item.id !== id)));
      setSelectedConsultationId((current) => (current === id ? null : current));
    }, "Consulta retirada del historial. Sus datos y planes se conservaron con su procedencia.");
  };
  const addNote = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    await run(async () => {
      const created = await createPatientNote(
        patient.id,
        String(form.get("content") || ""),
        String(form.get("consultation_id") || "") || null,
      );
      setNotes((current) => [created, ...current]);
      formElement.reset();
    }, "Nota guardada.");
  };
  const editNote = async (note: PatientNote) => {
    await run(async () => {
      const updated = await updatePatientNote(note.id, note.content);
      setNotes((current) =>
        current.map((item) => (item.id === updated.id ? updated : item)),
      );
    }, "Nota actualizada.");
  };
  const deleteNote = async () => {
    if (!confirm?.note) return;
    const id = confirm.note.id;
    setConfirm(null);
    await run(async () => {
      await deletePatientNote(id);
      setNotes((current) => current.filter((item) => item.id !== id));
    }, "Nota eliminada.");
  };
  const uploadPhoto = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file || !user) return;
    setPhotoBusy(true);
    try {
      const path = await uploadPatientProgressPhoto(file, patient.id, user.id);
      await registerProgressPhoto(patient.id, path);
      const refreshed = await listProgressPhotos(patient.id);
      setPhotos(
        await Promise.all(
          refreshed.map(async (item) => ({
            ...item,
            signedUrl:
              (await getSignedPatientPhotoUrl(item.storage_path)) ?? undefined,
          })),
        ),
      );
      setNotice("Foto privada guardada.");
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "No se pudo subir la foto.",
      );
    } finally {
      setPhotoBusy(false);
      event.target.value = "";
    }
  };
  const confirmAction = async () => {
    if (!confirm) return;
    if (confirm.action === "note-delete") return deleteNote();
    if (confirm.action === "consultation-delete") return deleteConsultation();
    const action = confirm.action;
    setConfirm(null);
    await run(
      async () => {
        if (action === "archive") {
          const updated = await archivePatient(patient.id);
          setPatient(updated);
        } else {
          await deletePatient(patient.id);
          navigate("/app/patients");
        }
      },
      action === "archive"
        ? "Paciente archivado."
        : "Paciente eliminado de la lista.",
    );
  };
  const restore = async () => {
    await run(async () => {
      const updated = await restorePatient(patient.id);
      setPatient(updated);
    }, "Paciente restaurado.");
  };
  const genderLabel =
    patient.gender === "female"
      ? "Mujer"
      : patient.gender === "male"
        ? "Hombre"
        : patient.gender === "non_binary"
          ? "No binario"
          : patient.gender === "other"
            ? "Otro"
            : "No indicado";
  return (
    <div className="patient-detail-workspace">
      <Link
        to="/app/patients"
        className="inline-flex items-center gap-2 text-sm font-semibold text-[#3d705d]"
      >
        <ArrowLeft size={16} />
        Volver a pacientes
      </Link>
      {notice && (
        <div className="mt-4">
          <SuccessNote>{notice}</SuccessNote>
        </div>
      )}
      <header className="mt-6 rounded-[28px] bg-[#173d36] p-6 text-white sm:p-8">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex items-center gap-4">
            <span className="grid h-16 w-16 place-items-center rounded-3xl bg-[#e4b374] text-lg font-bold text-[#173d36]">
              {patientInitials(patient)}
            </span>
            <div>
              <p className="text-sm text-white/60">Ficha de paciente</p>
              <h1 className="mt-1 text-3xl font-semibold">
                {patient.full_name}
              </h1>
              <p className="mt-2 text-sm text-white/65">
                {age === null ? "Edad no indicada" : age + " años"}
                {patient.email ? " · " + patient.email : ""}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            {patient.status === "active" && <ScheduleAppointmentButton patient={patient} onSaved={() => setAgendaRevision(v=>v+1)} className="nuth-button-secondary"/>}
            <button
              type="button"
              className="rounded-xl border border-white/20 px-3 py-2 text-sm font-semibold"
              onClick={() => { setError(""); setEditing(true); }}
            >
              <Edit3 size={16} />
              Editar datos
            </button>
          </div>
        </div>
        <div className="mt-6 flex flex-wrap gap-2">
          <span className="rounded-full bg-white/10 px-3 py-1.5 text-xs">
            Paciente {patientStatusLabel(patient.status).toLowerCase()}
          </span>
          {patient.portal_access_enabled && (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1.5 text-xs">
              <ShieldCheck size={14} />
              Portal habilitado
            </span>
          )}
        </div>
      </header>
      <nav className="patient-detail-navigation" aria-label="Recorrido del expediente">
        <a href="#patient-actions">01 · Acciones</a>
        <a href="#patient-consultations">02 · Consultas</a>
        <a href="#patient-photos">03 · Fotos</a>
        <a href="#patient-evolution">04 · Evolución</a>
      </nav>
      <div className="mt-5"><UpcomingAppointments key={patient.id} patientId={patient.id} refreshKey={agendaRevision}/></div>
      {editing && (
        <form
          onSubmit={save}
          className="mt-5 rounded-2xl border border-[#dfe5e1] bg-white p-5"
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Nombre completo" name="edit-name">
              <Input
                name="full_name"
                defaultValue={patient.full_name}
                required
              />
            </Field>
            <Field label="Correo" name="edit-email">
              <Input
                name="email"
                type="email"
                defaultValue={patient.email ?? ""}
              />
            </Field>
            <Field label="Lada" name="edit-country">
              <select
                name="country_code"
                className="nuth-input"
                defaultValue={patient.country_code ?? "+52"}
              >
                {countries.map(([code, label]) => (
                  <option key={code} value={code}>
                    {label}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Teléfono" name="edit-phone">
              <Input
                name="phone"
                type="tel"
                inputMode="numeric"
                defaultValue={
                  patient.phone && patient.country_code
                    ? patient.phone.slice(patient.country_code.length)
                    : (patient.phone ?? "")
                }
              />
            </Field>
            <Field label="Zona horaria" name="edit-timezone">
              <select
                name="timezone"
                className="nuth-input"
                defaultValue={patient.timezone}
              >
                {timezones.map((timezone) => (
                  <option key={timezone}>{timezone}</option>
                ))}
              </select>
            </Field>
            <Field label="Fecha de nacimiento" name="edit-birth">
              <Input
                name="birth_date"
                type="date"
                max={new Date().toISOString().slice(0, 10)}
                defaultValue={patient.birth_date ?? ""}
              />
            </Field>
            <Field label="Estatura (cm)" name="edit-height">
              <Input
                id="edit-height"
                name="height_cm"
                type="number"
                min="20"
                max="300"
                step="0.1"
                inputMode="decimal"
                defaultValue={patient.height_cm ?? ""}
                disabled={busy}
              />
            </Field>
            <Field label="Género" name="edit-gender">
              <select
                name="gender"
                className="nuth-input"
                defaultValue={patient.gender ?? ""}
              >
                <option value="">No indicado</option>
                <option value="female">Mujer</option>
                <option value="male">Hombre</option>
                <option value="non_binary">No binario</option>
                <option value="other">Otro</option>
              </select>
            </Field>
            <Field
              label="Sexo requerido por ecuaciones antropométricas"
              name="edit-equation-sex"
            >
              <select
                id="edit-equation-sex"
                name="equation_sex"
                className="nuth-input"
                defaultValue={patient.equation_sex ?? ""}
              >
                <option value="">Sin registrar</option>
                <option value="male">Masculino</option>
                <option value="female">Femenino</option>
              </select>
            </Field>
          </div>
          <label className="mt-4 flex items-start gap-3 rounded-2xl bg-[#f3f7f3] p-4 text-sm">
            <input
              type="checkbox"
              name="portal_access_enabled"
              className="mt-1"
              defaultChecked={patient.portal_access_enabled}
            />
            <span>
              <span className="block font-semibold">
                Permitir acceso al portal/app
              </span>
              <span className="mt-1 block text-xs text-[#75827d]">
                Acceso con correo o con un código de un solo uso generado desde Superlink y chat.
              </span>
            </span>
          </label>
          {error && <p role="alert" className="mt-4 rounded-xl bg-[#fbe9e5] p-3 text-sm text-[#963f32]">{error}</p>}
          <div className="mt-4 flex gap-3">
            <button className="nuth-button" disabled={busy}>
              {busy ? (
                <LoaderCircle className="animate-spin" size={16} />
              ) : (
                <Check size={16} />
              )}
              Guardar
            </button>
            <button
              type="button"
              className="nuth-button-secondary"
              onClick={() => { setError(""); setEditing(false); }}
            >
              Cancelar
            </button>
          </div>
        </form>
      )}
      <div className="mt-6 grid gap-6 lg:grid-cols-[300px_minmax(0,1fr)]">
        <aside className="space-y-5">
          <section className="patient-detail-card rounded-2xl border border-[#dfe5e1] p-5">
            <h2 className="text-lg font-semibold">Información del paciente</h2>
            <dl className="mt-4 space-y-3 text-sm">
              <div>
                <dt className="text-xs text-[#82908a]">Correo</dt>
                <dd className="mt-1 break-words font-semibold">
                  {patient.email || "No indicado"}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-[#82908a]">Teléfono</dt>
                <dd className="mt-1 font-semibold">
                  {patient.phone || "No indicado"}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-[#82908a]">Nacimiento</dt>
                <dd className="mt-1 font-semibold">
                  {patient.birth_date
                    ? formatPatientDate(patient.birth_date)
                    : "No indicada"}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-[#82908a]">Estatura</dt>
                <dd className="mt-1 font-semibold">
                  {patient.height_cm != null ? `${patient.height_cm} cm` : "Sin registrar"}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-[#82908a]">Género</dt>
                <dd className="mt-1 font-semibold">{genderLabel}</dd>
              </div>
            </dl>
          </section>
          <section id="patient-actions" className="patient-detail-card patient-detail-card-actions rounded-2xl border border-[#dfe5e1] p-5">
            <span className="patient-detail-step">01 · Continúa la atención</span>
            <h2 className="text-lg font-semibold">Acciones</h2>
            <p className="mt-1 text-sm text-[#74817d]">
              Lo esencial para continuar el seguimiento.
            </p>
            <div className="mt-4 grid gap-3">
              <button
                type="button"
                className="nuth-button w-full justify-center"
                onClick={() =>
                  navigate(`/app/patients/${patient.id}/consultations/new`)
                }
              >
                <CalendarPlus size={16} />
                Nueva consulta
              </button>
              <PatientSupplementationActions key={patient.id} patient={patient} consultations={consultations} onOpenHistory={() => openHistory("supplementation")} />
              <div className="rounded-2xl border border-[#d9c49a] bg-[#fff9eb] p-4">
                <div className="flex items-start gap-3">
                  <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[#173d36] text-[#efbd6b]"><Salad size={19} /></span>
                  <div className="min-w-0">
                    <p className="font-semibold text-[#27493d]">Taller de dietas</p>
                    <p className="mt-1 text-xs leading-5 text-[#75684e]">Calcula requerimientos y construye el plan nutricional del paciente.</p>
                  </div>
                </div>
                <button type="button" className="mt-3 flex w-full items-center justify-center rounded-xl bg-[#173d36] px-3 py-2.5 text-sm font-semibold text-white" onClick={() => navigate(`/app/diet-workshop?patientId=${patient.id}`)}>
                  Abrir taller
                </button>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  className="nuth-button-secondary !justify-center !px-3 !py-2.5 !text-xs"
                  onClick={() => openHistory("consultations")}
                >
                  <FileText size={15} />
                  Historial
                </button>
                <button
                  type="button"
                  className="nuth-button-secondary !justify-center !px-3 !py-2.5 !text-xs"
                  onClick={() => setEvolutionOpen(true)}
                >
                  Evolución
                </button>
              </div>
              <Link className="nuth-button-secondary justify-center" to={`/app/patients/${patient.id}/portal`}><Link2 size={16} />Superlink y chat</Link>
              <details className="border-t border-[#edf1ed] pt-3">
                <summary className="cursor-pointer text-xs font-semibold text-[#74817d] marker:text-[#82908a]">
                  Administrar paciente
                </summary>
                <div className="mt-3 grid gap-2">
                  {patient.status === "archived" ? (
                    <button
                      type="button"
                      className="nuth-button-secondary justify-start"
                      onClick={() => void restore()}
                    >
                      <RotateCcw size={16} />
                      Restaurar paciente
                    </button>
                  ) : (
                    <button
                      type="button"
                      className="nuth-button-secondary justify-start"
                      onClick={() => setConfirm({ action: "archive" })}
                    >
                      <Archive size={16} />
                      Archivar paciente
                    </button>
                  )}
                  <button
                    type="button"
                    className="justify-start rounded-xl px-3 py-2 text-left text-sm font-semibold text-[#9b493a] hover:bg-[#fbe9e5]"
                    onClick={() => setConfirm({ action: "delete" })}
                  >
                    <Trash2 size={16} />
                    Eliminar paciente
                  </button>
                </div>
              </details>
            </div>
          </section>
        </aside>
        <main className="min-w-0 space-y-5">
          <section id="patient-consultations" className="patient-detail-card patient-detail-card-consultations rounded-2xl border border-[#dfe5e1] p-5 sm:p-6">
            <div>
              <span className="patient-detail-step">02 · Revisa y retoma</span>
              <h2 className="text-xl font-semibold">Consultas recientes</h2>
              <p className="mt-1 text-sm text-[#74817d]">
                Continúa donde te quedaste.
              </p>
            </div>
            <RecentConsultations
              consultations={consultations}
              onRename={setRenamingConsultation}
              onOpen={(id) => {
                setSelectedConsultationId(id);
                setInitialViewingConsultationId(id);
                setHistoryTab("consultations");
                setHistoryOpen(true);
              }}
            />
          </section>
          <ClinicalProgress key={patient.id} patient={patient}
            historySource={progressFromHistory?.patientId === patient.id ? progressFromHistory.consultationId : null}
            onHistoryClose={() => setProgressFromHistory(null)}
            consultationsRevision={consultations.map(({ id, updated_at }) => `${id}:${updated_at}`).join(",")}
          />
          <section id="patient-photos" className="patient-detail-card patient-detail-card-photos rounded-2xl border border-[#dfe5e1] p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <span className="patient-detail-step">03 · Documenta</span>
                <h2 className="text-xl font-semibold">Fotos de progreso</h2>
                <p className="mt-1 text-sm text-[#74817d]">
                  Privadas y accesibles sólo desde tu espacio.
                </p>
              </div>
              <label className="nuth-button cursor-pointer">
                {photoBusy ? "Subiendo…" : "Subir foto"}
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="sr-only"
                  onChange={(event) => void uploadPhoto(event)}
                />
              </label>
            </div>
            {photos.length ? (
              <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
                {photos.map(
                  (photo) =>
                    photo.signedUrl && (
                      <img
                        key={photo.id}
                        src={photo.signedUrl}
                        alt={photo.caption || "Foto de progreso"}
                        className="aspect-square rounded-2xl object-cover"
                      />
                    ),
                )}
              </div>
            ) : (
              <p className="mt-4 text-sm text-[#74817d]">Aún no hay fotos.</p>
            )}
          </section>
          <section id="patient-evolution" className="patient-detail-card patient-detail-card-evolution rounded-2xl border border-[#dfe5e1] p-3 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <span className="patient-detail-step">04 · Visualiza</span>
                <h2 className="text-xl font-semibold">Evolución reciente</h2>
                <p className="mt-1 text-sm text-[#74817d]">Una vista rápida de los indicadores con seguimiento.</p>
              </div>
              <button type="button" className="nuth-button-secondary" onClick={() => setEvolutionOpen(true)}>
                Ver evolución
              </button>
            </div>
            <div className="mt-5"><PatientEvolutionCharts key={patient.id} patientId={patient.id} prenatalPatient={patient} revision={consultations.map(({ id, updated_at }) => `${id}:${updated_at}`).join(",")} references={progressReferences} onReferencesChange={setProgressReferences} onOpenEvolution={() => setEvolutionExportOpen(true)} /></div>
          </section>
        </main>
      </div>
      {historyOpen && (
        <HistoryModal
          error={error}
          notice={notice}
          tab={historyTab}
          onTab={setHistoryTab}
          onClose={() => setHistoryOpen(false)}
          consultations={consultations}
          selectedConsultationId={selectedConsultationId}
          initialViewingConsultationId={initialViewingConsultationId}
          onSelectConsultation={setSelectedConsultationId}
          patient={patient}
          notes={notes}
          onCreateNote={addNote}
          onEditNote={(note) => void editNote(note)}
          onDeleteNote={(note) => setConfirm({ action: "note-delete", note })}
          onEditConsultation={editConsultation}
          onRenameConsultation={setRenamingConsultation}
          onExportConsultation={(consultation) =>
            void exportConsultation(consultation)
          }
          onExportConsultationPdf={setPdfConsultation}
          onDeleteConsultation={(consultation) =>
            setConfirm({ action: "consultation-delete", consultation })
          }
          onProgress={(consultation) => setProgressFromHistory({ patientId: patient.id, consultationId: consultation.id })}
        />
      )}
      {renamingConsultation && (
        <ConsultationNameDialog
          consultation={renamingConsultation}
          onClose={() => setRenamingConsultation(null)}
          onSaved={(updated) => {
            setConsultations((current) => current.map((item) => item.id === updated.id ? { ...item, display_name: updated.display_name, updated_at: updated.updated_at } : item));
            setRenamingConsultation(null);
            setNotice("Nombre de consulta actualizado.");
          }}
        />
      )}
      {evolutionOpen && (
        <EvolutionModal
          patientId={patient.id}
          prenatalPatient={patient}
          patientName={patient.full_name}
          consultations={consultations}
          onClose={() => setEvolutionOpen(false)}
          onExport={() => setEvolutionExportOpen(true)}
          onOpenConsultation={(consultation) => {
            setEvolutionOpen(false);
            editConsultation(consultation);
          }}
        />
      )}
      {pdfConsultation && <PdfExportDialog title="Exportar consulta" description={`${patient.full_name} · ${consultationLabel(pdfConsultation)}`} onClose={()=>setPdfConsultation(null)} onDownload={design=>exportConsultationPdf(pdfConsultation,design)} />}
      {evolutionExportOpen && (
        <EvolutionExportDialog
          patient={patient}
          references={progressReferences}
          onReferencesChange={setProgressReferences}
          onClose={() => setEvolutionExportOpen(false)}
          getProfessionalInfo={() => professionalDocumentInfo(true)}
        />
      )}
      {confirm && (
        <ConfirmDialog
          action={confirm.action}
          patientName={patient.full_name}
          busy={busy}
          onCancel={() => setConfirm(null)}
          onConfirm={() => void confirmAction()}
        />
      )}
    </div>
  );
}
