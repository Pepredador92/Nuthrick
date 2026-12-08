"use client";

import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Pause, Play, Star } from 'lucide-react';

const experiences: Array<{ name: string; theme: string; quote: string; featured?: boolean }> = [
  {
    name: 'Mariana R.',
    theme: 'Dar valor a la consulta',
    quote: 'Antes sentía que tenía que improvisar para darle más valor a mi consulta. Ahora tanto mis pacientes como yo sentimos que la atención es diferente.',
    featured: true,
  },
  {
    name: 'Diego M.',
    theme: 'Encontrar por dónde empezar',
    quote: 'Sabía que podía trabajar muchas otras cosas además de la alimentación, pero no sabía por dónde empezar ni cómo darles seguimiento.',
  },
  {
    name: 'Lucía V.',
    theme: 'Reconocer cada avance',
    quote: 'Ahora mis pacientes reconocen sus avances, incluso cuando su peso no ha cambiado. Eso ha generado más confianza y conexión con ellos.',
  },
  {
    name: 'Rafael S.',
    theme: 'Dar continuidad',
    quote: 'Ahora mis consultas tienen una metodología. Sé qué hacer, cómo hacerlo y cómo darle continuidad.',
  },
  {
    name: 'Elena C.',
    theme: 'Trabajar lo que necesitan',
    quote: 'Ahora no solo trabajo en lo que mis pacientes quieren conseguir, sino también en aquello que necesitan resolver para conseguirlo.',
  },
  {
    name: 'Andrés T.',
    theme: 'Sentir orgullo profesional',
    quote: 'He probado varios programas de nutrición, pero este es el que más me ha hecho sentir orgulloso de mi profesión.',
  },
];

export function LandingTestimonials() {
  const viewportRef = useRef<HTMLDivElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const wrapTimer = useRef<number | undefined>(undefined);
  const [paused, setPaused] = useState(false);
  const [interacting, setInteracting] = useState(false);

  const move = (direction: -1 | 1) => {
    const viewport = viewportRef.current;
    const track = trackRef.current;
    const firstCard = track?.firstElementChild as HTMLElement | null;
    if (!viewport || !track || !firstCard) return;

    const gap = Number.parseFloat(getComputedStyle(track).columnGap || '0') || 18;
    const step = firstCard.getBoundingClientRect().width + gap;
    const loopPoint = step * experiences.length;
    const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const behavior = reducedMotion ? 'instant' : 'smooth';
    window.clearTimeout(wrapTimer.current);

    if (direction > 0) {
      const nextPosition = viewport.scrollLeft + step;
      viewport.scrollTo({ left: nextPosition, behavior });
      if (nextPosition >= loopPoint) {
        wrapTimer.current = window.setTimeout(() => {
          if (viewportRef.current) viewportRef.current.scrollLeft = nextPosition - loopPoint;
        }, reducedMotion ? 0 : 500);
      }
      return;
    }

    if (viewport.scrollLeft <= 2) viewport.scrollLeft = loopPoint;
    viewport.scrollBy({ left: -step, behavior });
  };

  useEffect(() => {
    if (paused || interacting || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    const timer = window.setInterval(() => move(1), 6000);
    return () => window.clearInterval(timer);
  }, [interacting, paused]);

  useEffect(() => () => window.clearTimeout(wrapTimer.current), []);

  const reviewCard = (experience: typeof experiences[number], index: number, duplicate = false) => (
    <article key={`${duplicate ? 'copy' : 'review'}-${index}`} className={`landing-review-card${experience.featured ? ' is-featured' : ''}`} aria-hidden={duplicate || undefined} inert={duplicate || undefined}>
      <div className="landing-review-topline">
        <span className="landing-review-avatar" aria-hidden="true"
          style={{ backgroundPosition: `${(index % 3) * 50}% ${Math.floor(index / 3) * 100}%` }} />
        <div className="landing-review-byline">
          <strong>{experience.name}</strong>
          <span>Seudónimo</span>
        </div>
        <span className="landing-review-mark" aria-hidden="true">“</span>
      </div>
      <div className="landing-review-stars" aria-hidden="true">
        {Array.from({ length: 5 }, (_, star) => <Star key={star} size={14} fill="currentColor" />)}
      </div>
      <p className="landing-review-theme">{experience.theme}</p>
      <blockquote>{experience.quote}</blockquote>
    </article>
  );

  return (
    <section className="landing-section landing-testimonials" aria-labelledby="landing-testimonials-title"
          onMouseEnter={() => setInteracting(true)}
          onMouseLeave={() => setInteracting(false)}
          onFocusCapture={() => setInteracting(true)}
          onBlurCapture={(event) => {
            if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setInteracting(false);
          }}>
      <div className="landing-shell landing-testimonials-content">
        <div className="landing-testimonials-heading">
          <div>
            <p className="landing-eyebrow">Experiencias de nutriólogos</p>
            <h2 id="landing-testimonials-title">Más nutriólogos como tú ya están consultando diferente.</h2>
            <p>Ellos enfrentan retos como los tuyos y ya notan la diferencia en sus consultas.</p>
            <p className="landing-testimonials-note">Usamos seudónimos y retratos ilustrativos para proteger la identidad de quienes compartieron su experiencia. Las estrellas son decorativas.</p>
          </div>
          <div className="landing-testimonials-controls" aria-label="Controles de experiencias">
            <button type="button" onClick={() => move(-1)} aria-label="Ver experiencia anterior"><ArrowLeft size={18} /></button>
            <button type="button" onClick={() => move(1)} aria-label="Ver experiencia siguiente"><ArrowRight size={18} /></button>
            <button type="button" onClick={() => setPaused((value) => !value)} aria-label={paused ? 'Reanudar carrusel' : 'Pausar carrusel'} aria-pressed={paused}>
              {paused ? <Play size={16} /> : <Pause size={16} />}
            </button>
          </div>
        </div>

        <div
          ref={viewportRef}
          className="landing-testimonials-viewport"
          role="region"
          aria-roledescription="carrusel"
          aria-label="Experiencias de nutriólogos"

        >
          <div ref={trackRef} className="landing-testimonials-track" aria-live="off">
            {experiences.map((experience, index) => reviewCard(experience, index))}
            {experiences.map((experience, index) => reviewCard(experience, index, true))}
          </div>
        </div>
      </div>
    </section>
  );
}
