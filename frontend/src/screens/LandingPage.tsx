/* eslint-disable @next/next/no-html-link-for-pages -- Public links cross the SSR marketing / React Router product boundary. */
import { GoogleRegistrationButton } from '@/src/components/marketing/GoogleRegistrationButton';
import { TrackedRegistrationLink } from '@/src/components/marketing/TrackedRegistrationLink';
import { LandingHeader } from '@/src/components/marketing/LandingHeader';
import { ProspectChat } from '@/src/features/prospects/ProspectChat';
import { LandingCapabilities } from '@/src/components/marketing/LandingCapabilities';
import { LandingTestimonials } from '@/src/components/marketing/LandingTestimonials';
import { Brand, BrandMark } from '@/src/components/ui/Brand';
import { type PublicPlan } from '@/src/lib/publicCommercial';
import { CalendarDays, Route, Utensils } from 'lucide-react';

const questions = [
  ['¿Necesito una tarjeta bancaria para comenzar a utilizar Nuthrick?', [
    'No. Puedes crear tu cuenta y comenzar a explorar Nuthrick sin registrar una tarjeta bancaria. Queremos que conozcas el sistema, descubras sus herramientas y compruebes cómo puede ayudarte en tus consultas antes de tomar cualquier decisión.',
  ]],
  ['¿Tengo que cambiar mi manera de dar consultas?', [
    'No. Cada nutriólogo tiene su propia manera de trabajar. Nuthrick te propone una metodología para organizar tus consultas, pero puedes adaptarla a tus necesidades, decidir qué herramientas utilizar y conservar tu propio criterio profesional.',
  ]],
  ['¿Puedo utilizar mis propias preguntas durante la entrevista nutricional?', [
    'Sí. Puedes utilizar nuestras plantillas de entrevista, personalizarlas o crear las tuyas desde cero. Si ya tienes preguntas que te gusta hacer durante tus consultas, puedes incorporarlas al sistema y utilizarlas con tus pacientes.',
  ]],
  ['¿Puedo atender diferentes tipos de pacientes?', [
    'Sí. Nuthrick cuenta con entrevistas para distintos perfiles de pacientes, como embarazo, deportistas, enfermedades crónicas y pacientes en tratamiento con GLP-1. También puedes crear entrevistas personalizadas para atender otras necesidades.',
  ]],
  ['¿Qué diferencia a Nuthrick de otros programas de nutrición?', [
    'Nuestra prioridad es ayudarte a comprender qué necesita trabajar tu paciente antes de construir su plan de alimentación. Por eso, organizamos tus herramientas de evaluación, diagnóstico, objetivos, estrategias, indicaciones y seguimiento dentro de un mismo proceso de consulta.',
    'No queremos que únicamente entregues una dieta, sino que tengas herramientas para acompañar a tu paciente durante su proceso.',
  ]],
  ['¿Cómo me ayuda la inteligencia artificial durante mis consultas?', [
    'La inteligencia artificial te ayuda a analizar la información que recopilaste, identificar aspectos que pudieron pasar desapercibidos y proponer diagnósticos nutricionales, objetivos, estrategias e indicaciones.',
    'No tienes que aceptar todas sus recomendaciones. Tú puedes revisarlas, modificarlas o descartarlas. Las decisiones clínicas siempre serán tuyas.',
  ]],
  ['¿Tengo que utilizar la inteligencia artificial en todas mis consultas?', [
    'No. Puedes realizar tus consultas utilizando tu propio criterio y registrar manualmente tus diagnósticos, objetivos, estrategias e indicaciones. La inteligencia artificial está disponible cuando necesites apoyo, pero no es indispensable para consultar.',
  ]],
  ['¿Puedo crear mis propios planes de alimentación?', [
    'Sí. Puedes construir tus planes de alimentación, distribuir equivalentes, organizar los tiempos de comida, modificar recetas y ajustar ingredientes y porciones según las necesidades de cada paciente.',
    'Tú tienes el control sobre cómo quieres construir el plan.',
  ]],
  ['¿Cómo me ayuda Nuthrick a darle seguimiento a mis pacientes?', [
    'Cuando tu paciente regrese a consulta, podrás consultar lo que platicaron anteriormente, los problemas que identificaste, los objetivos que establecieron y las indicaciones que le proporcionaste.',
    'Así podrás retomar su proceso, revisar qué ha mejorado, identificar nuevas dificultades y decidir qué necesitan seguir trabajando, sin comenzar de cero en cada consulta.',
  ]],
  ['¿Puedo evaluar el progreso de mis pacientes más allá del peso?', [
    'Sí. Además de las mediciones corporales, puedes revisar los objetivos, hábitos y aspectos que acordaron trabajar durante sus consultas.',
    'También cuentas con herramientas de evaluación, cálculos y gráficas que corresponden a los perfiles clínicos disponibles. Esto te permite reconocer otros avances, incluso cuando el peso de tu paciente no ha cambiado.',
  ]],
  ['¿Mis pacientes necesitan descargar una aplicación?', [
    'No. Puedes compartirles un Super Link que podrán abrir directamente desde el navegador de su teléfono.',
    'Desde ahí podrán consultar sus indicaciones, estrategias, plan de alimentación y resultados, sin necesidad de instalar una aplicación.',
  ]],
  ['¿Puedo seguir entregando documentos en PDF y compartirlos por WhatsApp?', [
    'Sí. Sabemos que muchos pacientes están acostumbrados a recibir sus documentos por WhatsApp. Por eso, puedes exportar los documentos disponibles en formato PDF y compartirlos por ese medio.',
    'No tienes que cambiar la manera en que te comunicas con tus pacientes.',
  ]],
  ['¿Es complicado aprender a utilizar Nuthrick?', [
    'Nuthrick cuenta con diferentes herramientas, por lo que te recomendamos dedicar un poco de tiempo a conocerlas antes de comenzar a utilizarlo en tus consultas.',
    'No necesitas aprender todo desde el primer día. Puedes comenzar con las herramientas que utilizas habitualmente e incorporar las demás conforme te familiarices con el sistema.',
    'También contamos con tutoriales para ayudarte a conocer su funcionamiento.',
  ]],
  ['¿Por qué Nuthrick se encuentra en una etapa piloto?', [
    'Porque queremos construir un sistema que responda a las necesidades reales de los nutriólogos.',
    'Nuthrick es una plataforma en constante desarrollo. Seguiremos mejorando sus herramientas, incorporando funcionalidades y ajustando la experiencia de uso conforme conozcamos las necesidades de los profesionales que lo utilizan.',
    'Lo que conoces hoy es el comienzo de un sistema que continuará evolucionando.',
  ]],
  ['¿Puedo sugerir nuevas funciones o mejoras para Nuthrick?', [
    'Por supuesto. Queremos conocer lo que sucede en tus consultas, qué herramientas necesitas y qué aspectos del sistema podrían facilitar tu trabajo.',
    'Tus comentarios nos ayudarán a identificar oportunidades de mejora y a decidir qué funcionalidades debemos desarrollar o perfeccionar.',
    'Queremos que Nuthrick evolucione junto con los nutriólogos que lo utilizan.',
  ]],
] as const;

