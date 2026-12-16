'use client';

import { useState } from 'react';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { trackLandingInterest } from '@/src/services/siteAnalytics';

const stories = [
  {
    id: 'weight', title: 'Quiero bajar de peso',
    scenes: [
      ['Yo nada más quiero una dieta. Ya probé tres.', 'Tres dietas distintas y siempre pasa lo mismo. Algo se repite.'],
      ['En el trabajo no paro. Llego a casa con muchísima hambre.', 'Ahí está la pista. Los tres menús suponían que tenía tiempo para comer al mediodía.'],
    ],
    steps: ['Su turno coincide con la hora de la comida. Preparar otro menú con el mismo horario le dejaría el mismo problema.', 'Buscan una pausa que sí tenga disponible y eligen una comida que pueda llevar al trabajo.', 'Revisan qué días pudo hacer esa pausa y cómo cambió el hambre al llegar a casa.'],
  },
  {
    id: 'energy', title: 'Siempre me siento cansado',
    scenes: [
      ['Últimamente termino el entrenamiento agotado.', 'Entrena lo mismo que antes. ¿Qué cambió fuera del gimnasio?'],
      ['Desde que cambié de turno entreno al salir. A veces voy sin haber comido.', 'El entrenamiento sigue igual. Lo que cambió fue el tiempo desde su última comida. Vale la pena explorarlo.'],
    ],
    steps: ['Revisan juntos sus horarios de comida, descanso y entrenamiento.', 'Acuerdan probar una colación que pueda llevar los días que sale directo a entrenar.', 'Comparan cómo se sintió en cada entrenamiento y revisan qué más puede influir en el cansancio.'],
  },
  {
    id: 'prenatal', title: 'Estoy embarazada y quiero comer bien',
    scenes: [
      ['Me preocupa no estar comiendo bien. Ya casi no desayuno.', 'Antes desayunaba todos los días. Hay algo en las mañanas que ahora se lo dificulta.'],
      ['El olor de la cocina me da náuseas. En la tarde sí puedo comer.', 'La pista está en el olor. Necesito saber qué alimentos y preparaciones tolera mejor.'],
    ],
    steps: ['Identifican los olores que le molestan y los momentos del día en que se siente mejor.', 'Eligen opciones que tolere y que pueda dejar preparadas desde la noche anterior.', 'Revisan qué pudo comer, cómo siguieron las náuseas y cómo evoluciona su peso durante el embarazo.'],
  },
  {
    id: 'diabetes', title: 'Me diagnosticaron diabetes',
    scenes: [
      ['Desde el diagnóstico ya no como con mi familia.', 'Quiere cuidarse, pero dejó de compartir la comida. ¿Qué entendió de las indicaciones?'],
      ['Pensé que tenía que cocinar todo aparte. En casa siempre hay tortillas.', 'Le preocupa tener que elegir entre cuidarse y comer en familia. Empecemos por revisar lo que ya preparan.'],
    ],
    steps: ['Revisan las comidas familiares y las dudas que surgieron después del diagnóstico.', 'Eligen un platillo habitual y acuerdan cómo adaptar las porciones a su plan.', 'En la siguiente consulta revisan qué pudo compartir en casa y qué dudas le quedan.'],
  },
] as const;

