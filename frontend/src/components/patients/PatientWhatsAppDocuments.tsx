import { useEffect, useRef, useState } from "react";
import { FileDown } from "lucide-react";
import { PdfExportDialog } from "@/src/components/documents/PdfExportDialog";
import type { PdfDesign } from "@/src/components/documents/PdfDesignSelector";
import type { ProfessionalDocumentInfo } from "@/src/features/consultations/exportText";
import { consultationLabel, formatPatientDate } from "@/src/features/patients/patientUtils";
import { originalProgress, progressSourceKey, type ProgressSource } from "@/src/features/progress/clinicalProgress";
import { listProgressSources } from "@/src/services/clinicalProgress";
import type { PatientSupplementation } from "@/src/services/patientSupplementation";
import { portalAction } from "@/src/services/patientPortal";
import type { PublishedPlanSummary } from "@/src/services/planDocuments";
import type { Consultation, Patient } from "@/src/types/domain";
import { ProgressPdfDialog } from "./ClinicalProgress";
import { EvolutionExportDialog } from "./EvolutionExportDialog";
import { PatientCareExportDialog } from "./PatientCareExportDialog";
import { PlanExportDialog } from "./PlanExport";

const documentTypes = {
  consultation: "Consulta",
  plan: "Plan de alimentación",
  care: "Suplementación e indicaciones",
  progress: "Progreso del paciente",
  evolution: "Gráficas de evolución",
} as const;
type DocumentType = keyof typeof documentTypes;

type Props = {
  patient: Patient;
  consultations: Consultation[];
  loadSupplements: () => Promise<PatientSupplementation[]>;
  exportConsultation: (consultation: Consultation, design: PdfDesign) => Promise<void>;
  getProfessionalInfo: () => Promise<ProfessionalDocumentInfo>;
};

function EvolutionPdf({ patient, getProfessionalInfo, onClose }: Pick<Props, "patient" | "getProfessionalInfo"> & { onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const element = dialog.current;
    element?.showModal();
    return () => { if (element?.open) element.close(); };
  }, []);
  return <dialog ref={dialog} aria-label="Gráficas de evolución" className="fixed inset-0 m-0 size-full max-h-none max-w-none bg-transparent"
    onCancel={event => { event.preventDefault(); onClose(); }}>
    <EvolutionExportDialog patient={patient} getProfessionalInfo={getProfessionalInfo} onClose={onClose} pdfOnly />
  </dialog>;
}

export function PatientWhatsAppDocuments({ patient, consultations, loadSupplements, exportConsultation, getProfessionalInfo }: Props) {
  const [kind, setKind] = useState<DocumentType>("consultation");
  const [open, setOpen] = useState<DocumentType>();
  const [selectedId, setSelectedId] = useState("");
  const [plans, setPlans] = useState<PublishedPlanSummary[]>();
  const [morePlans, setMorePlans] = useState(false);
  const [sources, setSources] = useState<ProgressSource[]>();
  const [records, setRecords] = useState<PatientSupplementation[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const visits = consultations.map(visit => ({
    id: visit.id,
    label: `${consultationLabel(visit)} · ${formatPatientDate(visit.consultation_date)}`,
  }));
  const finalized = visits.filter((_, index) => consultations[index].status === "completed");
  const options = kind === "consultation" ? visits
    : kind === "plan" ? plans?.map(plan => ({
      id: plan.id,
      label: `${plan.title} · v${plan.version_number} · ${formatPatientDate(plan.published_at)}`,
    }))
    : kind === "progress" ? sources?.map(source => ({
      id: progressSourceKey(source),
      label: `${consultationLabel(source)} · ${formatPatientDate(source.consultation_date)}`,
    }))
    : undefined;
  const id = options?.some(item => item.id === selectedId) ? selectedId : options?.[0]?.id;
  const consultation = consultations.find(visit => visit.id === id);
  const source = sources?.find(item => progressSourceKey(item) === id);
  const close = () => setOpen(undefined);

  async function prepare(loadMore = false) {
    setBusy(true);
    setError("");
    try {
      if (kind === "plan" && (!plans || loadMore)) {
        const { versions } = await portalAction<{ versions: PublishedPlanSummary[] }>(
          { patientId: patient.id }, "plan_history", { offset: loadMore ? plans?.length ?? 0 : 0 },
        );
        setPlans(previous => loadMore ? [...(previous ?? []), ...versions] : versions);
        setMorePlans(versions.length === 50);
        return;
      }
      if (kind === "progress" && !sources) {
        setSources(await listProgressSources(patient.id));
        return;
      }
      if (kind === "care") {
        const items = await loadSupplements();
        if (!items.length && !finalized.length) {
          setError("No hay suplementación ni indicaciones para exportar.");
          return;
        }
        setRecords(items);
      }
      setOpen(kind);
    } catch {
      setError("No pudimos cargar los documentos. Intenta de nuevo.");
    } finally {
      setBusy(false);
    }
  }

  return <fieldset className="grid min-w-0 gap-2 pb-3" aria-label="Opciones del PDF" disabled={busy}>
    <div className="flex flex-wrap items-end gap-2">
      <label className="grid min-w-0 flex-1 gap-1 text-sm">
        Tipo de documento
        <select className="nuth-input" value={kind} onChange={event => {
          setKind(event.target.value as DocumentType);
          setSelectedId("");
          setError("");
        }}>
          {Object.entries(documentTypes).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select>
      </label>
      {!!options?.length && <label className="grid min-w-0 flex-1 gap-1 text-sm">
        Documento
        <select className="nuth-input" value={id ?? ""} onChange={event => setSelectedId(event.target.value)}>
          {options.map(item => <option key={item.id} value={item.id}>{item.label}</option>)}
        </select>
      </label>}
      <button type="button" className="nuth-button-secondary" disabled={options?.length === 0}
        onClick={() => void prepare()}>
        <FileDown size={16} aria-hidden="true" />
        {busy ? "Cargando…" : options === undefined && (kind === "plan" || kind === "progress") ? "Buscar documentos" : "Preparar PDF"}
      </button>
    </div>
    {kind === "plan" && morePlans && <button type="button" className="justify-self-start text-sm underline" onClick={() => void prepare(true)}>Ver versiones anteriores</button>}
    {options?.length === 0 && <p className="text-sm text-[var(--nuth-muted)]">Sin documentos de este tipo.</p>}
    {error && <p role="alert" className="pdf-export-error">{error}</p>}
    <p className="text-sm text-[var(--nuth-muted)]">Descarga el PDF y adjúntalo en el chat de WhatsApp.</p>
    {open === "consultation" && consultation && <PdfExportDialog title="Exportar consulta"
      description={consultationLabel(consultation)} onClose={close} onDownload={design => exportConsultation(consultation, design)} />}
    {open === "plan" && id && <PlanExportDialog access={{ patientId: patient.id }} versionId={id} onClose={close} pdfOnly />}
    {open === "care" && <PatientCareExportDialog patient={patient} records={records}
      consultations={visits} finalized={finalized} onClose={close} pdfOnly />}
    {open === "progress" && source && <ProgressPdfDialog patient={patient} source={source} review={source.latest_review}
      saved={source.latest_review?.document ?? originalProgress(source)} onClose={close} />}
    {open === "evolution" && <EvolutionPdf patient={patient} getProfessionalInfo={getProfessionalInfo} onClose={close} />}
  </fieldset>;
}
