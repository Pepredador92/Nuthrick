import { useEffect, useId, useRef, useState } from "react";
import { CalendarDays, ClipboardList, Leaf, Link2, MessageCircle, Plus, X } from "lucide-react";
import { Link } from "react-router-dom";
import type { PdfDesign } from "@/src/components/documents/PdfDesignSelector";
import type { ProfessionalDocumentInfo } from "@/src/features/consultations/exportText";
import { consultationLabel, formatPatientDate } from "@/src/features/patients/patientUtils";
import { agendaConfirmationState, agendaDate } from "@/src/services/agenda";
import { appointmentInvitation, canConfirmAttendance, listAppointments, type Appointment } from "@/src/services/appointments";
import { loadPatientAgreements } from "@/src/services/consultations";
import { listPatientSupplementation, type PatientSupplementation } from "@/src/services/patientSupplementation";
import { portalAction, portalLink, type PortalView } from "@/src/services/patientPortal";
import type { Consultation, Patient } from "@/src/types/domain";
import { supplementDocumentDirections } from "../../../../supabase/functions/_shared/supplements";
import { PatientWhatsAppDocuments } from "./PatientWhatsAppDocuments";
import "./PatientWhatsAppDialog.css";

type Props = {
  patient: Patient;
  phone: string;
  consultations: Consultation[];
  exportConsultation: (consultation: Consultation, design: PdfDesign) => Promise<void>;
  getProfessionalInfo: () => Promise<ProfessionalDocumentInfo>;
  onClose: () => void;
};

