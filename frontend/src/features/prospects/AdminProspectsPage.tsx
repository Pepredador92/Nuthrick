import { useCallback, useDeferredValue, useRef, useState, type FormEvent } from 'react';
import { CheckCheck, RotateCcw, Send } from 'lucide-react';
import { Heading } from '@/src/features/admin/AdminPages';
import { supportDate } from '@/src/features/support/api';
import '@/src/features/support/support.css';
import {
  prospectAdminRequest, prospectInboxChanged, prospectInboxSize, prospectMessageLimit, prospectStatuses,
  type ProspectDetail, type ProspectStatus, type ProspectThread,
} from './api';
import { ProspectGuideSettings } from './ProspectGuideSettings';
import { ProspectTranscript } from './ProspectTranscript';
import { useProspectPolling } from './useProspectPolling';
import './prospects.css';

function ThreadConversation({ threadId }: { threadId: string }) {
  const [detail, setDetail] = useState<ProspectDetail<ProspectThread> | null>(null);
  const [draft, setDraft] = useState('');
  const [busy, setBusy] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [actionError, setActionError] = useState('');
  const lock = useRef(false);
  const latestSeq = useRef<number | undefined>(undefined);
  const requests = useRef(0);
  const attempt = useRef<{ body: string; key: string } | null>(null);

  const reload = useCallback(async (signal?: AbortSignal) => {
    const current = ++requests.current;
    try {
      const next = await prospectAdminRequest<ProspectDetail<ProspectThread>>('detail', { threadId }, signal);
      if (!signal?.aborted && requests.current === current) {
        setDetail(next);
        setLoadError('');
        const seq = next.messages.at(-1)?.seq;
        if (latestSeq.current !== seq) {
          latestSeq.current = seq;
          window.dispatchEvent(new Event(prospectInboxChanged));
        }
      }
    } catch (cause) {
      if (!signal?.aborted && requests.current === current) setLoadError(cause instanceof Error ? cause.message : 'No pudimos cargar el chat.');
    }
  }, [threadId]);
  useProspectPolling(reload);

  async function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const body = draft.trim();
    if (!detail || !body || lock.current) return;
    lock.current = true;
    setBusy(true);
    setActionError('');
    if (attempt.current?.body !== body) attempt.current = { body, key: crypto.randomUUID() };
    try {
      await prospectAdminRequest('send', { threadId, body, clientKey: attempt.current.key, revision: detail.thread.revision });
      setDraft('');
      attempt.current = null;
    } catch (cause) {
      setActionError(cause instanceof Error ? cause.message : 'No pudimos enviar la respuesta.');
    } finally {
      await reload();
      setBusy(false);
      lock.current = false;
    }
  }

  async function changeStatus(status: Extract<ProspectStatus, 'new' | 'resolved'>) {
    if (!detail || lock.current) return;
    lock.current = true;
    setBusy(true);
    setActionError('');
    try {
      await prospectAdminRequest('status', { threadId, status, revision: detail.thread.revision });
      window.dispatchEvent(new Event(prospectInboxChanged));
    } catch (cause) {
      setActionError(cause instanceof Error ? cause.message : 'No pudimos actualizar la conversación.');
    } finally {
      await reload();
      setBusy(false);
      lock.current = false;
    }
  }

  return <section className="admin-card min-w-0 !overflow-hidden !p-0" aria-label="Conversación del prospecto">
    {!detail && !loadError && <p className="p-5 text-sm" role="status">Cargando conversación…</p>}
    {loadError && <p className="p-4 text-sm text-red-700" role="alert">{loadError} <button type="button" className="underline" onClick={() => void reload()}>Reintentar</button></p>}
    {detail && <>
      <header className="flex flex-wrap items-start justify-between gap-3 border-b border-[#dbe5df] p-4">
        <div className="min-w-0">
          <h2 className="break-words font-semibold">{detail.thread.contact_name ?? 'Visitante del landing'}</h2>
          <div className="mt-2 grid gap-1 text-sm">
            {detail.thread.email && <a className="admin-link break-all" href={`mailto:${encodeURIComponent(detail.thread.email).replace('%40', '@')}`}>{detail.thread.email}</a>}
            {detail.thread.phone && <a className="admin-link" href={`https://wa.me/${detail.thread.phone.slice(1)}`} target="_blank" rel="noreferrer">WhatsApp · {detail.thread.phone}</a>}
            {!detail.thread.email && !detail.thread.phone && <p className="prospect-muted">Sin datos de contacto</p>}
          </div>
          <p className="prospect-muted mt-1 text-xs">{prospectStatuses[detail.thread.status]}</p>
        </div>
        {detail.thread.status === 'resolved'
          ? <button type="button" className="admin-button secondary" disabled={busy} onClick={() => void changeStatus('new')}><RotateCcw size={15} aria-hidden="true" />Reabrir</button>
          : <button type="button" className="admin-button secondary" disabled={busy} onClick={() => void changeStatus('resolved')}><CheckCheck size={15} aria-hidden="true" />Marcar resuelta</button>}
      </header>
      <ProspectTranscript detail={detail} own="team" onOlder={before => prospectAdminRequest('detail', { threadId, before })} />
      {actionError && <p className="px-4 pb-3 text-sm text-red-700" role="alert">{actionError}</p>}
      {detail.thread.status !== 'resolved' && <form className="prospect-composer space-y-2 border-t border-[#dbe5df] p-4" onSubmit={send}>
        <label className="block text-sm font-medium">Tu respuesta
          <textarea className="nuth-input mt-1" rows={3} value={draft} maxLength={prospectMessageLimit} required
            disabled={busy} onChange={event => setDraft(event.target.value)} />
        </label>
        <button className="admin-button" disabled={!draft.trim() || busy}><Send size={15} aria-hidden="true" />Enviar respuesta</button>
      </form>}
    </>}
  </section>;
}

