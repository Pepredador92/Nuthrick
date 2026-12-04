import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { renderToString } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { LandingPage } from './LandingPage';

const plans = [{
  id: 'plan-from-admin', name: 'Esencial', monthly_price: 427, annual_price: 4270,
  currency: 'MXN', values: { 'patients.limit': 30 },
}];

describe('LandingPage', () => {
  it('renders its positioning and creator in the initial HTML without a router or auth', () => {
    const html = renderToString(<LandingPage />);
    expect(html).toContain('Software para nutriólogos');
    expect(html).toContain('Tu consulta vale más que una dieta');
    expect(html).not.toContain('Acompaña a tus pacientes con calidad');
    expect(html).toContain('Comenzar gratis');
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
    const banner = screen.getByRole('banner');
    expect(within(banner).getByRole('link', { name: 'Ver planes' })).toHaveAttribute('href', '/planes');
  });

  it('offers a keyboard-operable menu and real navigation destinations', () => {
    render(<LandingPage plans={plans} />);
    const toggle = screen.getByRole('button', { name: 'Abrir menú' });
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    fireEvent.click(toggle);
    const nav = screen.getByRole('navigation', { name: 'Navegación móvil' });
    expect(within(nav).getByRole('link', { name: 'Comenzar gratis' })).toHaveAttribute('href', '/register');
    fireEvent.click(within(nav).getByRole('link', { name: 'Quién lo creó' }));
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    const startLinks = screen.getAllByRole('link', { name: 'Comenzar gratis' });
    expect(startLinks.map(link => link.getAttribute('href'))).toEqual(['/register', '/register', '/register']);
    expect(screen.getAllByRole('link', { name: 'Ver planes' }).every(link => link.getAttribute('href') === '/planes')).toBe(true);
    expect(screen.getByRole('banner')).toBeInTheDocument();
    expect(screen.getByRole('contentinfo')).toBeInTheDocument();
  });

  it('offers a captioned welcome video with on-demand playback', () => {
    render(<LandingPage />);
    const hero = screen.getByRole('region', { name: /Tu consulta vale más que una dieta/ });
    expect(within(hero).getByRole('link', { name: 'Comenzar gratis' })).toHaveAttribute('href', '/register');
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
    vi.useFakeTimers();
    try {
      render(<LandingPage />);
      const example = screen.getByRole('region', { name: /Descubre cómo funciona/ });
      fireEvent.click(within(example).getByRole('button', { name: /Ver ejemplo/ }));
      fireEvent.click(within(example).getByRole('button', { name: /Ana/ }));
      expect(within(example).getByText('Etapa 1 de 4', { exact: false })).toBeInTheDocument();
      for (let i = 0; i < 3; i++) fireEvent.click(within(example).getByRole('button', { name: 'Siguiente' }));
      act(() => vi.advanceTimersByTime(3000));
      expect(within(example).getByRole('link', { name: 'Comenzar gratis' })).toHaveAttribute('href', '/register');
      fireEvent.click(within(example).getByRole('button', { name: 'Volver a ver la demostración' }));
      fireEvent.click(within(example).getByRole('button', { name: /Diego/ }));
      expect(within(example).getByText('Diego · Etapa 1 de 4')).toBeInTheDocument();
      const faq = screen.getByRole('region', { name: 'Preguntas frecuentes' });
      expect(faq).toHaveTextContent('Puedes compartirlo por enlace o elegir qué incluir en un PDF.');
      expect(faq).toHaveTextContent('Personaliza tus plantillas y define cuánto tiempo quieres dedicarle a la entrevista.');
    } finally {
      vi.useRealTimers();
    }
  });

  it('keeps prices off the landing and renders the contact', () => {
    const html = renderToString(<LandingPage plans={plans} supportEmail="support@example.test" />);
    expect(html).not.toContain('$427');
    expect(html).not.toContain('$4,270');
    expect(html).not.toContain('Hasta 30 pacientes activos.');
    expect(html).toContain('mailto:support@example.test');
    expect(html).not.toMatch(/Essential|Complete|\$399|\$649|\$799|hola@nuthrick.com/);
    const unavailable = renderToString(<LandingPage />);
    expect(unavailable).toContain('Ver planes');
    expect(unavailable).not.toContain('MXN / mes');
  });
});