function ConsultationScene() {
  return (
    <figure className="landing-consultation-scene" aria-label="Ejemplo de consulta con el nutriólogo y el paciente frente a frente">
      <div className="landing-consultation-stage">
        <div className="landing-consultation-questions">
          <p>Lo que deberías explorar</p>
          <ul>
            <li><CalendarDays aria-hidden="true" /><span>¿Cómo es su rutina?</span></li>
            <li><Utensils aria-hidden="true" /><span>¿Qué suele comer?</span></li>
            <li><Route aria-hidden="true" /><span>¿Qué le cuesta cambiar?</span></li>
          </ul>
        </div>
        <blockquote className="landing-consultation-speech">«Quiero bajar de peso»</blockquote>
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
  );
}

function ConsultationStory() {
  return <section id="consulta" className="landing-section landing-consultation-story" aria-labelledby="consultation-story-title">
    <div className="landing-shell">
      <header className="landing-consultation-story-intro">
        <h2 id="consultation-story-title">Así es como Nuthrick te ayuda <em>a mejorar tus consultas</em></h2>
      </header>
      <ConsultationScene />
      <div className="landing-consultation-story-bridge">
        <p>
          Nuthrick reúne lo que tu paciente te cuenta y lo que observas en la evaluación. Así puedes
          <strong> acordar un primer paso</strong> con tu paciente y <strong>retomarlo en la siguiente consulta.</strong>
        </p>
      </div>
      <ol className="landing-consultation-steps">
        <li>
          <article>
            <p className="landing-consultation-step-label">Paso uno</p>
            <h3>Comprende</h3>
            <p>Descubres que tu paciente <strong>suele saltarse la comida</strong> cuando tiene mucho trabajo.</p>
          </article>
        </li>
        <li>
          <article>
            <p className="landing-consultation-step-label">Paso dos</p>
            <h3>Define</h3>
            <p>Acuerdan <strong>llevar una comida fácil de preparar</strong> en los días más ocupados.</p>
          </article>
        </li>
        <li>
          <article>
            <p className="landing-consultation-step-label">Paso tres</p>
            <h3>Acompaña</h3>
            <p><strong>Reconoces los días en que pudo llevarla</strong> y ajustan el plan para los días que se le complicaron.</p>
          </article>
        </li>
      </ol>
    </div>
  </section>;
}

