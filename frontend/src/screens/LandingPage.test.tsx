import { fireEvent, render, screen, within } from '@testing-library/react';
import { renderToString } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { LandingPage } from './LandingPage';

const plans = [{
  id: 'plan-from-admin', name: 'Esencial', monthly_price: 427, annual_price: 4270,
  currency: 'MXN', values: { 'patients.limit': 30 },
}];

describe('LandingPage', () => {
  it('renders its positioning and creator in the initial HTML without a router or auth', () => {
    const html = renderToString(<LandingPage />);
    expect(html).toContain('Software para nutriólogos');
    expect(html).toContain('Lleva tu consulta');
    expect(html).toContain('Con apoyo de Nuthrick, revisa la evaluación y acuerda con tu paciente qué va a trabajar en casa y qué van a revisar en la siguiente cita.');
    expect(html).toContain('Comenzar gratis');
    expect(html).toContain('Creado por un nutriólogo.');
    expect(html.match(/<h1\b/g)).toHaveLength(1);
  });

  it('keeps a concise creator introduction and social proof without invented counts', () => {
    render(<LandingPage />);
    const founder = screen.getByRole('region', { name: /Creado por un nutriólogo\.\s*Para nutriólogos\./ });
    expect(founder).toHaveTextContent('quien mejor entiende lo que necesitas en consulta');
    expect(founder).not.toHaveTextContent('José Olmedo');
    expect(within(founder).getByRole('img')).toHaveAttribute('src', '/images/jose-olmedo-nuthrick-1280.webp');
    expect(screen.getByText('Ya es parte de otras consultas')).toBeInTheDocument();
    expect(screen.getByText('Muchos nutriólogos ya utilizan Nuthrick para mejorar su consulta y revolucionar la profesión.')).toBeInTheDocument();
    expect(document.body.textContent).not.toMatch(/50 nutriólogos|NFC|código QR/);
    const banner = screen.getByRole('banner');
    expect(within(banner).getByRole('link', { name: 'Ver planes' })).toHaveAttribute('href', '/planes');
  });

  it('offers a keyboard-operable menu and real navigation destinations', () => {
    render(<LandingPage plans={plans} />);
    const toggle = screen.getByRole('button', { name: 'Abrir menú' });
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    fireEvent.click(toggle);
    const nav = screen.getByRole('navigation', { name: 'Navegación móvil' });
    fireEvent.click(within(nav).getByRole('link', { name: 'Quién lo creó' }));
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    expect(screen.getAllByRole('link', { name: /^Crear mi cuenta/ }).every(link => link.getAttribute('href') === '/register')).toBe(true);
    expect(screen.getByRole('link', { name: 'Elegir plan Esencial' })).toHaveAttribute('href', '/planes?plan=plan-from-admin');
    expect(screen.getByRole('banner')).toBeInTheDocument();
    expect(screen.getByRole('contentinfo')).toBeInTheDocument();
  });

  it('offers a captioned welcome video with on-demand playback', () => {
    render(<LandingPage />);
    const hero = screen.getByRole('region', { name: 'Lleva tu consulta a otro nivel' });
    expect(within(hero).getByRole('link', { name: 'Comenzar gratis' })).toHaveAttribute('href', '/planes');
    expect(within(hero).queryByRole('link', { name: 'Ver cómo funciona' })).not.toBeInTheDocument();
    const video = hero.querySelector('video');
    expect(video).toHaveAccessibleName('Bienvenido a Nuthrick');
    expect(video).toHaveAttribute('controls');
    expect(video).toHaveAttribute('playsinline');
    expect(video).toHaveAttribute('preload', 'none');
    expect(video).not.toHaveAttribute('autoplay');
    expect(video?.querySelector('source')).toHaveAttribute('src', '/videos/landing/bienvenido-a-nuthrick.mp4');
    expect(video?.querySelector('track[kind="captions"]')).toHaveAttribute('src', '/videos/landing/bienvenido-a-nuthrick.es.vtt');
  });

  it('presents the consultation example in order and explains sharing and interview templates', () => {
    render(<LandingPage />);
    const example = screen.getByRole('region', { name: 'El recorrido de un paciente en tu consulta' });
    expect(within(example).getByText('Ejemplo')).toBeInTheDocument();
    expect(within(example).getAllByRole('heading', { level: 3 }).map(heading => heading.textContent)).toEqual([
      'En consulta', 'Revisión guiada', 'Qué van a probar', 'Indicaciones para casa', 'La próxima consulta',
    ]);
    expect(within(example).getByText(/Nuthrick te ayuda a identificar qué le complica la cena/).closest('li')).toHaveAttribute('id', 'nuthrick-ai');
    const faq = screen.getByRole('region', { name: 'Preguntas frecuentes' });
    expect(faq).toHaveTextContent('Puedes compartirlo por enlace o elegir qué incluir en un PDF.');
    expect(faq).toHaveTextContent('Personaliza tus plantillas y define cuánto tiempo quieres dedicarle a la entrevista.');
  });

  it('renders the current catalog and contact in the initial HTML, without fixed price fallbacks', () => {
    const html = renderToString(<LandingPage plans={plans} supportEmail="support@example.test" />);
    expect(html).toContain('$427');
    expect(html).toContain('$4,270');
    expect(html).not.toContain('Hasta 30 pacientes activos.');
    expect(html).toContain('mailto:support@example.test');
    expect(html).not.toMatch(/Essential|Complete|\$399|\$649|\$799|hola@nuthrick.com/);
    const unavailable = renderToString(<LandingPage />);
    expect(unavailable).toContain('Ver planes disponibles');
    expect(unavailable).not.toContain('MXN / mes');
  });
});