export function PatientWhatsAppDialog({ patient, phone, consultations, exportConsultation, getProfessionalInfo, onClose }: Props) {
  const titleId = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [configureLink, setConfigureLink] = useState(false);
  const [records, setRecords] = useState<PatientSupplementation[]>();
  const [recordId, setRecordId] = useState("");
  const [appointments, setAppointments] = useState<Appointment[]>();
  const [appointmentId, setAppointmentId] = useState("");
  const visits = consultations.map(visit => ({
    id: visit.id,
    label: `${consultationLabel(visit)} · ${formatPatientDate(visit.consultation_date)}`,
  }));
  const finalized = visits.filter((_, index) => consultations[index].status === "completed");
  const [visitId, setVisitId] = useState(finalized[0]?.id ?? "");
  const record = records?.find(item => item.id === recordId);
  const appointment = appointments?.find(item => item.id === appointmentId);

  useEffect(() => {
    const element = dialog.current;
    const previous = document.activeElement as HTMLElement | null;
    element?.showModal?.();
    return () => {
      if (element?.open) element.close();
      if (previous?.isConnected) previous.focus();
    };
  }, []);

  function append(text: string) {
    const firstName = patient.full_name.trim().split(/\s+/)[0];
    const greeting = firstName ? `Hola, ${firstName}.` : "Hola.";
    setMessage(current => [current.trim() || greeting, text].join("\n\n"));
  }

  async function prepare(action: () => Promise<void>) {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await action();
    } catch {
      setError("No pudimos cargar el contenido. Intenta de nuevo.");
    } finally {
      setBusy(false);
    }
  }

  async function loadSupplements() {
    if (records) return records;
    const items = await listPatientSupplementation(patient.id);
    setRecords(items);
    setRecordId(items[0]?.id ?? "");
    return items;
  }

  async function loadAppointments() {
    const { appointments: rows } = await listAppointments(patient.id);
    const upcoming = rows.filter(item => item.status === "confirmed" && !item.requires_confirmation && Date.parse(item.starts_at) > Date.now())
      .sort((a, b) => Date.parse(a.starts_at) - Date.parse(b.starts_at));
    setAppointments(upcoming);
    setAppointmentId(upcoming[0]?.id ?? "");
  }

  async function addReminder() {
    if (!appointment || Date.parse(appointment.starts_at) <= Date.now()) {
      setNotice("Esta cita ya pasó. Vuelve a consultar las próximas citas.");
      setAppointments(undefined);
      return;
    }
    const { url: invitation } = await appointmentInvitation(appointment.id);
    const state = agendaConfirmationState(appointment);
    const confirmAttendance = canConfirmAttendance(appointment, Date.now()) && state !== "patient" && state !== "both";
    const date = agendaDate(appointment.starts_at, appointment.timezone);
    const nextStep = confirmAttendance
      ? "¿Me confirmas si podrás venir? Puedes hacerlo aquí:"
      : "Te dejo el enlace por si quieres revisar los detalles:";
    append(`Te escribo para recordarte tu cita del ${date} (${appointment.timezone}).\n\n${nextStep} ${invitation}`);
  }

  const text = message.trim();
  const query = text ? `?${new URLSearchParams({ text })}` : "";
  const url = `https://wa.me/${phone.slice(1)}${query}`;

  return <dialog ref={dialog} className="pdf-export-dialog patient-whatsapp-dialog" aria-labelledby={titleId}
    open={typeof HTMLDialogElement === "undefined" || !HTMLDialogElement.prototype.showModal}
    onCancel={event => {
      if (event.target !== event.currentTarget) return;
      event.preventDefault();
      onClose();
    }}>
    <div className="pdf-export-shell patient-whatsapp">
      <header>
        <div>
          <h2 id={titleId}>Contactar por WhatsApp</h2>
          <p>{patient.full_name} · {phone}</p>
        </div>
        <button type="button" aria-label="Cerrar mensaje" onClick={onClose}><X size={20} /></button>
      </header>
      <div className="pdf-export-body patient-whatsapp-body">
        <fieldset className="patient-whatsapp-actions" disabled={busy}>
          <legend>Agregar al mensaje</legend>
          <div className="patient-whatsapp-row">
            <span className="patient-whatsapp-row-title"><ClipboardList size={17} aria-hidden="true" /> Indicaciones entre consultas</span>
            {finalized.length > 0 ? <>
              <select className="nuth-input" aria-label="Consulta de origen" value={visitId} onChange={event => setVisitId(event.target.value)}>
                {finalized.map(visit => <option key={visit.id} value={visit.id}>{visit.label}</option>)}
              </select>
            <button type="button" className="patient-whatsapp-action" aria-label="Agregar indicaciones entre consultas" onClick={() => void prepare(async () => {
              const { text: agreements } = await loadPatientAgreements(patient.id, visitId);
              if (!agreements.trim()) {
                setNotice("Esta consulta no tiene indicaciones para el paciente.");
                return;
              }
              append(`Te dejo lo que acordamos en consulta para que lo tengas a mano.\n\n${agreements.trim()}`);
            })}><Plus size={16} aria-hidden="true" /> Agregar</button>
            </> : <p className="patient-whatsapp-muted">Sin consultas finalizadas.</p>}
          </div>
          <div className="patient-whatsapp-row">
            <span className="patient-whatsapp-row-title"><Leaf size={17} aria-hidden="true" /> Suplementación</span>
            {!records && <button type="button" className="patient-whatsapp-action" onClick={() => void prepare(async () => {
              await loadSupplements();
            })}>Elegir registro</button>}
            {records?.length === 0 && <p className="patient-whatsapp-muted">Sin registros guardados.</p>}
            {!!records?.length &&
              <select className="nuth-input" aria-label="Registro de suplementación" value={recordId} onChange={event => setRecordId(event.target.value)}>
                {records.map(item => <option key={item.id} value={item.id}>
                  {formatPatientDate(item.updated_at)} · {item.plan_title ?? item.items.map(supplement => supplement.product.name).join(", ")}
                </option>)}
              </select>}
            {record && <button type="button" className="patient-whatsapp-action" aria-label="Agregar suplementación" onClick={() => {
              const directions = record.items.map(item => `${item.product.name}: ${supplementDocumentDirections(item)}`).join("\n");
              append(`Te comparto cómo tomar los suplementos que acordamos.\n\n${directions}`);
            }}><Plus size={16} aria-hidden="true" /> Agregar</button>}
          </div>
          <div className="patient-whatsapp-row patient-whatsapp-inline">
            <span className="patient-whatsapp-row-title"><Link2 size={17} aria-hidden="true" /> Superlink</span>
            <button type="button" className="patient-whatsapp-action" aria-label="Agregar Superlink" onClick={() => void prepare(async () => {
              const view = await portalAction<PortalView>({ patientId: patient.id }, "view");
              const available = view.enabled && view.link && (!view.expiresAt || Date.parse(view.expiresAt) > Date.now());
              setConfigureLink(!available);
              if (available && view.link) append(`Te dejo tu enlace para que puedas consultar tu plan y ver cómo vas: ${portalLink(view.link)}`);
            })}><Plus size={16} aria-hidden="true" /> Agregar</button>
            {configureLink && <p className="patient-whatsapp-muted">
              <Link className="underline" to={`/app/patients/${patient.id}/portal?tab=access`}>Configurar Superlink</Link>
            </p>}
          </div>
          <div className="patient-whatsapp-row">
            <span className="patient-whatsapp-row-title"><CalendarDays size={17} aria-hidden="true" /> Recordatorio de cita</span>
            {!appointments && <button type="button" className="patient-whatsapp-action"
              onClick={() => void prepare(loadAppointments)}>Elegir cita</button>}
            {appointments?.length === 0 && <p className="patient-whatsapp-muted">Sin citas confirmadas.</p>}
            {!!appointments?.length &&
              <select className="nuth-input" aria-label="Cita" value={appointmentId} onChange={event => setAppointmentId(event.target.value)}>
                {appointments.map(item => <option key={item.id} value={item.id}>
                  {agendaDate(item.starts_at, item.timezone)} · {item.modality === "online" ? "En línea" : "Presencial"}
                </option>)}
              </select>}
            {appointment && <button type="button" className="patient-whatsapp-action" aria-label="Agregar recordatorio"
              onClick={() => void prepare(addReminder)}><Plus size={16} aria-hidden="true" /> Agregar</button>}
          </div>
          {busy && <p role="status" className="patient-whatsapp-muted">Cargando…</p>}
          {notice && <p role="status" className="patient-whatsapp-muted">{notice}</p>}
          {error && <p role="alert" className="pdf-export-error">{error}</p>}
        </fieldset>
        <div className="patient-whatsapp-composer">
        <label className="patient-whatsapp-message">
          Mensaje
          <textarea className="nuth-input" rows={7} value={message} onChange={event => setMessage(event.target.value)}
            placeholder="Escribe un mensaje…" />
        </label>
        <details className="patient-whatsapp-pdf">
          <summary>PDF para adjuntar</summary>
          <PatientWhatsAppDocuments patient={patient} consultations={consultations} loadSupplements={loadSupplements}
            exportConsultation={exportConsultation} getProfessionalInfo={getProfessionalInfo} />
        </details>
        </div>
      </div>
      <footer>
        <button type="button" className="nuth-button-secondary" onClick={onClose}>Cerrar</button>
        <a className="nuth-button" href={url} target="_blank" rel="noopener noreferrer">
          <MessageCircle size={17} aria-hidden="true" /> Abrir WhatsApp
        </a>
      </footer>
    </div>
  </dialog>;
}
