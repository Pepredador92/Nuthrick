'use client';

import { useEffect, useState } from 'react';
import { ArrowLeft, ArrowRight, Calculator, ClipboardList, Sparkles, Utensils } from 'lucide-react';

const assistant = [
  { icon: ClipboardList, title: 'Recordatorio de 24 horas', text: 'Organiza lo que comió tu paciente durante el día.' },
  { icon: Calculator, title: 'Cálculos antropométricos', text: 'Consulta los resultados a partir de las mediciones que registraste.' },
  { icon: Sparkles, title: 'Propuestas clínicas', text: 'Revisa propuestas de diagnóstico, objetivos, estrategias e indicaciones.' },
  { icon: Utensils, title: 'Plan de alimentación', text: 'Genera una propuesta y adáptala a tu paciente.' },
];

const photos = ['dictado', 'mediciones', 'consulta', 'plan'];

export function LandingAssistant() {
  const [index, setIndex] = useState(0);
  const [direction, setDirection] = useState<'left' | 'right'>('right');
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (paused || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    const timer = window.setTimeout(() => {
      setDirection('right');
      setIndex((current) => (current + 1) % assistant.length);
    }, 5000);
    return () => window.clearTimeout(timer);
  }, [index, paused]);

  function changeSlide(next: number, travel: 'left' | 'right') {
    setDirection(travel);
    setIndex((next + assistant.length) % assistant.length);
  }

  const { icon: Icon, title, text } = assistant[index];

  return <div className="landing-assistant-carousel" role="region" aria-label="Herramientas del Asistente Nuthrick"
    onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)}
    onFocusCapture={() => setPaused(true)}
    onBlurCapture={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) setPaused(false); }}>
    <div className="landing-assistant-slide">
      <div className="landing-assistant-photo">
        <img key={index} data-direction={direction} src={`/images/landing-assistant/${photos[index]}.webp`} alt="" width="900" height="600" />
        <button type="button" aria-label="Herramienta anterior" onClick={() => changeSlide(index - 1, 'left')}><ArrowLeft size={20} aria-hidden="true" /></button>
        <button type="button" aria-label="Herramienta siguiente" onClick={() => changeSlide(index + 1, 'right')}><ArrowRight size={20} aria-hidden="true" /></button>
      </div>
      <div className="landing-assistant-copy" aria-live={paused ? 'polite' : 'off'} aria-atomic="true">
        <h3><Icon aria-hidden="true" size={28} /><span>{title}</span></h3>
        <p>{text}</p>
      </div>
    </div>
    <div className="landing-assistant-controls">
      <div className="landing-assistant-dots" role="group" aria-label="Elegir herramienta">
        {assistant.map((item, position) => <button key={item.title} type="button" aria-label={item.title} aria-current={index === position ? 'true' : undefined} onClick={() => changeSlide(position, position < index ? 'left' : 'right')}><span /></button>)}
      </div>
    </div>
  </div>;
}
