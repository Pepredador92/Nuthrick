import { useEffect, useState } from "react";
import { ArrowDown, ArrowUp, LockKeyhole } from "lucide-react";
import { PdfExportDialog } from "@/src/components/documents/PdfExportDialog";
import { downloadPublishedPlan, listPublishedPlanExportSections } from "@/src/services/planDocuments";
import type { PortalAccess } from "@/src/services/patientPortal";
import type { PdfDesign } from "../../../../supabase/functions/agenda/document-design";
import { planExportSectionLabels, type PlanExportSection } from "../../../../supabase/functions/agenda/plan-export-sections";

type PlanExportProps = { access: PortalAccess; versionId?: string };

export function PlanExport({ access, versionId }: PlanExportProps) {
  const [open, setOpen] = useState(false);
  return <>
    <button type="button" className="nuth-button-secondary !px-3 !py-2 !text-xs" onClick={() => setOpen(true)}>
      {"patientId" in access ? "Exportar plan" : "Descargar plan"}
    </button>
    {open && <PlanExportDialog access={access} versionId={versionId} onClose={() => setOpen(false)} />}
  </>;
}

export function PlanExportDialog({ access, versionId, onClose, pdfOnly = false }: PlanExportProps & { onClose: () => void; pdfOnly?: boolean }) {
  const patientId = "patientId" in access ? access.patientId : undefined;
  const customizable = Boolean(patientId && versionId);
  const [order, setOrder] = useState<PlanExportSection[] | null>(null);
  const [excluded, setExcluded] = useState<PlanExportSection[]>([]);
  const [loadError, setLoadError] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!patientId || !versionId) return;
    let active = true;
    listPublishedPlanExportSections({ patientId }, versionId).then(sections => {
      if (active) setOrder(sections);
    }).catch(() => {
      if (active) setLoadError(true);
    });
    return () => { active = false; };
  }, [patientId, versionId, attempt]);

  function move(from: number, to: number) {
    setOrder(current => {
      if (!current || to < 0 || to >= current.length) return current;
      const next = [...current];
      [next[from], next[to]] = [next[to], next[from]];
      return next;
    });
  }

  async function download(format: "pdf" | "txt", design?: PdfDesign) {
    try {
      const sections = order?.filter(section => !excluded.includes(section));
      await downloadPublishedPlan(access, format, versionId, design, sections);
    } catch {
      throw new Error("No pudimos generar el archivo. Intenta nuevamente.");
    }
  }

  return <PdfExportDialog
    title="Exportar plan de alimentación"
    description={customizable
      ? "Elige qué incluir y usa las flechas para cambiar el orden."
      : "Descarga el plan y sus indicaciones en PDF o como archivo de texto."}
    onClose={onClose}
    onDownload={design => download("pdf", design)}
    onDownloadText={pdfOnly ? undefined : () => download("txt")}
    downloadDisabled={customizable && order === null}
  >
    {customizable && <section aria-label="Contenido y orden del documento" className="plan-export-content">
      <div className="plan-export-fixed">
        <LockKeyhole size={16} aria-hidden="true" />
        <span>Datos del paciente</span>
        <small>Siempre al inicio</small>
      </div>
      {loadError ? <div className="plan-export-message">
        <p role="alert">No pudimos cargar las secciones del plan.</p>
        <button type="button" className="nuth-button-secondary !px-3 !py-2 !text-xs" onClick={() => {
          setLoadError(false);
          setAttempt(value => value + 1);
        }}>Reintentar</button>
      </div> : order === null ? <p role="status" className="plan-export-message">Cargando secciones…</p>
        : order.length > 0 ? <ol className="plan-export-sections">
          {order.map((section, index) => {
            const label = planExportSectionLabels[section];
            return <li key={section}>
              <label>
                <input type="checkbox" checked={!excluded.includes(section)} onChange={event => {
                  const checked = event.target.checked;
                  setExcluded(current => checked ? current.filter(item => item !== section) : [...current, section]);
                }} />
                {label}
              </label>
              <div className="plan-export-move">
                <button type="button" aria-label={`Subir ${label}`} disabled={index === 0} onClick={() => move(index, index - 1)}><ArrowUp size={16} aria-hidden="true" /></button>
                <button type="button" aria-label={`Bajar ${label}`} disabled={index === order.length - 1} onClick={() => move(index, index + 1)}><ArrowDown size={16} aria-hidden="true" /></button>
              </div>
            </li>;
          })}
        </ol> : <p className="plan-export-message">Este plan solo contiene los datos del paciente.</p>}
    </section>}
  </PdfExportDialog>;
}
