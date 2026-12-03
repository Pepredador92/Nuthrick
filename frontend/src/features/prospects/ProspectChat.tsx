/* eslint-disable @next/next/no-html-link-for-pages -- The privacy page is served across the public app boundary. */
"use client";

import { useCallback, useEffect, useId, useRef, useState, type FormEvent } from 'react';
import { Headphones, Send, X } from 'lucide-react';
import { SupportLauncher } from '@/src/features/support/SupportLauncher';
import { prospectMessageLimit, prospectRequest, prospectSession, type ProspectDetail, type PublicFaq } from './api';
import { ProspectTranscript } from './ProspectTranscript';
import { useProspectPolling } from './useProspectPolling';
import './prospects.css';

export function ProspectChat() {
  const [open, setOpen] = useState(false);
  const [token, setToken] = useState<string | null>(null);
  const [faqs, setFaqs] = useState<PublicFaq[]>([]);
  const [faqError, setFaqError] = useState(false);
  const [faqRetry, setFaqRetry] = useState(0);
  const [selectedFaq, setSelectedFaq] = useState<string | null>(null);
  const [detail, setDetail] = useState<ProspectDetail | null>(null);
  const [message, setMessage] = useState('');
  const [email, setEmail] = useState<string | null>(null);
  const [showEmail, setShowEmail] = useState(false);
  const [busy, setBusy] = useState<'send' | 'contact' | null>(null);
  const [loadError, setLoadError] = useState('');
  const [actionError, setActionError] = useState('');
  const [notice, setNotice] = useState('');
  const [sent, setSent] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const title = useRef<HTMLHeadingElement>(null);
  const contact = useRef<HTMLTextAreaElement>(null);
  const generation = useRef(0);
  const sending = useRef(false);
  const attempt = useRef<{ key: string; body: string; email: string | null } | null>(null);
  const id = useId();

  useEffect(() => {
    const element = dialog.current;
    if (!open || !element) return;
    const previous = document.activeElement as HTMLElement | null;
    element.showModal?.();
    title.current?.focus();
    return () => {
      if (element.open) element.close?.();
      if (previous?.isConnected) previous.focus();
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const controller = new AbortController();
    void prospectRequest<PublicFaq[]>('faqs', {}, controller.signal).then(answers => {
      if (!controller.signal.aborted) { setFaqs(answers); setFaqError(false); }
    }).catch(() => {
      if (!controller.signal.aborted) setFaqError(true);
    });
    return () => controller.abort();
  }, [faqRetry, open]);

  const reload = useCallback(async (signal?: AbortSignal) => {
    if (!token) return;
    const request = ++generation.current;
    try {
      const next = await prospectRequest<ProspectDetail | null>('detail', { token }, signal);
      if (!signal?.aborted && request === generation.current) {
        setDetail(next);
        setLoadError('');
      }
    } catch {
      if (!signal?.aborted && request === generation.current) setLoadError('No pudimos actualizar la conversación.');
    }
  }, [token]);
  useProspectPolling(reload, { enabled: open && !!token, interval: detail || sent || loadError ? 10000 : 0 });
  const close = () => setOpen(false);
  const openChat = () => {
    if (!token) setToken(prospectSession());
    setOpen(true);
  };
  const displayedEmail = email ?? detail?.thread.email ?? '';

  async function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const body = message.trim();
    if (!token || !body || sending.current) return;
    sending.current = true;
    setBusy('send');
    setActionError('');
    setNotice('');
    const draftEmail = email?.trim() ?? null;
    if (attempt.current?.body !== body || attempt.current.email !== draftEmail) {
      attempt.current = { key: crypto.randomUUID(), body, email: draftEmail };
    }
    try {
      await prospectRequest('send', { token, body, clientKey: attempt.current.key,
        ...(draftEmail === null ? {} : { email: draftEmail }) });
      attempt.current = null;
      setMessage('');
      setSent(true);
      setNotice('Mensaje enviado. Te responderemos aquí.');
      await reload();
    } catch (cause) {
      setActionError(cause instanceof Error ? cause.message : 'No pudimos enviar el mensaje.');
    } finally {
      sending.current = false;
      setBusy(null);
    }
  }

  async function saveEmail() {
    if (!token || email === null || sending.current || !detail) return;
    sending.current = true;
    setBusy('contact');
    setActionError('');
    setNotice('');
    try {
      await prospectRequest('contact', { token, email: email.trim() });
      await reload();
      setEmail(null);
      setNotice(email.trim() ? 'Correo guardado para dar seguimiento a tu consulta.' : 'Correo retirado.');
    } catch (cause) {
      setActionError(cause instanceof Error ? cause.message : 'No pudimos guardar el correo.');
    } finally {
      sending.current = false;
      setBusy(null);
    }
  }

  return <>
    <SupportLauncher label="¿Tienes dudas?" onClick={openChat} />
    <dialog ref={dialog} className="support-dialog prospect-dialog" aria-labelledby={`${id}-title`} onCancel={event => {
      event.preventDefault(); close();
    }} open={open && typeof HTMLDialogElement !== 'undefined' && !HTMLDialogElement.prototype.showModal ? true : undefined}>
      <div className="support-dialog-shell prospect-dialog-shell">
        <header className="prospect-header">
          <div>
            <h2 ref={title} tabIndex={-1} id={`${id}-title`} className="prospect-title">
              <Headphones size={21} aria-hidden="true" /> Ayuda con Nuthrick
            </h2>
            <p className="prospect-muted mt-1 text-xs">Planes, registro y funciones de la plataforma</p>
          </div>
          <button type="button" className="prospect-close" aria-label="Cerrar chat" onClick={close}><X size={21} aria-hidden="true" /></button>
        </header>
        <div className="support-dialog-body">
          <div className="prospect-welcome">
            {!detail && <p>{faqs.length ? 'Consulta una respuesta rápida o escribe al equipo.' : 'El equipo te responderá en este chat.'}</p>}
            {faqs.length > 0 && <details open={!detail || undefined}>
              <summary className="cursor-pointer text-sm font-semibold">Respuestas rápidas</summary>
              <div className="mt-2 grid gap-2">
                {faqs.map(faq => <div key={faq.id}>
                  <button type="button" className="prospect-faq" aria-expanded={selectedFaq === faq.id}
                    onClick={() => setSelectedFaq(current => current === faq.id ? null : faq.id)}>{faq.question}</button>
                  {selectedFaq === faq.id && <div className="prospect-answer mt-1 text-sm" role="status">
                    <p className="whitespace-pre-wrap">{faq.answer}</p>
                    <button type="button" className="mt-2 text-xs font-semibold underline" onClick={() => contact.current?.focus()}>Hablar con el equipo</button>
                  </div>}
                </div>)}
              </div>
            </details>}
            {faqError && <p className="prospect-muted text-xs">Las respuestas rápidas no están disponibles. <button type="button" className="underline" onClick={() => setFaqRetry(current => current + 1)}>Reintentar</button></p>}
          </div>
          {detail && token && <ProspectTranscript key={detail.thread.id} detail={detail} own="visitor"
            onOlder={before => prospectRequest<ProspectDetail | null>('detail', { token, before })} />}
          {detail?.thread.status === 'resolved' && <p className="prospect-muted px-5 pb-3 text-xs">El equipo marcó la conversación como resuelta. Puedes escribir de nuevo si tienes otra duda.</p>}
          {loadError && <p className="px-5 pb-3 text-xs text-red-700" role="alert">{loadError} <button type="button" className="underline" onClick={() => void reload()}>Reintentar</button></p>}
          <form className="support-composer prospect-composer" onSubmit={send}>
            <label className="text-sm font-medium" htmlFor={`${id}-message`}>Escribe al equipo</label>
            <textarea id={`${id}-message`} ref={contact} className="nuth-input" rows={2} maxLength={prospectMessageLimit}
              required placeholder="¿Qué te gustaría saber?" value={message} onChange={event => setMessage(event.target.value)} disabled={!!busy} />
            {showEmail && <div className="space-y-2">
              <label className="block text-xs font-medium">Correo para seguimiento (opcional)
                <input type="email" autoComplete="email" className="nuth-input mt-1" maxLength={254}
                  value={displayedEmail} onChange={event => setEmail(event.target.value)} disabled={!!busy} />
              </label>
              {detail && email !== null && <button type="button" className="text-xs font-semibold underline"
                onClick={() => void saveEmail()} disabled={!!busy}>{busy === 'contact' ? 'Guardando…' : 'Guardar correo'}</button>}
            </div>}
            {actionError && <p className="text-xs text-red-700" role="alert">{actionError}</p>}
            {notice && <p className="text-xs text-[#187b50]" role="status">{notice}</p>}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <button type="button" className="prospect-muted text-xs font-semibold underline underline-offset-2" aria-expanded={showEmail}
                onClick={() => setShowEmail(current => !current)}>{showEmail ? 'Ocultar correo' : detail?.thread.email ? 'Editar mi correo' : 'Agregar mi correo'}</button>
              <button type="submit" className="nuth-button !px-3 !py-2" disabled={!message.trim() || !!busy}>
                <Send size={15} aria-hidden="true" />{busy === 'send' ? 'Enviando…' : 'Enviar'}
              </button>
            </div>
            <a href="/privacy" className="prospect-muted self-start text-[11px] underline">Aviso de privacidad</a>
          </form>
        </div>
      </div>
    </dialog>
  </>;
}
