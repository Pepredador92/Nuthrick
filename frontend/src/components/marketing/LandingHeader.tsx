/* eslint-disable @next/next/no-html-link-for-pages -- Full document links cross the SSR marketing / React Router product boundary. */
"use client";
import { useState } from 'react';
import { Menu, X } from 'lucide-react';
import { GoogleRegistrationButton } from './GoogleRegistrationButton';
import { TrackedRegistrationLink } from './TrackedRegistrationLink';
import { Brand } from '@/src/components/ui/Brand';
const navigation = [['Qué incluye', '#caracteristicas'], ['Quién lo creó', '#creador']] as const;
export function LandingHeader() {
  const [open, setOpen] = useState(false);
  return <header className="landing-header" aria-label="Encabezado de Nuthrick">
    <div className="landing-shell landing-header-inner">
      <a href="/" aria-label="Nuthrick, inicio"><Brand /></a>
      <nav className="landing-desktop-nav" aria-label="Navegación principal">{navigation.map(([label, href]) => <a key={href} href={href}>{label}</a>)}</nav>
      <div className="landing-header-actions"><a href="/login" className="landing-login">Iniciar sesión</a><TrackedRegistrationLink href="/planes" className="landing-price-link" event={{ kind: 'landing_plans_click', surface: 'landing' }}>Acceso y costos</TrackedRegistrationLink><button type="button" className="landing-menu-toggle" aria-label={open ? 'Cerrar menú' : 'Abrir menú'} aria-expanded={open} aria-controls="landing-menu" onClick={() => setOpen(!open)}>{open ? <X size={20} /> : <Menu size={20} />}</button></div>
    </div>
    <nav id="landing-menu" hidden={!open} className="landing-mobile-nav landing-shell" aria-label="Navegación móvil">{navigation.map(([label, href]) => <a key={href} href={href} onClick={() => setOpen(false)}>{label}</a>)}<GoogleRegistrationButton event={{ kind: 'start_free', surface: 'landing' }} /></nav>
  </header>;
}
