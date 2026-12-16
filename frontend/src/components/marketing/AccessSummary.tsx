import { Gift, Users, Sparkles, TrendingUp } from 'lucide-react';
import { GoogleRegistrationButton } from './GoogleRegistrationButton';

const offers = [
  { icon: Users, name: 'Tu consultorio', price: 'Gratis', detail: 'Hasta 10 pacientes activos. Todas las herramientas de consulta, sin límite de tiempo.' },
  { icon: Sparkles, name: 'Inteligencia artificial', price: 'Desde $49 MXN', detail: 'Recarga créditos cuando los necesites. Cada función de IA consume créditos según su uso.' },
  { icon: TrendingUp, name: 'Expansión', price: '$39 MXN al mes', detail: 'Pacientes activos ilimitados. Renovación mensual hasta que canceles. Los créditos de IA se adquieren aparte.' },
];

export function AccessSummary() {
  return <section id="costos" className="landing-shell landing-section access-summary" aria-labelledby="access-title">
    <p className="landing-eyebrow">¿Cuánto cuesta usar Nuthrick?</p>
    <h2 id="access-title">Puedes comenzar gratis <em>y seguir así.</em></h2>
    <div className="access-offers">
      {offers.map(({ icon: Icon, name, price, detail }) => <article key={name}>
        <Icon size={26} aria-hidden="true" /><h3>{name}</h3><strong>{price}</strong><p>{detail}</p>
      </article>)}
    </div>
    <div className="access-bonus">
      <Gift size={29} aria-hidden="true" /><h3>Recibe hasta 10 créditos de IA de bienvenida</h3>
      <ol><li><strong>5 créditos</strong>Al crear tu cuenta</li>
        <li><strong>+5 créditos</strong>Al completar tu perfil y registrar a tu primer paciente activo</li></ol>
      <small>Cada bono tiene una vigencia de 90 días desde que lo recibes.</small>
    </div>
    <GoogleRegistrationButton event={{ kind: 'start_free', surface: 'landing' }} data-cta="access-google" />
  </section>;
}