export function LandingPage({ plans = [], supportEmail = null }: { plans?: PublicPlan[]; supportEmail?: string | null }) {
  return <><div className="landing landing-discovery">
    <a href="#contenido" className="landing-skip">Saltar al contenido</a>
    <LandingHeader />
    <main id="contenido">
      <section className="landing-hero landing-shell" aria-labelledby="landing-title">
        <div className="landing-hero-copy">
          <p className="landing-eyebrow">Software para nutriólogos</p>
          <h1 id="landing-title">Descubre lo que tu paciente necesita, <em>más allá de una dieta.</em></h1>
          <p className="landing-hero-description">Tus pacientes llegan buscando una dieta, pero muchas veces necesitan algo más. Nuthrick te ayuda a descubrir qué necesitan trabajar, apoyándote en la evaluación nutricional y la inteligencia artificial para definir objetivos, estrategias e indicaciones que puedas retomar junto con ellos en cada consulta.</p>
          <GoogleRegistrationButton className="landing-hero-google" data-cta="hero-start-google" event={{ kind: 'start_free', surface: 'landing' }} />
        </div>
        <figure className="landing-welcome">
          <video className="landing-welcome-video" width={720} height={1280} controls playsInline preload="none"
            poster="/videos/landing/bienvenido-a-nuthrick.jpg" aria-labelledby="landing-welcome-caption">
            <source src="/videos/landing/bienvenido-a-nuthrick.mp4" type="video/mp4" />
            <track kind="captions" src="/videos/landing/bienvenido-a-nuthrick.es.vtt" srcLang="es" label="Español" />
            <a href="/videos/landing/bienvenido-a-nuthrick.mp4">Abrir el video de bienvenida</a>
          </video>
          <figcaption id="landing-welcome-caption">Bienvenido a Nuthrick</figcaption>
        </figure>
      </section>

      <LandingTestimonials />
      <ConsultationStory />
      <LandingCapabilities />

      <section id="preguntas" className="landing-shell landing-section landing-faq" aria-labelledby="faq-title">
        <h2 id="faq-title">Preguntas frecuentes</h2>
        {questions.map(([question, answers]) => <details key={question}><summary>{question}<span aria-hidden="true">+</span></summary>{answers.map((answer, index) => <p key={`${question}-${index}`}>{answer}</p>)}</details>)}
      </section>
      <section className="landing-section landing-closing" aria-labelledby="landing-closing-title">
        <div className="landing-shell landing-closing-layout">
          <figure className="landing-closing-quote">
            <blockquote><h2 id="landing-closing-title">“Sin duda, hay que perderse para hallar <span className="landing-closing-quote-accent">destinos inalcanzables</span>; de lo contrario, todo el mundo sabría dónde están.”</h2></blockquote>
            <figcaption><cite>— Capitán Barbossa</cite></figcaption>
          </figure>
          <div className="landing-closing-action">
            <h3>Ahora te toca trazar tu propio camino.</h3>
            <GoogleRegistrationButton event={{ kind: 'register_link', surface: 'landing' }} />
            <p>Sin tarjeta de crédito</p>
          </div>
        </div>
      </section>
      <section id="creador" className="landing-founder landing-shell" aria-labelledby="founder-title">
        <div className="landing-founder-card">
          <img className="landing-founder-photo" src="/images/jose-olmedo-nuthrick-1280.webp" srcSet="/images/jose-olmedo-nuthrick-640.webp 640w, /images/jose-olmedo-nuthrick-1280.webp 1280w" sizes="(max-width: 760px) 100vw, 600px" width="1280" height="907" loading="lazy" decoding="async" alt="El nutriólogo que creó Nuthrick en su espacio de trabajo, con tres monitores y su perro." />
          <div className="landing-founder-copy">
            <p className="landing-eyebrow">Del consultorio al código</p>
            <h2 id="founder-title">Creado por un nutriólogo.<br /><em>Para nutriólogos.</em></h2>
            <p>Hay muchos programas de nutrición que hacen de todo. Pero quien mejor entiende lo que necesitas en consulta es alguien que también la vive.</p>
            <p className="landing-founder-signature"><BrandMark size={24} /> Así nace Nuthrick.</p>
          </div>
        </div>
      </section>
    </main>
    <footer className="landing-footer">
      <div className="landing-shell landing-footer-inner">
        <div className="landing-footer-brand">
          <a href="/" aria-label="Nuthrick, inicio"><Brand /></a>
          <p>Más presente en consulta.<br />Más tiempo para ti.</p>
        </div>
        <nav className="landing-footer-primary-nav" aria-label="Navegación del pie">
          <a href="/login">Iniciar sesión</a>
          <TrackedRegistrationLink href="/planes" event={{ kind: 'landing_plans_click', surface: 'landing' }}>Acceso y costos</TrackedRegistrationLink>
          <GoogleRegistrationButton event={{ kind: 'start_free', surface: 'landing' }} />
        </nav>
        <div className="landing-footer-meta">
          <small>© 2026 Nuthrick</small>
          <nav className="landing-footer-legal" aria-label="Enlaces legales">
            <a href="/privacy">Privacidad</a>
            <a href="/terms">Términos</a>
            <a href="/refunds">Reembolsos</a>
            {supportEmail && <a href={`mailto:${supportEmail}`}>Contacto</a>}
          </nav>
        </div>
      </div>
    </footer>
  </div><ProspectChat plans={plans} /></>;
}
