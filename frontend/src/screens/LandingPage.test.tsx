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
    expect(html).toContain('Descubre lo que tu paciente necesita');
    expect(html).not.toContain('Acompaña a tus pacientes con calidad');
    expect(html).toContain('Continuar con Google');
    expect(html).not.toContain('Comenzar gratis');
    expect(html).not.toContain('¿Prefieres registrarte con correo?');
    expect(html).toContain('Creado por un nutriólogo.');
    expect(html.match(/<h1\b/g)).toHaveLength(1);
  });

  it('keeps a concise creator introduction without invented counts', () => {
    render(<LandingPage />);
    const founder = screen.getByRole('region', { name: /Creado por un nutriólogo\.\s*Para nutriólogos\./ });
    expect(founder).toHaveTextContent('quien mejor entiende lo que necesitas en consulta');
    expect(founder).not.toHaveTextContent('José Olmedo');
    expect(within(founder).getByRole('img')).toHaveAttribute('src', '/images/jose-olmedo-nuthrick-1280.webp');
    expect(document.body.textContent).not.toMatch(/50 nutriólogos|NFC|código QR/);
    const banner = screen.getByRole('banner', { name: 'Encabezado de Nuthrick' });
    expect(within(banner).getByRole('link', { name: 'Acceso y costos' })).toHaveAttribute('href', '/planes');
  });

  it('offers a keyboard-operable menu and real navigation destinations', () => {
    render(<LandingPage plans={plans} />);
    const toggle = screen.getByRole('button', { name: 'Abrir menú' });
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    fireEvent.click(toggle);
    const nav = screen.getByRole('navigation', { name: 'Navegación móvil' });
    expect(within(nav).getByRole('button', { name: 'Continuar con Google' })).toBeInTheDocument();
    fireEvent.click(within(nav).getByRole('link', { name: 'Quién lo creó' }));
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    const googleButtons = screen.getAllByRole('button', { name: 'Continuar con Google' });
    expect(googleButtons).toHaveLength(3);
    expect(googleButtons.every(button => button.querySelector('.landing-google-mark'))).toBe(true);
    expect(screen.getAllByRole('link', { name: 'Acceso y costos' }).every(link => link.getAttribute('href') === '/planes')).toBe(true);
    expect(screen.getByRole('banner', { name: 'Encabezado de Nuthrick' })).toBeInTheDocument();
    expect(screen.getByRole('contentinfo')).toBeInTheDocument();
  });

  it('renders six testimonials with identities protected by labeled pseudonyms and portraits', () => {
    render(<LandingPage />);
    const section = screen.getByRole('region', { name: /Más nutriólogos como tú/ });
    expect(within(section).getAllByRole('article')).toHaveLength(6);
    expect(within(section).getByText(/Usamos seudónimos y retratos ilustrativos/)).toBeVisible();
    expect(within(section).getAllByText('Seudónimo').filter(label => !label.closest('[aria-hidden]'))).toHaveLength(6);
    expect(section.querySelectorAll('.landing-review-card.is-featured:not([aria-hidden])')).toHaveLength(1);
    expect(within(section).getByRole('button', { name: 'Ver experiencia siguiente' })).toBeVisible();
  });

  it('offers a captioned welcome video with on-demand playback', () => {
    render(<LandingPage />);
    const hero = screen.getByRole('region', { name: /Descubre lo que tu paciente necesita/ });
    expect(within(hero).getByRole('button', { name: 'Continuar con Google' })).toBeInTheDocument();
    expect(within(hero).queryByRole('link', { name: 'Ver cómo funciona' })).not.toBeInTheDocument();
    expect(within(hero).getByRole('link', { name: 'Registrarte con correo' })).toHaveAttribute('href', '/register');
    expect(within(hero).queryByText('Sin tarjeta de crédito')).not.toBeInTheDocument();
    expect(within(hero).queryByRole('link', { name: 'Ver planes' })).not.toBeInTheDocument();
    const video = hero.querySelector('video');
    expect(video).toHaveAccessibleName('Bienvenido a Nuthrick');
    expect(video).toHaveAttribute('controls');
    expect(video).toHaveAttribute('playsinline');
    expect(video).toHaveAttribute('preload', 'none');
    expect(video).not.toHaveAttribute('autoplay');
    expect(video?.querySelector('source')).toHaveAttribute('src', '/videos/landing/bienvenido-a-nuthrick.mp4');
    expect(video?.querySelector('track[kind="captions"]')).toHaveAttribute('src', '/videos/landing/bienvenido-a-nuthrick.es.vtt');
  });

  it('shows the patient narrative, the six capabilities, FAQ and creator in order', () => {
    render(<LandingPage />);
    const story = screen.getByRole('region', { name: 'Así es como Nuthrick te ayuda a mejorar tus consultas' });
    const scene = within(story).getByRole('figure', { name: /Ejemplo de consulta/ });
    const voice = within(scene).getByText('«Quiero bajar de peso»');
    const understand = within(story).getByRole('heading', { name: 'Comprende' }).closest('article');
    expect(understand).not.toContainElement(voice);
    const features = screen.getByRole('region', { name: 'Todo lo que puedes hacer con Nuthrick' });
    expect(within(features).getByText('Agenda con Google Calendar')).toBeVisible();
    expect(within(features).getByText('Compartir por WhatsApp')).toBeVisible();
    expect(within(features).getByText('El paciente consulta lo que tú decides compartir')).toBeVisible();
    expect(within(features).getByRole('img', { name: /Gráfica ilustrativa de evolución gestacional/ })).toBeVisible();
    expect(screen.queryByRole('region', { name: /Descubre cómo funciona/ })).not.toBeInTheDocument();
    const faq = screen.getByRole('region', { name: 'Preguntas frecuentes' });
    const question = within(faq).getByText('¿Mis pacientes necesitan descargar una aplicación?');
    fireEvent.click(question);
    expect(question.closest('details')).toHaveAttribute('open');
    const closing = screen.getByRole('region', { name: /Sin duda, hay que perderse/ });
    expect(within(closing).getByText('— Capitán Barbossa')).toBeVisible();
    expect(within(closing).getByRole('link', { name: 'Registrarte con correo' })).toHaveAttribute('href', '/register');
    expect(closing.nextElementSibling).toHaveAttribute('id', 'creador');
  });

  it('keeps prices off the landing and renders the contact', () => {
    const html = renderToString(<LandingPage plans={plans} supportEmail="support@example.test" />);
    expect(html).not.toContain('$427');
    expect(html).not.toContain('$4,270');
    expect(html).not.toContain('Hasta 30 pacientes activos.');
    expect(html).toContain('mailto:support@example.test');
    expect(html).not.toMatch(/Essential|Complete|\$399|\$649|\$799|hola@nuthrick.com/);
    const unavailable = renderToString(<LandingPage />);
    expect(unavailable).toContain('Acceso y costos');
    expect(unavailable).not.toContain('MXN / mes');
  });
});
