/* eslint-disable @next/next/no-html-link-for-pages -- The links lead to public entry points outside the demonstration. */
'use client';

import { useEffect, useRef, useState } from 'react';
import { Activity, ArrowLeft, ArrowRight, Baby, ClipboardCheck, HeartPulse, Target } from 'lucide-react';
import { Brand } from '@/src/components/ui/Brand';
import { TrackedRegistrationLink } from '@/src/components/marketing/TrackedRegistrationLink';
import { trackRegistration } from '@/src/services/siteAnalytics';
import { consultationExamples, consultationStages, type ConsultationExample, type ExampleId } from './cases';
import './consultationDemonstration.css';

const exampleIcons: Record<ExampleId, typeof Target> = {
  'control-de-peso': Target,
  'nutricion-deportiva': Activity,
  prenatal: Baby,
  'enfermedad-cronica': HeartPulse,
};

export function ConsultationDemonstration() {
  const [example, setExample] = useState<ConsultationExample | null>(null);
  const [step, setStep] = useState(0);
  const [finished, setFinished] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const hasInteracted = useRef(false);

  useEffect(() => {
    if (hasInteracted.current) heading.current?.focus();
  }, [example, step, finished]);

  const choose = (next: ConsultationExample) => {
    hasInteracted.current = true;
    setExample(next);
    setStep(0);
    setFinished(false);
    trackRegistration({ kind: 'preview_started', surface: 'demo' });
  };

  const change = () => {
    setExample(null);
    setFinished(false);
  };

  const advance = () => {
    if (step === consultationStages.length - 1) {
      setFinished(true);
      trackRegistration({ kind: 'preview_completed', surface: 'demo' });
    } else {
      setStep(step + 1);
    }
  };
  const stage = example?.stages[step];
  const stageName = consultationStages[step];
  const patient = example ? `${example.firstName} ${example.lastInitial}` : '';

  return <div className="consultation-demo">
    <header className="demo-header">
      <div className="demo-shell demo-header-inner">
        <a href="/" aria-label="Volver al inicio de Nuthrick"><Brand /></a>
        {example && !finished && step > 0
          ? <button className="demo-subtle-link" type="button" onClick={change}>Cambiar de caso</button>
          : <a className="demo-subtle-link" href="/"><ArrowLeft size={15} aria-hidden="true" /> Volver al inicio</a>}
      </div>
    </header>

    <main className="demo-shell demo-main">
      {!example ? <section className="demo-chooser" aria-labelledby="demo-chooser-title">
        <div className="demo-intro">
          <h1 id="demo-chooser-title" ref={heading} tabIndex={-1}>Así es como funciona</h1>
          <p>Esta es una muestra de cómo llevar el flujo de tu consulta en Nuthrick.</p>
          <h2 id="demo-case-list-title">Elige un caso ficticio</h2>
        </div>
        <ul className="demo-case-grid" aria-labelledby="demo-case-list-title">
          {consultationExamples.map(item => {
            const Icon = exampleIcons[item.id];
            return <li key={item.id}>
              <button type="button" className="demo-case" onClick={() => choose(item)}>
                <span className="demo-case-icon" data-example={item.id}><Icon size={28} aria-hidden="true" /></span>
                <span className="demo-case-text"><strong>{item.title}</strong><span>{item.summary}</span></span>
              </button>
            </li>;
          })}
        </ul>
      </section> : finished ? <section className="demo-finished" aria-labelledby="demo-finished-title">
        <span className="demo-completion-icon"><ClipboardCheck size={30} aria-hidden="true" /></span>
        <h1 id="demo-finished-title" ref={heading} tabIndex={-1}>Ahora te toca ponerlo en práctica</h1>
        <p>Ya recorriste la demostración con el caso de {patient}</p>
        <TrackedRegistrationLink className="nuth-button demo-signup" href="/register" event={{ kind: 'register_link', surface: 'demo' }}>
          Crear mi cuenta gratis <ArrowRight size={18} aria-hidden="true" />
        </TrackedRegistrationLink>
        <p className="demo-signup-note">Con Google o correo. Sin tarjeta de crédito.</p>
        <div className="demo-finished-actions">
          <button className="demo-subtle-link" type="button" onClick={() => setFinished(false)}>Volver al seguimiento</button>
          <button className="demo-subtle-link" type="button" onClick={change}>Explorar otro caso</button>
        </div>
      </section> : stage && <article className="demo-stage" aria-labelledby="demo-stage-title">
        <header className="demo-stage-header">
          <p className="demo-caption">{patient} · {example.title}</p>
          <h1 id="demo-stage-title" ref={heading} tabIndex={-1}>
            {stageName === 'Indicaciones' ? `Indicaciones para ${example.firstName}` : stageName}
          </h1>
        </header>
        <div className="demo-stage-content">
          {stageName === 'Evaluación' && <h2>¿Qué encontramos?</h2>}
          <p>{stage.text}</p>
          {stage.detail && <div className="demo-stage-detail">
            <h2>{stage.detail.label}</h2>
            <p>{stage.detail.text}</p>
          </div>}
        </div>
        <div className="demo-stage-actions">
          <button className="nuth-button-secondary" type="button" onClick={() => step > 0 ? setStep(step - 1) : change()}>
            <ArrowLeft size={16} aria-hidden="true" /> {step ? 'Anterior' : 'Volver a los casos'}
          </button>
          <button className="nuth-button" type="button" onClick={advance}>
            {stageName === 'Seguimiento' ? 'Terminar demostración' : 'Siguiente'} <ArrowRight size={16} aria-hidden="true" />
          </button>
        </div>
      </article>}
    </main>
  </div>;
}
