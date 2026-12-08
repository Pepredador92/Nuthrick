/* eslint-disable @next/next/no-html-link-for-pages -- Public links cross the SSR marketing / React Router product boundary. */
import { GoogleRegistrationButton } from '@/src/components/marketing/GoogleRegistrationButton';
import { LandingHeader } from '@/src/components/marketing/LandingHeader';
import { ProspectChat } from '@/src/features/prospects/ProspectChat';
import { LandingDemo } from '@/src/features/demonstration/LandingDemo';
import { LandingProductSections } from '@/src/components/marketing/LandingProductSections';
import { LandingTestimonials } from '@/src/components/marketing/LandingTestimonials';
import { Brand, BrandMark } from '@/src/components/ui/Brand';
import { type PublicPlan } from '@/src/lib/publicCommercial';

const questions = [
  ['¿Necesito tarjeta para comenzar?', 'Puedes explorar los casos ficticios y crear tu cuenta con Google o correo sin agregar una tarjeta.'],
  ['¿Puedo editar el menú después de generarlo?', 'Sí. En el Taller de dietas puedes ajustar ingredientes y porciones antes de compartirlo.'],
  ['¿Cómo le entrego a mi paciente lo que trabajamos?', 'Puedes compartirlo por enlace o elegir qué incluir en un PDF. También puedes descargar el texto de la consulta y editarlo antes de enviarlo.'],
  ['¿Puedo usar mis propias preguntas en consulta?', 'Sí. Personaliza tus plantillas y define cuánto tiempo quieres dedicarle a la entrevista.'],
];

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
      <LandingDemo />
      <LandingProductSections />

      <section id="preguntas" className="landing-shell landing-section landing-faq" aria-labelledby="faq-title">
        <h2 id="faq-title">Preguntas frecuentes</h2>
        {questions.map(([question, answer]) => <details key={question}><summary>{question}<span aria-hidden="true">+</span></summary><p>{answer}</p></details>)}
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
      <section className="landing-shell landing-section landing-closing">
        <h2>Ahora te toca a ti.</h2>
        <p>Organiza tu primera consulta en Nuthrick.</p>
        <GoogleRegistrationButton event={{ kind: 'register_link', surface: 'landing' }} />
        <p>Sin tarjeta de crédito</p>
      </section>
    </main>
    <footer className="landing-footer"><div className="landing-shell"><div><a href="/" aria-label="Nuthrick, inicio"><Brand /></a><p>Más presente en consulta.<br />Más tiempo para ti.</p><small>© 2026 Nuthrick</small></div><nav aria-label="Enlaces del pie"><a href="/login">Iniciar sesión</a><a href="/planes">Ver planes</a><GoogleRegistrationButton event={{ kind: 'start_free', surface: 'landing' }} /><a href="/privacy">Privacidad</a><a href="/terms">Términos</a><a href="/refunds">Reembolsos</a>{supportEmail && <a href={`mailto:${supportEmail}`}>Contacto</a>}</nav></div></footer>
  </div><ProspectChat plans={plans} /></>;
}
