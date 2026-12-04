'use client';

import { useRef, useState } from 'react';
import { Activity, ArrowRight, Baby, HeartPulse, Target } from 'lucide-react';
import { TrackedRegistrationLink } from '@/src/components/marketing/TrackedRegistrationLink';
import { trackRegistration } from '@/src/services/siteAnalytics';
import { consultationExamples } from './cases';

const icons = [Target, Activity, ArrowRight, Baby, HeartPulse];
const titles = ['¿Qué está pasando?', '¿Qué queremos mejorar?', '¿Qué acordamos hacer?', '¿Qué vamos a revisar?'];

export function LandingDemo() {
  const [selected, setSelected] = useState<number | null>(null);
  const [step, setStep] = useState(0);
  const [direction, setDirection] = useState<'forward' | 'back'>('forward');
  const [previous, setPrevious] = useState<number | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const selector = useRef<HTMLButtonElement>(null);
  const example = selected === null ? null : consultationExamples[selected];

  function goTo(index: number, next: number, forward: boolean) {
    setDirection(next < step && index === selected ? 'back' : 'forward');
    setPrevious(index === selected && next !== step ? step : null);
    setSelected(index);
    setStep(next);
    if (forward) {
      const demoCase = consultationExamples[index].id;
      trackRegistration({ kind: next === 0 ? 'preview_started' : next === 3 ? 'preview_completed' : 'preview_step', surface: 'demo', demoCase, demoStep: next + 1 });
    }
    requestAnimationFrame(() => heading.current?.focus({ preventScroll: true }));
  }

  const stages = example && [
    [{ label: 'Evaluación', text: example.stages[0].text }, { label: 'Diagnóstico nutricional simplificado', text: example.stages[1].text }],
    [{ label: 'Objetivo', text: example.stages[2].text }, example.stages[2].detail],
    [{ label: 'Estrategia', text: example.stages[3].text }, { label: 'Indicaciones para ' + example.firstName, text: example.stages[4].text }],
    [{ label: 'Seguimiento', text: example.stages[5].text }],
  ];

  return <section id="como-funciona" className="landing-product landing-inline-demo" aria-labelledby="product-title">
    <div className="landing-shell landing-section">
      <div className="landing-section-intro">
        <h2 id="product-title">Descubre cómo funciona <em>una consulta en Nuthrick</em></h2>
        <p>Entiende qué le pasa a tu paciente y acuerden juntos cómo avanzar.</p>
        <p className="landing-demo-instruction">Elige un paciente ficticio y recorre su caso.</p>
      </div>
      <div className="landing-demo-cases" aria-label="Elige un paciente ficticio">
        {consultationExamples.map((item, index) => {
          const Icon = icons[index];
          return <button ref={index === 0 ? selector : undefined} type="button" key={item.id} data-case={item.id} aria-pressed={selected === index} onClick={() => goTo(index, 0, true)}>
            <Icon aria-hidden="true" size={24} />
            <strong>{index === 3 ? 'Diabetes tipo 2' : item.title}</strong>
            <span>{item.firstName}</span>
          </button>;
        })}
      </div>
      {example && selected !== null && <article className="landing-demo-story">
        <div className="landing-demo-slide-stack" data-direction={direction}>
          {previous !== null && <div className="landing-demo-slide-out" aria-hidden="true" key={example.id + '-out-' + step} onAnimationEnd={() => setPrevious(null)}>
            <p className="landing-eyebrow">{example.firstName} · Etapa {previous + 1} de 4</p>
            <h3>{titles[previous]}</h3>
            <div className="landing-demo-blocks">{stages?.[previous].map(block => block && <div key={block.label}><h4>{block.label}</h4><p>{block.text}</p></div>)}</div>
          </div>}
          <div className="landing-demo-slide-in" key={example.id + step}>
            <p className="landing-eyebrow">{example.firstName} · Etapa {step + 1} de 4</p>
            <h3 ref={heading} tabIndex={-1}>{titles[step]}</h3>
            <div className="landing-demo-blocks">{stages?.[step].map(block => block && <div key={block.label}><h4>{block.label}</h4><p>{block.text}</p></div>)}</div>
          </div>
        </div>
        <div className="landing-demo-actions">
          <button className="nuth-button-secondary" type="button" disabled={step === 0} onClick={() => goTo(selected, step - 1, false)}>Anterior</button>
          {step < 3 ? <button className="nuth-button" type="button" onClick={() => goTo(selected, step + 1, true)}>Siguiente</button>
            : <button className="nuth-button-secondary" type="button" onClick={() => selector.current?.focus()}>Explorar otro caso</button>}
        </div>
      </article>}
      {example && step === 3 && <div className="landing-demo-finish">
        <h3>Ahora te toca ponerlo en práctica</h3>
        <TrackedRegistrationLink className="landing-hero-cta" href="/register" event={{ kind: 'register_link', surface: 'demo', demoCase: example.id, demoStep: 4 }}>
          Crea tu cuenta gratis <ArrowRight size={20} aria-hidden="true" />
        </TrackedRegistrationLink>
        <p>Con Google o correo. Sin tarjeta de crédito.</p>
      </div>}
      <p className="landing-demo-note">Casos ilustrativos de pacientes ficticios.</p>
    </div>
  </section>;
}
