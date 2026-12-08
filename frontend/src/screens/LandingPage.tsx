/* eslint-disable @next/next/no-html-link-for-pages -- Public links cross the SSR marketing / React Router product boundary. */
import { GoogleRegistrationButton } from '@/src/components/marketing/GoogleRegistrationButton';
import { LandingHeader } from '@/src/components/marketing/LandingHeader';
import { ProspectChat } from '@/src/features/prospects/ProspectChat';
import { LandingCapabilities } from '@/src/components/marketing/LandingCapabilities';
import { LandingTestimonials } from '@/src/components/marketing/LandingTestimonials';
import { Brand, BrandMark } from '@/src/components/ui/Brand';
import { type PublicPlan } from '@/src/lib/publicCommercial';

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

function ConsultationStory() {
  return <section className="landing-section landing-consultation-story" aria-labelledby="consultation-story-title">
    <div className="landing-shell">
      <header className="landing-consultation-story-intro">
        <h2 id="consultation-story-title">Dale a tu paciente algo más que una dieta.</h2>
        <p>El motivo de consulta es el punto de partida. Escuchar y evaluar te ayuda a <strong>comprender qué necesita trabajar cada paciente</strong> y a decidir cómo acompañarlo.</p>
      </header>
      <ol className="landing-consultation-steps">
        <li>
          <blockquote className="landing-patient-voice"><span>Motivo de consulta del paciente</span>«Quiero bajar de peso»</blockquote>
          <article><h3>Comprende</h3><p>Explora qué hay detrás de esa meta. La entrevista y la evaluación te ayudan a <strong>identificar qué necesita trabajar primero</strong>.</p></article>
        </li>
        <li><article><h3>Define</h3><p>Acuerden <strong>un objetivo y acciones que pueda llevar a su día a día</strong>. Decide qué indicaciones y qué plan apoyarán ese objetivo.</p></article></li>
        <li><article><h3>Acompaña</h3><p>En la siguiente consulta, <strong>retomen lo que acordaron</strong>, revisen qué funcionó y ajusten lo que siga siendo difícil.</p></article></li>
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
          <a href="/planes">Ver planes</a>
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
