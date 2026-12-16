/* eslint-disable @next/next/no-html-link-for-pages -- Public links cross the SSR marketing / React Router product boundary. */
import { GoogleRegistrationButton } from '@/src/components/marketing/GoogleRegistrationButton';
import { TrackedRegistrationLink } from '@/src/components/marketing/TrackedRegistrationLink';
import { LandingHeader } from '@/src/components/marketing/LandingHeader';
import { ProspectChat } from '@/src/features/prospects/ProspectChat';
import { LandingCapabilities } from '@/src/components/marketing/LandingCapabilities';
import { LandingTestimonials } from '@/src/components/marketing/LandingTestimonials';
import { Brand, BrandMark } from '@/src/components/ui/Brand';
import { type PublicPlan } from '@/src/lib/publicCommercial';
import { ConsultationStory } from '@/src/components/marketing/ConsultationStory';
import { LandingInterests } from '@/src/components/marketing/LandingInterests';
import { AccessSummary } from '@/src/components/marketing/AccessSummary';
import { Check } from 'lucide-react';

const questions = [
  ['¿Nuthrick es realmente gratis?', ['Sí. Puedes atender hasta 10 pacientes activos sin límite de tiempo y sin registrar una tarjeta. Las herramientas de consulta están incluidas. El uso de IA consume créditos.']],
  ['¿Cuándo tendría que pagar?', ['Solo si decides recargar créditos de IA o contratar Expansión. Llegar a 10 pacientes no genera ningún cobro automático.']],
  ['¿Cómo puedo atender a más de 10 pacientes activos?', ['Con Expansión puedes tener pacientes activos ilimitados por $39 MXN al mes. Si cancelas, conservas la capacidad hasta terminar el periodo pagado.']],
  ['¿Los pacientes archivados cuentan dentro de los 10?', ['No. Conservas sus expedientes y su historial. Para iniciar otra consulta con ellos necesitas reactivarlos.']],
  ['¿Necesito comprar créditos para dar consulta?', ['No. Puedes trabajar de forma manual. Al registrarte recibes 5 créditos de IA y ganas otros 5 al completar tu perfil y registrar a tu primer paciente activo. Cada bono vence a los 90 días de recibirlo.']],
  ['¿Puedo generar dietas automáticamente?', ['Sí. En el Taller de dietas puedes generar un menú basado en el SMAE y ajustar ingredientes, equivalentes y porciones antes de compartirlo.']],
  ['¿Puedo personalizar las entrevistas?', ['Sí. Puedes crear tus propias preguntas o adaptar una entrevista de embarazo, pediatría, deporte u otros perfiles.']],
  ['¿Cómo puedo dar seguimiento?', ['Retoma los objetivos de cada consulta y compara mediciones y gráficas de evolución según el perfil de tu paciente.']],
  ['¿Mis pacientes necesitan descargar una aplicación?', ['No. Abren su Super Link en el navegador y consultan lo que decidas compartir. También puedes enviar documentos PDF por WhatsApp.']],
] as const;

export function LandingPage({ plans = [], supportEmail = null }: { plans?: PublicPlan[]; supportEmail?: string | null }) {
  return <><div className="landing landing-discovery">
    <a href="#contenido" className="landing-skip">Saltar al contenido</a>
    <LandingHeader />
    <main id="contenido">
      <LandingInterests />
      <section className="landing-hero landing-shell" aria-labelledby="landing-title">
        <div className="landing-hero-copy">
          <p className="landing-eyebrow">Software para nutriólogos</p>
          <h1 id="landing-title">Tu consulta vale <em>más que una dieta.</em></h1>
          <p className="landing-hero-description">Organiza tus consultas, crea planes de alimentación y acompaña la evolución de tus pacientes desde una plataforma <strong>gratuita</strong> para nutriólogos. Usa la inteligencia artificial cuando quieras ahorrar tiempo.</p>
          <GoogleRegistrationButton className="landing-hero-google" data-cta="hero-start-google" event={{ kind: 'start_free', surface: 'landing' }} />
          <ul className="access-perks">{['Sin tarjeta bancaria','Sin mensualidades obligatorias','Hasta 10 pacientes activos gratis'].map(text => <li key={text}><Check size={16} aria-hidden="true" />{text}</li>)}</ul>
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
      <AccessSummary />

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
            <p>Comienza a organizar tus consultas gratis con Nuthrick.</p>
            <GoogleRegistrationButton event={{ kind: 'register_link', surface: 'landing' }} />
            <p>Sin tarjeta bancaria · Sin mensualidades obligatorias</p>
          </div>
        </div>
      </section>
      <section id="creador" className="landing-founder landing-shell" aria-labelledby="founder-title">
        <div className="landing-founder-card">
          <img className="landing-founder-photo" src="/images/jose-olmedo-nuthrick-1280.webp" srcSet="/images/jose-olmedo-nuthrick-640.webp 640w, /images/jose-olmedo-nuthrick-1280.webp 1280w" sizes="(max-width: 760px) 100vw, 600px" width="1280" height="907" loading="lazy" decoding="async" alt="El nutriólogo que creó Nuthrick en su espacio de trabajo, con tres monitores y su perro." />
          <div className="landing-founder-copy">
            <p className="landing-eyebrow">Del consultorio al código</p>
            <h2 id="founder-title">Creado por un nutriólogo.<br /><em>Para nutriólogos.</em></h2>
            <p>Creé Nuthrick porque siempre he creído que nuestro trabajo vale mucho más que la dieta que entregamos.</p>
            <p>Vale por lo que descubrimos, las decisiones que tomamos y la manera en que acompañamos a cada paciente. Quería una herramienta para organizar ese trabajo en mi consultorio y ponerla al alcance de otros nutriólogos.</p>
            <p className="landing-founder-signature"><BrandMark size={24} /> José Olmedo · Nutriólogo y fundador de Nuthrick</p>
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