function ProspectInbox() {
  const [threads, setThreads] = useState<ProspectThread[] | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [status, setStatus] = useState('');
  const [search, setSearch] = useState('');
  const [offset, setOffset] = useState(0);
  const [error, setError] = useState('');
  const query = useDeferredValue(search);
  const requests = useRef(0);

  const load = useCallback(async (signal?: AbortSignal) => {
    const current = ++requests.current;
    try {
      const { items } = await prospectAdminRequest<{ items: ProspectThread[] }>('inbox', { offset, search: query, status }, signal);
      if (!signal?.aborted && requests.current === current) { setThreads(items); setError(''); }
    } catch (cause) {
      if (!signal?.aborted && requests.current === current) setError(cause instanceof Error ? cause.message : 'No pudimos cargar la bandeja.');
    }
  }, [offset, query, status]);
  useProspectPolling(load, { watchInbox: true });

  return <>
    <div className="mb-4 flex flex-wrap items-end gap-3">
      <label className="min-w-0 flex-1 text-sm">Buscar conversación
        <input className="nuth-input mt-1" placeholder="Nombre, correo, WhatsApp o mensaje" value={search}
          onChange={event => { setSearch(event.target.value); setOffset(0); }} />
      </label>
      <label className="text-sm">Estado
        <select className="nuth-input mt-1" value={status} onChange={event => { setStatus(event.target.value); setOffset(0); }}>
          <option value="">Todos</option>
          {Object.entries(prospectStatuses).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
        </select>
      </label>
      <button type="button" className="admin-button secondary" onClick={() => void load()}>Actualizar</button>
    </div>
    {error && <p className="mb-3 text-sm text-red-700" role="alert">{error}</p>}
    <div className="support-admin-grid">
      <section className="admin-card !p-3" aria-label="Bandeja de prospectos">
        {!threads && !error && <p className="p-3 text-sm" role="status">Cargando conversaciones…</p>}
        {threads?.length === 0 && <p className="prospect-muted p-3 text-sm">No hay conversaciones con estos filtros.</p>}
        {threads && <ul className="max-h-[65dvh] space-y-2 overflow-auto">
          {threads.map(thread => <li key={thread.id}>
            <button type="button" className="prospect-thread" aria-pressed={selected === thread.id} onClick={() => setSelected(thread.id)}>
              <span className="flex flex-wrap items-center gap-2">
                <strong className="min-w-0 break-words">{thread.contact_name ?? thread.email ?? thread.phone ?? 'Visitante'}</strong>
                {thread.unread && <span className="rounded-full bg-[#efbd6b] px-2 text-xs font-semibold text-[#173d36]">Sin leer</span>}
              </span>
              <span className="prospect-muted mt-1 block text-xs">{prospectStatuses[thread.status]} · {supportDate(thread.updated_at)}</span>
              <span className="mt-2 block truncate text-sm">{thread.preview}</span>
            </button>
          </li>)}
        </ul>}
        {threads && (offset > 0 || threads.length === prospectInboxSize) && <div className="mt-3 flex items-center justify-between gap-2">
          <button type="button" className="admin-link" disabled={!offset} onClick={() => setOffset(current => Math.max(0, current - prospectInboxSize))}>Anterior</button>
          <button type="button" className="admin-link" disabled={threads.length < prospectInboxSize} onClick={() => setOffset(current => current + prospectInboxSize)}>Siguiente</button>
        </div>}
      </section>
      {selected ? <ThreadConversation key={selected} threadId={selected} />
        : <p className="admin-card prospect-muted text-sm">Selecciona una conversación para responder.</p>}
    </div>
  </>;
}

export function AdminProspectsPage() {
  const [tab, setTab] = useState<'inbox' | 'guide'>('inbox');
  return <>
    <Heading eyebrow="Atención" title="Atención a prospectos" text="Responde a quienes escriben desde la página de inicio." />
    <nav aria-label="Secciones de atención a prospectos" className="mb-5 flex flex-wrap gap-2">
      <button type="button" className={`admin-button ${tab === 'inbox' ? '' : 'secondary'}`} aria-pressed={tab === 'inbox'}
        onClick={() => setTab('inbox')}>Conversaciones</button>
      <button type="button" className={`admin-button ${tab === 'guide' ? '' : 'secondary'}`} aria-pressed={tab === 'guide'}
        onClick={() => setTab('guide')}>Guía automática</button>
    </nav>
    {tab === 'inbox' ? <ProspectInbox /> : <ProspectGuideSettings />}
  </>;
}
