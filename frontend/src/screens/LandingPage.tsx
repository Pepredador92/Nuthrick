/* eslint-disable @next/next/no-html-link-for-pages -- Public links cross the SSR marketing / React Router product boundary. */
import { ArrowRight, CalendarCheck, ClipboardList, MessageCircle, Sparkles, Target } from 'lucide-react';
import { TrackedRegistrationLink } from '@/src/components/marketing/TrackedRegistrationLink';
import { LandingHeader } from '@/src/components/marketing/LandingHeader';
import { ProspectChat } from '@/src/features/prospects/ProspectChat';
import { demonstrationPath } from '@/src/features/demonstration/cases';
import { Brand, BrandMark } from '@/src/components/ui/Brand';
import { publicPrice, type PublicPlan } from '@/src/lib/publicCommercial';

const questions = [
  ['¿Cómo le entrego a mi paciente lo que trabajamos?', 'Puedes compartirlo por enlace o elegir qué incluir en un PDF. También puedes descargar el texto de la consulta y editarlo antes de enviarlo.'],
  ['¿Puedo usar mis propias preguntas en consulta?', 'Sí. Personaliza tus plantillas y define cuánto tiempo quieres dedicarle a la entrevista.'],
];

const journey = [
  { tone: 'interview', icon: MessageCircle, title: 'En consulta', text: 'Tu paciente te cuenta que, si sale tarde del trabajo, cena lo primero que encuentra. Lo anotas en su expediente.' },
  { tone: 'ai', icon: Sparkles, title: 'Revisión guiada', text: 'Nuthrick te ayuda a identificar qué le complica la cena a tu paciente y te sugiere objetivos y estrategias para revisar.' },
  { tone: 'objective', icon: Target, title: 'Qué van a probar', text: 'Acuerdan cómo dejar resuelta la cena en dos días de trabajo.' },
  { tone: 'directions', icon: ClipboardList, title: 'Indicaciones para casa', text: 'Le compartes los resultados que elijas, el objetivo y los pasos que va a seguir.' },
  { tone: 'follow-up', icon: CalendarCheck, title: 'La próxima consulta', text: 'Acuerdan revisar qué días pudo preparar la cena y qué se le complicó.' },
] as const;

export function LandingPage({ plans = [], supportEmail = null }: { plans?: PublicPlan[]; supportEmail?: string | null }) {
  return <><div className="landing landing-discovery">
    <a href="#contenido" className="landing-skip">Saltar al contenido</a>
    <LandingHeader />
    <main id="contenido">
      <section className="landing-hero landing-shell" aria-labelledby="landing-title">
        <div className="landing-hero-copy">
          <p className="landing-eyebrow">Software para nutriólogos</p>
          <h1 id="landing-title">Tu consulta vale más que una dieta, <em>¿listo para el siguiente nivel?</em></h1>
          <p className="landing-lead">Acompaña a tus pacientes con calidad y demuestra que tu trabajo vale más que una dieta hecha con IA.</p>
          <TrackedRegistrationLink href={demonstrationPath} className="landing-hero-cta" data-cta="hero-start-free" event={{ kind: 'start_free', surface: 'landing' }}>Comenzar gratis <ArrowRight size={20} aria-hidden="true" /></TrackedRegistrationLink>
          <p className="landing-trial-details">Sin tarjeta de crédito · <a href="#precios">Ver precios</a></p>
          <a className="landing-example-link" href={demonstrationPath}>Ver una consulta de ejemplo</a>
          <div className="landing-trust">
            <span className="landing-trust-mark" aria-hidden="true"><BrandMark size={30} /></span>
            <div>
              <span className="landing-trust-label">Ya es parte de otras consultas</span>
              <p>Muchos nutriólogos ya utilizan Nuthrick para mejorar su consulta y revolucionar la profesión.</p>
            </div>
          </div>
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

      <section id="como-funciona" className="landing-product" aria-labelledby="product-title">
        <div className="landing-shell landing-section">
          <div className="landing-section-intro">
            <p className="landing-eyebrow">Ejemplo ficticio</p>
            <h2 id="product-title">El recorrido de un paciente <em>en tu consulta</em></h2>
          </div>
          <ol className="landing-journey" role="list">
            {journey.map(({ tone, icon: Icon, title, text }) => (
              <li className="landing-journey-step" data-tone={tone} id={tone === 'ai' ? 'nuthrick-ai' : undefined} key={tone}>
                <span className="landing-journey-icon"><Icon size={21} aria-hidden="true" /></span>
                <div><h3>{title}</h3><p>{text}</p></div>
              </li>
            ))}
          </ol>
          <a className="landing-text-link" href={demonstrationPath}>
            Explorar la demostración <ArrowRight size={17} aria-hidden="true" />
          </a>
        </div>
      </section>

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
    </main>
    <footer className="landing-footer"><div className="landing-shell"><div><a href="/" aria-label="Nuthrick, inicio"><Brand /></a><p>Más presente en consulta.<br />Más tiempo para ti.</p><small>© 2026 Nuthrick</small></div><nav aria-label="Enlaces del pie"><a href="/login">Iniciar sesión</a><a href="/planes">Ver planes</a><TrackedRegistrationLink href={demonstrationPath} event={{ kind: 'start_free', surface: 'landing' }}>Comenzar gratis</TrackedRegistrationLink><a href="/privacy">Privacidad</a><a href="/terms">Términos</a><a href="/refunds">Reembolsos</a>{supportEmail && <a href={`mailto:${supportEmail}`}>Contacto</a>}</nav></div></footer>
  </div><ProspectChat plans={plans} /></>;
}