export function ConsultationStory() {
  const [story, select] = useState<typeof stories[number]>(stories[0]);
  const [page, setPage] = useState(0);
  const [voice, thought] = story.scenes[page];
  return <section id="consulta" className="landing-section landing-consultation-story" aria-labelledby="consultation-story-title">
    <div className="landing-shell">
      <header className="landing-consultation-story-intro">
        <h2 id="consultation-story-title">¿Y si tu paciente necesita <em>algo más que una dieta?</em></h2>
        <p>Elige un motivo de consulta y sigue las pistas de cada caso ficticio.</p>
      </header>
      <div role="group" aria-label="Motivos de consulta" className="story-options">
        {stories.map(item => <button key={item.id} type="button" aria-pressed={item === story}
          onClick={() => { select(item); setPage(0); trackLandingInterest(item.id); }}>{item.title}</button>)}
      </div>
      <figure className="landing-consultation-scene" aria-label="Ejemplo de consulta con el nutriólogo y el paciente frente a frente">
        <div className="landing-consultation-stage" aria-live="polite" aria-atomic="true">
          <blockquote key={voice} className="landing-consultation-speech">«{voice}»</blockquote>
          <div key={thought} className="landing-consultation-questions"><p>Lo que piensa el nutriólogo</p>{thought}</div>
          <svg className="landing-consultation-pictogram" viewBox="0 0 640 249" aria-hidden="true">
            {/* Floor and chairs */}
            <ellipse cx="320" cy="205" rx="246" ry="13" fill="var(--consultation-ground)" />
            <path
              d="M84 204h472 M98 109v41a10 10 0 0 0 10 10h64 m-56 0-12 44 m54-44 12 44
                 M542 109v41a10 10 0 0 1-10 10h-64 m56 0 12 44 m-54-44-12 44"
              className="landing-consultation-furniture"
            />
            {/* Nutritionist facing right */}
            <g className="landing-consultation-professional">
              <path d="M153 136h47a13 13 0 0 1 13 10l13 58h17" opacity=".72" />
              <path className="landing-consultation-drawing-fill" d="M135 77h24a25 25 0 0 1 25 25v34h-62v-39c0-11 5-20 13-20Z" />
              <path d="M125 135v10a15 15 0 0 0 15 15h51l9 44h19" />
              <path d="M159 96l15 28h41" />
              <circle className="landing-consultation-head" cx="153" cy="53" r="24" />
            </g>
            {/* Patient facing left */}
            <g className="landing-consultation-patient">
              <path d="M487 136h-47a13 13 0 0 0-13 10l-13 58h-17" opacity=".72" />
              <path className="landing-consultation-drawing-fill" d="M505 79h-24a25 25 0 0 0-25 25v32h62V99c0-11-5-20-13-20Z" />
              <path d="M515 135v10a15 15 0 0 1-15 15h-51l-9 44h-19" />
              <path d="m479 103-24 17-32-19-12 1" />
              <circle className="landing-consultation-head" cx="487" cy="53" r="24" />
            </g>
            {/* Desk and laptop share the same drawing scale as the seated figures */}
            <g className="landing-consultation-desk">
              <path d="m268 142 104 62m0-62-104 62" />
              <rect x="216" y="129" width="208" height="12" rx="6" className="landing-consultation-desk-surface" />
              <path d="M221 128h77m-64 0 7-29a3 3 0 0 1 3-2h40a3 3 0 0 1 3 4l-6 27Z" className="landing-consultation-laptop" />
            </g>
            <path className="landing-consultation-scene-link" d="M153 204v14a10 10 0 0 0 10 10h147a10 10 0 0 1 10 10v11" />
            <circle className="landing-consultation-scene-node" cx="153" cy="204" r="4" />
          </svg>
        </div>
      </figure>
      <div className="story-nav">
        <button type="button" aria-expanded={page === 1} aria-controls="story-outcome" onClick={() => {
          if (!page) trackLandingInterest(story.id);
          setPage(page ? 0 : 1);
        }}>{page ? <><ArrowLeft size={17} /> Volver al inicio del caso</> : <>Descubrir la siguiente pista <ArrowRight size={17} /></>}</button>
      </div>
      <div id="story-outcome" hidden={!page}>
        <ol className="landing-consultation-steps" key={story.id}>
          {story.steps.map((step, i) => <li key={step}><article>
            <p className="landing-consultation-step-label">Paso {i+1}</p>
            <h3>{['Comprende','Define','Acompaña'][i]}</h3><p>{step}</p>
          </article></li>)}
        </ol>
        <p className="story-end"><strong>Eso también es dar consulta.</strong> Nuthrick te ayuda a organizar cada parte del proceso.</p>
      </div>
    </div>
  </section>;
}
