import { useId, useState, type FormEvent } from 'react';
import type { ProspectConversation } from './api';

export type ProspectContact = { name: string; email: string; phone: string };

export function ProspectFollowUp({ thread, saving, error, onSave, onClear, onClose }: {
  thread?: ProspectConversation;
  saving: boolean;
  error: string;
  onSave: (details: ProspectContact) => void;
  onClear: () => void;
  onClose: () => void;
}) {
  const id = useId();
  const [name, setName] = useState(thread?.contact_name ?? '');
  const [email, setEmail] = useState(thread?.email ?? '');
  const [phone, setPhone] = useState(thread?.phone ?? '');
  const [confirmClear, setConfirmClear] = useState(false);
  const hasContact = Boolean(thread?.contact_name || thread?.email || thread?.phone);
  const canSave = Boolean(name.trim() && (email.trim() || phone.trim()));

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (canSave && !saving) onSave({ name: name.trim(), email: email.trim(), phone: phone.trim() });
  }

  return <form className="prospect-follow-up" onSubmit={submit} aria-labelledby={`${id}-title`}>
    <h3 id={`${id}-title`} className="text-sm font-semibold">Datos para contactarte</h3>
    <p className="prospect-muted text-xs">Déjanos tu nombre y al menos un medio de contacto.</p>
    <label className="block text-sm">Nombre
      <input className="nuth-input mt-1" autoComplete="name" maxLength={100} required value={name}
        onChange={event => setName(event.target.value)} disabled={saving} />
    </label>
    <div className="prospect-contact-fields">
      <label className="block min-w-0 text-sm">Correo electrónico
        <input type="email" className="nuth-input mt-1" autoComplete="email" maxLength={254} value={email}
          onChange={event => setEmail(event.target.value)} disabled={saving} />
      </label>
      <label className="block min-w-0 text-sm">Número de WhatsApp
        <input type="tel" className="nuth-input mt-1" autoComplete="tel" maxLength={35} value={phone}
          placeholder="+52 55 1234 5678" onChange={event => setPhone(event.target.value)} disabled={saving} />
      </label>
    </div>
    {error && <p className="text-xs text-red-700" role="alert">{error}</p>}
    <div className="flex flex-wrap items-center gap-2">
      <button type="submit" className="nuth-button !px-3 !py-2" disabled={saving || !canSave}>{saving ? 'Guardando…' : 'Guardar mis datos'}</button>
      <button type="button" className="nuth-button-secondary !px-3 !py-2" disabled={saving} onClick={onClose}>Cancelar</button>
      {hasContact && !confirmClear && <button type="button" className="prospect-muted text-xs underline" disabled={saving}
        onClick={() => setConfirmClear(true)}>Quitar datos guardados</button>}
    </div>
    {confirmClear && <div className="flex flex-wrap items-center gap-2 text-xs">
      <p>¿Quitar tus datos de contacto de este chat?</p>
      <button type="button" className="font-semibold underline" disabled={saving} onClick={onClear}>Sí, quitar</button>
      <button type="button" className="underline" disabled={saving} onClick={() => setConfirmClear(false)}>Conservar</button>
    </div>}
  </form>;
}
