/* eslint-disable @next/next/no-html-link-for-pages -- Public links cross the SSR marketing / React Router product boundary. */
import { ArrowRight } from 'lucide-react';
import { TrackedRegistrationLink } from '@/src/components/marketing/TrackedRegistrationLink';
import { LandingHeader } from '@/src/components/marketing/LandingHeader';
import { ProspectChat } from '@/src/features/prospects/ProspectChat';
import { LandingDemo } from '@/src/features/demonstration/LandingDemo';
import { LandingProductSections } from '@/src/components/marketing/LandingProductSections';
import { Brand, BrandMark } from '@/src/components/ui/Brand';
import { publicPrice, type PublicPlan } from '@/src/lib/publicCommercial';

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
          <h1 id="landing-title">Tu consulta vale más que una dieta, <em>¿listo para el siguiente nivel?</em></h1>
          <TrackedRegistrationLink href="#como-funciona" className="landing-hero-cta" data-cta="hero-start-free" event={{ kind: 'start_free', surface: 'landing' }}>Comenzar gratis <ArrowRight size={20} aria-hidden="true" /></TrackedRegistrationLink>
          <p className="landing-trial-details">Sin tarjeta de crédito</p>
          <a className="landing-example-link" href="#precios">Ver precios</a>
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

      <LandingDemo />
      <LandingProductSections />

      <section id="precios" className="landing-shell landing-section landing-pricing" aria-labelledby="pricing-title">
        <div className="landing-section-intro"><h2 id="pricing-title">Precios de Nuthrick</h2></div>
        {plans.length > 0 ? (
          <div className="landing-plans">
            {plans.map(plan => (
              <article key={plan.id} className="landing-plan">
                <h3>{plan.name}</h3>
                <p className="landing-price">{publicPrice(plan.monthly_price, plan.currency)}<span> {plan.currency} / mes</span></p>
                {plan.annual_price !== null && <p className="landing-annual">{publicPrice(plan.annual_price, plan.currency)} {plan.currency} / año · pago anual</p>}
              </article>
            ))}
          </div>
        ) : <a className="landing-text-link" href="/planes">Ver precios <ArrowRight size={17} aria-hidden="true" /></a>}
        {plans.length > 0 && <a className="landing-text-link" href="/planes">Ver qué incluye cada plan <ArrowRight size={17} aria-hidden="true" /></a>}
        <section id="preguntas" className="landing-faq" aria-label="Preguntas frecuentes">
          {questions.map(([question, answer]) => <details key={question}><summary>{question}<span aria-hidden="true">+</span></summary><p>{answer}</p></details>)}
        </section>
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
        <TrackedRegistrationLink href="/register" className="landing-hero-cta" event={{ kind: 'register_link', surface: 'landing' }}>Comenzar gratis <ArrowRight size={20} aria-hidden="true" /></TrackedRegistrationLink>
        <p>Sin tarjeta de crédito</p>
      </section>
    </main>
    <footer className="landing-footer"><div className="landing-shell"><div><a href="/" aria-label="Nuthrick, inicio"><Brand /></a><p>Más presente en consulta.<br />Más tiempo para ti.</p><small>© 2026 Nuthrick</small></div><nav aria-label="Enlaces del pie"><a href="/login">Iniciar sesión</a><a href="/planes">Ver planes</a><TrackedRegistrationLink href="#como-funciona" event={{ kind: 'start_free', surface: 'landing' }}>Comenzar gratis</TrackedRegistrationLink><a href="/privacy">Privacidad</a><a href="/terms">Términos</a><a href="/refunds">Reembolsos</a>{supportEmail && <a href={`mailto:${supportEmail}`}>Contacto</a>}</nav></div></footer>
  </div><ProspectChat plans={plans} /></>;
}
