/* eslint-disable @next/next/no-html-link-for-pages -- Public navigation crosses the landing and the signup application. */
"use client";

import { useCallback, useEffect, useId, useRef, useState, type FormEvent } from 'react';
import { ArrowRight, Headphones, Send, X } from 'lucide-react';
import { TrackedRegistrationLink } from '@/src/components/marketing/TrackedRegistrationLink';
import { SupportLauncher } from '@/src/features/support/SupportLauncher';
import { publicPrice, type PublicPlan } from '@/src/lib/publicCommercial';
import { prospectMessageLimit, prospectRequest, prospectSession, type GuideStep, type ProspectDetail, type ProspectGuide } from './api';
import { ProspectFollowUp } from './ProspectFollowUp';
import { ProspectTranscript } from './ProspectTranscript';
import { useProspectPolling } from './useProspectPolling';
import './prospects.css';

type VisitorAction = 'guided_send' | 'guide_choice' | 'guide_contact';

function GuidedChoices({ guide, plans, disabled, onChoose }: {
  guide: ProspectGuide;
  plans: readonly PublicPlan[];
  disabled: boolean;
  onChoose: (choice: GuideStep) => void;
}) {
  if (!guide.options.length) return null;
  const showPlans = guide.step === 'plans' || guide.step === 'register';
  const showTrial = showPlans && plans.some(plan => plan.welcome_trial_days === 30);

  return <section className="prospect-guide" aria-label="Opciones de la conversación">
    {showTrial && <div className="prospect-trial">
      <strong>Primer mes gratis · $0 hoy</strong>
      <p>Para nuevos usuarios elegibles. Requiere tarjeta. El cobro empieza después de los 30 días si mantienes la suscripción.</p>
    </div>}
    {guide.step === 'plans' && plans.some(plan => plan.monthly_price !== null || plan.annual_price !== null) &&
      <ul className="prospect-costs" aria-label="Precios vigentes">
        {plans.filter(plan => plan.monthly_price !== null || plan.annual_price !== null).map(plan => <li key={plan.id}>
          <strong>{plan.name}</strong>
          <span>{[
            plan.monthly_price === null ? null : `${publicPrice(plan.monthly_price, plan.currency)} ${plan.currency}/mes`,
            plan.annual_price === null ? null : `${publicPrice(plan.annual_price, plan.currency)} ${plan.currency}/año`,
          ].filter(Boolean).join(' · ')}</span>
        </li>)}
      </ul>}
    {showPlans && <TrackedRegistrationLink href="/planes" className="nuth-button prospect-plan-link" event={{ kind: 'register_link', surface: 'chat' }}>
      {guide.step === 'register'
        ? showTrial ? 'Elegir plan y empezar gratis' : 'Ver planes y empezar mi registro'
        : 'Comparar planes'}<ArrowRight size={15} aria-hidden="true" />
    </TrackedRegistrationLink>}
    <div className="prospect-options">
      {guide.options.map(option => <button key={option.id} type="button" className="prospect-option" disabled={disabled}
        onClick={() => onChoose(option.id)}>{option.label}</button>)}
    </div>
  </section>;
}

const noPlans: PublicPlan[] = [];

