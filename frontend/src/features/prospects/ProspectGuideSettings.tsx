import { useEffect, useState, type FormEvent } from 'react';
import { prospectAdminRequest, type ProspectGuideCopy } from './api';

function CopyForm({ initial, onSaved, onCancel }: {
  initial: ProspectGuideCopy; onSaved: (copy: ProspectGuideCopy) => void; onCancel: () => void;
}) {
  const [body, setBody] = useState(initial.body);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!body.trim() || saving) return;
    setSaving(true);
    setError('');
    try {
      onSaved(await prospectAdminRequest<ProspectGuideCopy>('save_guide_copy', { step: initial.step, body, revision: initial.revision }));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'No pudimos guardar este mensaje.');
    } finally {
      setSaving(false);
    }
  }

  return <form className="admin-card space-y-3" onSubmit={save}>
    <h2>{initial.label}</h2>
    <label className="block text-sm">Mensaje automático
      <textarea className="nuth-input mt-1" rows={4} required maxLength={1200} value={body}
        onChange={event => setBody(event.target.value)} disabled={saving} />
    </label>
    {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
    <div className="flex flex-wrap gap-2">
      <button type="submit" className="admin-button" disabled={saving || !body.trim()}>{saving ? 'Guardando…' : 'Guardar mensaje'}</button>
      <button type="button" className="admin-button secondary" disabled={saving} onClick={onCancel}>Cancelar</button>
    </div>
  </form>;
}

export function ProspectGuideSettings() {
  const [copies, setCopies] = useState<ProspectGuideCopy[] | null>(null);
  const [editing, setEditing] = useState<ProspectGuideCopy | null>(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [reload, setReload] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    void prospectAdminRequest<ProspectGuideCopy[]>('guide_copy', {}, controller.signal).then(data => {
      if (!controller.signal.aborted) { setCopies(data); setError(''); }
    }).catch(cause => {
      if (!controller.signal.aborted) setError(cause instanceof Error ? cause.message : 'No pudimos cargar la guía.');
    });
    return () => controller.abort();
  }, [reload]);

  return <div className="space-y-4">
    {editing && <CopyForm key={editing.step} initial={editing} onCancel={() => setEditing(null)} onSaved={item => {
      setCopies(current => current?.map(copy => copy.step === item.step ? item : copy) ?? [item]);
      setEditing(null);
      setNotice('Mensaje guardado.');
    }} />}
    <section className="admin-card">
      <h2>Mensajes de la guía automática</h2>
      <p className="admin-note">Se muestran conforme el prospecto elige un tema. El costo de la expansión se consulta en el catálogo comercial; los créditos de IA se recargan por separado.</p>
      {error && <p role="alert" className="mt-3 text-sm text-red-700">{error} <button type="button" className="underline" onClick={() => setReload(current => current + 1)}>Reintentar</button></p>}
      {notice && <p role="status" className="mt-3 text-sm text-[#187b50]">{notice}</p>}
      {!copies && !error && <p role="status" className="admin-note">Cargando mensajes…</p>}
      {copies && <ul className="mt-3 grid divide-y divide-[#d7e2da]">
        {copies.map(copy => <li key={copy.step} className="flex flex-wrap items-start justify-between gap-3 py-3">
          <div className="min-w-[min(100%,16rem)] flex-1">
            <h3 className="font-semibold">{copy.label}</h3>
            <p className="prospect-muted mt-1 whitespace-pre-wrap break-words text-sm">{copy.body}</p>
          </div>
          <button type="button" className="admin-button secondary" disabled={!!editing} onClick={() => { setEditing(copy); setNotice(''); }} aria-label={`Editar ${copy.label}`}>Editar</button>
        </li>)}
      </ul>}
    </section>
  </div>;
}
