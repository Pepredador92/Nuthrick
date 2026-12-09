import { useEffect, useState } from "react";
import { PdfExportDialog } from "@/src/components/documents/PdfExportDialog";
import { formatPatientDate } from "@/src/features/patients/patientUtils";
import { loadPatientAgreements } from "@/src/services/consultations";
import type { PatientSupplementation } from "@/src/services/patientSupplementation";
import type { Patient } from "@/src/types/domain";

type ConsultationOption = { id: string; label: string };
type Props = {
  patient: Pick<Patient, "id" | "full_name" | "professional_id">;
  records: PatientSupplementation[];
  consultations: ConsultationOption[];
  finalized: ConsultationOption[];
  initialRecord?: PatientSupplementation;
  pdfOnly?: boolean;
  onClose: () => void;
};

export function PatientCareExportDialog({ patient, records, consultations, finalized, initialRecord, pdfOnly, onClose }: Props) {
  const first = initialRecord ?? records[0];
  const [includeSupplements, setIncludeSupplements] = useState(Boolean(first));
  const [includeInstructions, setIncludeInstructions] = useState(!first && finalized.length > 0);
  const [recordId, setRecordId] = useState(first?.id ?? "");
  const [consultationId, setConsultationId] = useState(finalized.find(visit => visit.id === first?.consultation_id)?.id ?? finalized[0]?.id ?? "");
  const [loaded, setLoaded] = useState<{ id: string; text?: string; error?: string }>();
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    if (!includeInstructions || !consultationId) return;
    let active = true;
    loadPatientAgreements(patient.id, consultationId).then(
      ({ text }) => { if (active) setLoaded({ id: consultationId, text: text.trim() }); },
      (cause: unknown) => {
        if (active) setLoaded({ id: consultationId, error: cause instanceof Error ? cause.message : "No pudimos cargar las indicaciones." });
      },
    );
    return () => { active = false; };
  }, [patient.id, consultationId, includeInstructions, attempt]);

  const record = includeSupplements ? records.find(row => row.id === recordId) : undefined;
  const recordConsultation = consultations.find(visit => visit.id === record?.consultation_id)?.label;
  const selectedVisit = includeInstructions ? finalized.find(visit => visit.id === consultationId) : undefined;
  const current = selectedVisit && loaded?.id === selectedVisit.id ? loaded : undefined;
  const instructions = selectedVisit && current?.text ? {
    consultationId: selectedVisit.id, consultation: selectedVisit.label, text: current.text,
  } : undefined;
  const disabled = (!record && !instructions) || (includeSupplements && !record) || (includeInstructions && !instructions);

  return <PdfExportDialog title="Exportar suplementación e indicaciones"
    description={patient.full_name} onClose={onClose} downloadDisabled={disabled}
    onDownload={async design => {
      const { downloadSupplementationPdf } = await import("@/src/features/supplements/exportSupplementation");
      await downloadSupplementationPdf(patient, record, design, recordConsultation, instructions);
    }}
    onDownloadText={pdfOnly ? undefined : async () => {
      const { downloadSupplementationText } = await import("@/src/features/supplements/exportSupplementation");
      downloadSupplementationText(patient, record, recordConsultation, instructions);
    }}>
    <div className="grid gap-3">
      <label className="flex items-center gap-2 text-sm font-semibold">
        <input type="checkbox" checked={includeSupplements} disabled={!records.length}
          onChange={event => setIncludeSupplements(event.target.checked)} /> Suplementación
      </label>
      {includeSupplements && <label className="grid gap-1 text-sm">
        Registro de suplementación
        <select className="nuth-input" value={recordId} onChange={event => {
          const id = event.target.value;
          setRecordId(id);
          const linked = records.find(row => row.id === id)?.consultation_id;
          if (linked && finalized.some(visit => visit.id === linked)) {
            setConsultationId(linked);
          }
        }}>
          {records.map(row => <option key={row.id} value={row.id}>
            {formatPatientDate(row.updated_at)} · {row.plan_title ?? row.items.map(item => item.product.name).join(", ")}
          </option>)}
        </select>
      </label>}
      <label className="flex items-center gap-2 text-sm font-semibold">
        <input type="checkbox" checked={includeInstructions} disabled={!finalized.length}
          onChange={event => setIncludeInstructions(event.target.checked)} /> Indicaciones del paciente
      </label>
      {includeInstructions && <label className="grid gap-1 text-sm">
        Consulta de las indicaciones
        <select className="nuth-input" value={consultationId} onChange={event => setConsultationId(event.target.value)}>
          {finalized.map(visit => <option key={visit.id} value={visit.id}>{visit.label}</option>)}
        </select>
      </label>}
      {includeInstructions && !current && <p role="status" className="text-sm">Cargando indicaciones…</p>}
      {current?.error && <p role="alert" className="text-sm">{current.error} <button type="button" className="underline"
        onClick={() => { setLoaded(undefined); setAttempt(value => value + 1); }}>Reintentar</button></p>}
      {current?.text === "" && <p className="text-sm">Esta consulta no tiene indicaciones guardadas.</p>}
    </div>
  </PdfExportDialog>;
}
