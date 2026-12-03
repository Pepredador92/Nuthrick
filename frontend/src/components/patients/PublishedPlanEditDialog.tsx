import { useRef, useState } from 'react';
import { ClinicalTaskDialog } from '@/src/components/consultations/ClinicalTaskDialog';
import { portalAction, PortalError } from '@/src/services/patientPortal';
import type { PublishedPlanSummary } from '@/src/services/planDocuments';
import { publishedPlanTextLimit, type PublishedPlanEditor } from '../../../../supabase/functions/agenda/published-plan-edits';

export function PublishedPlanEditDialog({patientId, version, original, onSaved, onClose}: {
  patientId: string;
  version: PublishedPlanSummary;
  original: PublishedPlanEditor;
  onSaved: (version: PublishedPlanSummary) => void;
  onClose: () => void;
}) {
  const [days, setDays] = useState(() => original.days.map(day => day.text));
  const [instructions, setInstructions] = useState(original.instructions);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const saving = useRef(false);
  const attempt = useRef<{body: string; key: string} | null>(null);
  const changes = Object.fromEntries(days.flatMap((value, index) =>
    value === original.days[index]?.text ? [] : [[index, value]]));
  const editedMenus = Object.values(changes);
  const dirty = editedMenus.length > 0 || instructions !== original.instructions;
  const invalid = instructions.length > publishedPlanTextLimit ||
    editedMenus.some(value => !value.trim() || value.length > publishedPlanTextLimit);

  async function save() {
    if (!dirty || invalid || saving.current) return;
    saving.current = true;
    setBusy(true);
    setError('');
    const payload = {versionId:version.id, days:changes, instructions};
    const body = JSON.stringify(payload);
    if (attempt.current?.body !== body) attempt.current = {body, key:crypto.randomUUID()};
    try {
      const result = await portalAction<{version: PublishedPlanSummary}>({patientId}, 'revise_plan_version', {
        ...payload, editKey:attempt.current.key,
      });
      onSaved(result.version);
    } catch (cause) {
      setError(cause instanceof PortalError ? cause.message : 'No pudimos guardar la nueva versión. Inténtalo de nuevo.');
    } finally {
      saving.current = false;
      setBusy(false);
    }
  }

  return <ClinicalTaskDialog open busy={busy} title={`Editar plan · v${version.version_number}`}
    description="Guarda una nueva versión en el historial. Podrás compartirla desde su tarjeta."
    showSaveConsultation={false} onClose={onClose}
    footer={<><button type="button" className="nuth-button-secondary" onClick={onClose} disabled={busy}>Cancelar</button>
      <button type="button" className="nuth-button" disabled={busy || !dirty || invalid} onClick={() => void save()}>{busy ? 'Guardando…' : 'Guardar nueva versión'}</button></>}>
    <div className="space-y-4">
      <p className="text-sm text-[var(--nuth-muted)]">Para recalcular porciones, calorías o macros, utiliza el Taller de dietas.</p>
      {original.days.map(({name}, index) => (
        <label key={index} className="block text-sm font-semibold">
          {name}
          <textarea className="nuth-input mt-2 min-h-28 w-full resize-y font-normal" rows={6}
            maxLength={publishedPlanTextLimit} value={days[index]} disabled={busy}
            onChange={event => {
              const value = event.target.value;
              setDays(current => current.map((day, i) => i === index ? value : day));
            }} />
        </label>
      ))}
      <label className="block text-sm font-semibold">
        Indicaciones para el paciente <span className="font-normal text-[var(--nuth-muted)]">· Opcional</span>
        <textarea className="nuth-input mt-2 min-h-24 w-full resize-y font-normal" rows={4}
          maxLength={publishedPlanTextLimit} value={instructions} disabled={busy}
          onChange={event => setInstructions(event.target.value)} />
      </label>
      {original.hasShoppingList && editedMenus.length > 0 && <p role="status" className="text-sm text-[var(--nuth-muted)]">La lista de compras corresponde al menú original. Para incluir una lista actualizada, prepara el menú en el Taller de dietas.</p>}
      {invalid && <p role="alert" className="text-sm text-red-700">Cada menú editado debe contener texto y tener un máximo de 12,000 caracteres.</p>}
      {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
    </div>
  </ClinicalTaskDialog>;
}
