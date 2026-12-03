import { useEffect, useState, type FormEvent } from 'react';
import { prospectAdminRequest, prospectMessageLimit, type ProspectFaq } from './api';

type Draft = Pick<ProspectFaq, 'question' | 'answer' | 'position' | 'active'> & Partial<Pick<ProspectFaq, 'id' | 'revision'>>;
const blank: Draft = { question: '', answer: '', position: 10, active: true };

function FaqForm({ initial, onSave, onCancel }: { initial: Draft; onSave: (faq: ProspectFaq) => void; onCancel: () => void }) {
  const [draft, setDraft] = useState(initial);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;
    setError('');
    setSaving(true);
    try {
      const faq = await prospectAdminRequest<ProspectFaq>('save_faq', draft);
      onSave(faq);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'No pudimos guardar la respuesta.');
    } finally {
      setSaving(false);
    }
  }

  return <form className="admin-card space-y-4" onSubmit={save}>
    <h2>{initial.id ? 'Editar respuesta' : 'Nueva respuesta'}</h2>
    <label className="block text-sm">Pregunta que verá el visitante
      <input className="nuth-input mt-1" required maxLength={140} value={draft.question}
        onChange={event => setDraft({ ...draft, question: event.target.value })} />
    </label>
    <label className="block text-sm">Respuesta
      <textarea className="nuth-input mt-1" required rows={4} maxLength={prospectMessageLimit} value={draft.answer}
        onChange={event => setDraft({ ...draft, answer: event.target.value })} />
    </label>
    <div className="flex flex-wrap items-end gap-4">
      <label className="text-sm">Orden
        <input className="nuth-input mt-1 !w-24" type="number" min={0} max={999} required value={draft.position}
          onChange={event => setDraft({ ...draft, position: Number(event.target.value) })} />
        <span className="prospect-muted mt-1 block text-xs">Los números menores aparecen primero.</span>
      </label>
      <label className="flex items-center gap-2 pb-1 text-sm">
        <input type="checkbox" checked={draft.active} onChange={event => setDraft({ ...draft, active: event.target.checked })} />
        Mostrar en el chat público
      </label>
    </div>
    {error && <p className="text-sm text-red-700" role="alert">{error}</p>}
    <div className="flex flex-wrap gap-2">
      <button type="submit" className="admin-button" disabled={saving || !draft.question.trim() || !draft.answer.trim()}>{saving ? 'Guardando…' : 'Guardar respuesta'}</button>
      <button type="button" className="admin-button secondary" onClick={onCancel} disabled={saving}>Cancelar</button>
    </div>
  </form>;
}

function byPosition(left: ProspectFaq, right: ProspectFaq) {
  return left.position - right.position || left.question.localeCompare(right.question, 'es') || left.id.localeCompare(right.id);
}

export function ProspectFaqSettings() {
  const [items, setItems] = useState<ProspectFaq[] | null>(null);
  const [editing, setEditing] = useState<Draft | null>(null);
  const [deleting, setDeleting] = useState<ProspectFaq | null>(null);
  const [busy, setBusy] = useState(false);
  const [retry, setRetry] = useState(0);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    void prospectAdminRequest<ProspectFaq[]>('faqs', {}, controller.signal).then(data => {
      if (!controller.signal.aborted) { setItems(data.toSorted(byPosition)); setError(''); }
    }).catch(error => { if (!controller.signal.aborted) setError(error.message); });
    return () => controller.abort();
  }, [retry]);

  async function remove(faq: ProspectFaq) {
    if (busy) return;
    setBusy(true);
    setNotice('');
    setError('');
    try {
      await prospectAdminRequest('delete_faq', { id: faq.id, revision: faq.revision });
      setItems(current => current?.filter(item => item.id !== faq.id) ?? []);
      setDeleting(null);
      setNotice('Respuesta eliminada del chat.');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'No pudimos eliminar la respuesta.');
    } finally {
      setBusy(false);
    }
  }

  return <div className="space-y-4">
    {editing && <FaqForm key={editing.id ?? 'new'} initial={editing} onCancel={() => setEditing(null)} onSave={item => {
      setItems(current => [...(current ?? []).filter(row => row.id !== item.id), item].sort(byPosition));
      setEditing(null);
      setNotice('Respuesta guardada.');
    }} />}
    <section className="admin-card">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div><h2>Preguntas del chat público</h2><p className="admin-note">El visitante verá la respuesta al seleccionar su pregunta.</p></div>
        <button type="button" className="admin-button" disabled={!!editing || !!deleting || !items} onClick={() => {
          setNotice('');
          setEditing({ ...blank, position: Math.min(999, (items?.at(-1)?.position ?? 0) + 10) });
        }}>Nueva respuesta</button>
      </header>
      {error && <p className="mt-3 text-sm text-red-700" role="alert">{error} <button type="button" className="underline" onClick={() => setRetry(current => current + 1)}>Actualizar lista</button></p>}
      {notice && <p className="mt-3 text-sm text-[#187b50]" role="status">{notice}</p>}
      {!items && !error && <p className="admin-note" role="status">Cargando respuestas…</p>}
      {items?.length === 0 && <p className="admin-note">Aún no hay preguntas configuradas.</p>}
      {items && <ul className="mt-3 grid divide-y divide-[#d7e2da]">
        {items.map(item => <li key={item.id} className="py-3">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-[min(100%,16rem)] flex-1">
              <h3 className="break-words text-sm font-semibold">{item.question}</h3>
              <p className="prospect-muted mt-1 whitespace-pre-wrap break-words text-sm">{item.answer}</p>
              <p className="prospect-muted mt-2 text-xs">{item.active ? 'Visible' : 'Oculta'} · Orden {item.position}</p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button type="button" className="admin-button secondary" disabled={!!editing || !!deleting} onClick={() => { setEditing(item); setNotice(''); }}>Editar</button>
              <button type="button" className="admin-link" disabled={!!editing || !!deleting}
                onClick={() => { setDeleting(item); setNotice(''); }}>Quitar</button>
            </div>
          </div>
          {deleting?.id === item.id && <div className="mt-3 space-y-2" role="group" aria-label="Confirmar eliminación">
            <p className="text-sm">¿Quitar esta pregunta y su respuesta del chat público?</p>
            <div className="flex flex-wrap gap-2">
              <button type="button" className="admin-button" disabled={busy} onClick={() => void remove(item)}>{busy ? 'Eliminando…' : 'Eliminar respuesta'}</button>
              <button type="button" className="admin-button secondary" onClick={() => setDeleting(null)} disabled={busy}>Cancelar</button>
            </div>
          </div>}
        </li>)}
      </ul>}
    </section>
  </div>;
}