export function ProspectChat({ plans = noPlans }: { plans?: readonly PublicPlan[] }) {
  const [open, setOpen] = useState(false);
  const [token, setToken] = useState<string | null>(null);
  const [detail, setDetail] = useState<ProspectDetail | null>(null);
  const [message, setMessage] = useState('');
  const [contactOpen, setContactOpen] = useState(false);
  const [busy, setBusy] = useState<VisitorAction | null>(null);
  const [loadError, setLoadError] = useState('');
  const [actionError, setActionError] = useState('');
  const [notice, setNotice] = useState('');
  const [sent, setSent] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const title = useRef<HTMLHeadingElement>(null);
  const bodyArea = useRef<HTMLDivElement>(null);
  const generation = useRef(0);
  const saving = useRef(false);
  const attempt = useRef<{ signature: string; key: string } | null>(null);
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

  const reload = useCallback(async (signal?: AbortSignal) => {
    if (!token) return;
    const request = ++generation.current;
    try {
      const next = await prospectRequest<ProspectDetail | null>('guided_detail', { token }, signal);
      if (!signal?.aborted && request === generation.current) {
        setDetail(next);
        setLoadError('');
      }
    } catch {
      if (!signal?.aborted && request === generation.current) setLoadError('No pudimos actualizar la conversación.');
    }
  }, [token]);

  useProspectPolling(reload, { enabled: open && !!token, interval: detail || sent || loadError ? 10000 : 0 });

  const lastMessage = detail?.messages.at(-1)?.seq;
  useEffect(() => {
    const body = bodyArea.current;
    if (open && body) body.scrollTop = contactOpen ? 0 : body.scrollHeight;
  }, [contactOpen, lastMessage, open]);

  async function submit(action: VisitorAction, values: Record<string, string | boolean>, onSaved: () => void) {
    if (!token || saving.current) return;
    saving.current = true;
    setBusy(action);
    setActionError('');
    setNotice('');
    const signature = JSON.stringify([action, values]);
    if (attempt.current?.signature !== signature) {
      attempt.current = { signature, key: crypto.randomUUID() };
    }
    try {
      await prospectRequest(action, { ...values, token, clientKey: attempt.current.key });
      attempt.current = null;
      setSent(true);
      onSaved();
    } catch (cause) {
      setActionError(cause instanceof Error ? cause.message : 'No pudimos guardar el cambio.');
    } finally {
      await reload();
      saving.current = false;
      setBusy(null);
    }
  }

  function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const body = message.trim();
    if (body) void submit('guided_send', { body }, () => {
      setMessage('');
      setNotice('Mensaje enviado.');
    });
  }

  const contactSaved = Boolean(detail?.thread.contact_name || detail?.thread.email || detail?.thread.phone);
  const close = () => setOpen(false);

  return <>
    <SupportLauncher label="¿Tienes dudas?" onClick={() => {
      if (!token) setToken(prospectSession());
      setOpen(true);
    }} />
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
        <div ref={bodyArea} className="support-dialog-body">
          <div hidden={contactOpen}>
            {detail && token && <ProspectTranscript key={detail.thread.id} detail={detail} own="visitor"
              onOlder={before => prospectRequest<ProspectDetail | null>('guided_detail', { token, before })} />}
            {detail?.thread.status === 'resolved' && <p className="prospect-muted px-5 pb-3 text-xs">El equipo marcó la conversación como resuelta. Puedes escribir de nuevo si tienes otra duda.</p>}
            {detail?.guide && <GuidedChoices guide={detail.guide} plans={plans} disabled={!!busy} onChoose={choice => {
              void submit('guide_choice', { choice }, () => {
                if (choice === 'handoff') setContactOpen(true);
              });
            }} />}
            {loadError && <p className="px-5 py-2 text-xs text-red-700" role="alert">{loadError} <button type="button" className="underline" onClick={() => void reload()}>Reintentar</button></p>}
          </div>
          {contactOpen && <ProspectFollowUp thread={detail?.thread} saving={busy === 'guide_contact'}
            error={actionError}
            onClose={() => setContactOpen(false)}
            onSave={values => void submit('guide_contact', values, () => {
              setContactOpen(false);
              setNotice('Guardamos tus datos. El equipo podrá ponerse en contacto contigo.');
            })}
            onClear={() => void submit('guide_contact', { clear: true }, () => {
              setContactOpen(false);
              setNotice('Quitamos tus datos de contacto.');
            })} />}
        </div>
        {!contactOpen && <form className="support-composer prospect-composer" onSubmit={send}>
          <label className="text-sm font-medium" htmlFor={`${id}-message`}>Escribe al equipo</label>
          <textarea id={`${id}-message`} className="nuth-input prospect-text-entry" rows={2} maxLength={prospectMessageLimit}
            required placeholder="¿Qué te gustaría saber?" value={message} onChange={event => setMessage(event.target.value)} disabled={!!busy} />
          {actionError && <p className="text-xs text-red-700" role="alert">{actionError}</p>}
          {notice && <p className="text-xs text-[#187b50]" role="status">{notice}</p>}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <button type="button" className="prospect-muted text-xs font-semibold underline underline-offset-2" aria-expanded={contactOpen}
              disabled={!!busy} onClick={() => { setActionError(''); setContactOpen(true); }}>
              {contactSaved ? 'Editar mis datos' : 'Dejar mis datos'}
            </button>
            <button type="submit" className="nuth-button !px-3 !py-2" disabled={!message.trim() || !!busy}>
              <Send size={15} aria-hidden="true" />{busy === 'guided_send' ? 'Enviando…' : 'Enviar'}
            </button>
          </div>
          <a href="/privacy" className="prospect-muted self-start text-[11px] underline">Aviso de privacidad</a>
        </form>}
      </div>
    </dialog>
  </>;
}
