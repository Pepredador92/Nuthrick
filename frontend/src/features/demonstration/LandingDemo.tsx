'use client';

import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import { Activity, ArrowLeft, ArrowRight, Baby, Check, HeartPulse, MousePointerClick, RotateCcw, Target } from 'lucide-react';
import { TrackedRegistrationLink } from '@/src/components/marketing/TrackedRegistrationLink';
import { trackRegistration } from '@/src/services/siteAnalytics';
import { consultationExamples } from './cases';

const icons = { 'control-de-peso': Target, 'nutricion-deportiva': Activity, prenatal: Baby, 'enfermedad-cronica': HeartPulse };
const titles = ['¿Qué está pasando?', '¿Qué queremos mejorar?', '¿Qué acordamos hacer?', '¿Qué vamos a revisar?'];
const steps = ['Evaluación', 'Objetivo', 'Estrategia', 'Seguimiento'];
type Phase = 'start' | 'patients' | 'consultation' | 'finish';

export function LandingDemo() {
  const [phase, setPhase] = useState<Phase>('start');
  const [selected, setSelected] = useState<number | null>(null);
  const [step, setStep] = useState(0);
  const [direction, setDirection] = useState<'forward' | 'back'>('forward');
  const frame = useRef<HTMLDivElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const moveFocus = useRef(false);
  const example = selected === null ? null : consultationExamples[selected];

  // Keep the same surface while its contents change, including at narrow widths.
  useLayoutEffect(() => {
    const content = panel.current;
    const surface = frame.current;
    if (!content || !surface || typeof ResizeObserver === 'undefined') return;
    const resize = () => { surface.style.height = `${content.offsetHeight}px`; };
    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(content);
    return () => observer.disconnect();
  }, [phase, step]);

  useLayoutEffect(() => {
    if (!moveFocus.current) return;
    heading.current?.focus({ preventScroll: true });
    moveFocus.current = false;
  }, [phase, step]);

  useEffect(() => {
    if (phase !== 'consultation' || step !== 3) return;
    const timer = window.setTimeout(() => {
      // An automatic transition must not take focus from elsewhere on the page.
      moveFocus.current = Boolean(frame.current?.contains(document.activeElement));
      setPhase('finish');
    }, 3000);
    return () => window.clearTimeout(timer);
  }, [phase, step]);

  function choosePatient() {
    moveFocus.current = true;
    setPhase('patients');
    setSelected(null);
    setStep(0);
  }

  function goTo(index: number, next: number) {
    const starting = phase !== 'consultation' || index !== selected;
    setDirection(!starting && next < step ? 'back' : 'forward');
    moveFocus.current = true;
    setSelected(index);
    setStep(next);
    setPhase('consultation');
    if (starting || next > step) {
      trackRegistration({
        kind: starting ? 'preview_started' : next === 3 ? 'preview_completed' : 'preview_step',
        surface: 'demo', demoCase: consultationExamples[index].id, demoStep: next + 1,
      });
    }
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
      </div>

      <div ref={frame} className="landing-demo-flow" data-phase={phase}>
        <div ref={panel} className="landing-demo-panel" key={phase}>
          {phase === 'start' && <button className="landing-demo-start" type="button" onClick={choosePatient}>
            <span className="landing-demo-start-label"><strong>Ver ejemplo</strong></span>
            <span className="landing-demo-start-icon"><MousePointerClick size={34} aria-hidden="true" /></span>
          </button>}

          {phase === 'patients' && <div className="landing-demo-picker">
            <h3 ref={heading} tabIndex={-1}>Selecciona uno</h3>
            <p>Elige un paciente y descubre su recorrido.</p>
            <div className="landing-demo-cases" role="group" aria-label="Pacientes ficticios">
              {consultationExamples.map((item, index) => {
                const Icon = icons[item.id];
                return <button type="button" key={item.id} data-case={item.id} style={{ '--case-order': index } as CSSProperties} onClick={() => goTo(index, 0)}>
                  <span className="landing-demo-case-icon"><Icon aria-hidden="true" size={26} /></span>
                  <strong>{item.firstName}</strong>
                  <span>{item.id === 'enfermedad-cronica' ? 'Diabetes tipo 2' : item.title}</span>
                  <ArrowRight className="landing-demo-case-arrow" size={18} aria-hidden="true" />
                </button>;
              })}
            </div>
          </div>}

          {phase === 'consultation' && example && selected !== null && <article className="landing-demo-story">
            <div className="landing-demo-story-header">
              <p className="landing-eyebrow">{example.firstName} · Etapa {step + 1} de 4</p>
              <button className="landing-demo-text-button" type="button" onClick={choosePatient}>Cambiar paciente</button>
            </div>
            <ol className="landing-demo-progress" aria-label="Etapas de la consulta">
              {steps.map((label, index) => <li key={label} aria-current={step === index ? 'step' : undefined} data-complete={index < step}>
                <span className="landing-demo-progress-number" aria-hidden="true">{index < step ? <Check size={15} /> : index + 1}</span>
                <span>{label}</span>
              </li>)}
            </ol>
            <div className="landing-demo-slide-stack" data-direction={direction}>
              <div className="landing-demo-slide-in" key={example.id + step}>
                <h3 ref={heading} tabIndex={-1}>{titles[step]}</h3>
                <div className="landing-demo-blocks">{stages?.[step].map(block => block && <div key={block.label}><h4>{block.label}</h4><p>{block.text}</p></div>)}</div>
              </div>
            </div>
            <div className="landing-demo-actions">
              <button className="landing-demo-back" type="button" disabled={step === 0} onClick={() => goTo(selected, step - 1)}><ArrowLeft size={18} aria-hidden="true" />Anterior</button>
              {step < 3 ? <button className="landing-demo-next" type="button" onClick={() => goTo(selected, step + 1)}>Siguiente<ArrowRight size={18} aria-hidden="true" /></button>
                : <p className="landing-demo-completed" role="status"><Check size={18} aria-hidden="true" />Recorrido completo</p>}
            </div>
          </article>}

          {phase === 'finish' && example && <div className="landing-demo-finish">
            <span className="landing-demo-finish-mark" aria-hidden="true"><Check size={24} /></span>
            <h3 ref={heading} tabIndex={-1}>Ahora te toca <em>ponerlo en práctica.</em></h3>
            <TrackedRegistrationLink className="landing-hero-cta landing-start-pulse" href="/register" event={{ kind: 'register_link', surface: 'demo', demoCase: example.id, demoStep: 4 }}>
              Comenzar gratis <ArrowRight size={20} aria-hidden="true" />
            </TrackedRegistrationLink>
            <p>Con Google o correo. Sin tarjeta de crédito.</p>
            <button className="landing-demo-text-button" type="button" onClick={choosePatient}><RotateCcw size={15} aria-hidden="true" />Volver a ver la demostración</button>
          </div>}
        </div>
      </div>
      <p className="landing-demo-note">Casos ilustrativos de pacientes ficticios.</p>
    </div>
  </section>;
}
