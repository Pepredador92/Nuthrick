import { useState } from "react";
import { PdfExportDialog } from "@/src/components/documents/PdfExportDialog";
import { downloadPublishedPlan } from "@/src/services/planDocuments";
import type { PortalAccess } from "@/src/services/patientPortal";

export function PlanExport({ access, versionId }: { access: PortalAccess; versionId?: string }) {
  const [open, setOpen] = useState(false);
  const download = async (...args: Parameters<typeof downloadPublishedPlan>) => {
    try { await downloadPublishedPlan(...args); }
    catch { throw new Error("No pudimos generar el archivo. Intenta nuevamente."); }
  };
  return <>
    <button type="button" className="nuth-button-secondary !px-3 !py-2 !text-xs" onClick={() => setOpen(true)}>
      {"patientId" in access ? "Exportar plan" : "Descargar plan"}
    </button>
    {open && <PdfExportDialog
      title="Exportar plan de alimentación"
      description="Descarga el plan y sus indicaciones en PDF o como archivo de texto."
      onClose={() => setOpen(false)}
      onDownload={design => download(access, "pdf", versionId, design)}
      onDownloadText={() => download(access, "txt", versionId)}
    />}
  </>;
}
