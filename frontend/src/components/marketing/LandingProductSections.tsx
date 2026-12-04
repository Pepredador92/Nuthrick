import { ArrowDown, ArrowRight, Calculator, ClipboardList, FileText, HeartPulse, Pill, Sparkles, Utensils } from 'lucide-react';

const assistant = [
  { icon: ClipboardList, title: 'Recordatorio de 24 horas', text: 'Organiza lo que comió tu paciente durante el día.' },
  { icon: Calculator, title: 'Cálculos antropométricos', text: 'Consulta los resultados a partir de las mediciones que registraste.' },
  { icon: Sparkles, title: 'Propuestas clínicas', text: 'Revisa propuestas de diagnóstico, objetivos, estrategias e indicaciones.' },
  { icon: Utensils, title: 'Plan de alimentación', text: 'Genera una propuesta y adáptala a tu paciente.' },
];

import { Phone } from './LandingPhone';
import { LandingSupplementExample } from './LandingSupplementExample';

function MenuPhone() {
  return <Phone title="Mi plan de alimentación" tone="menu">
    <p className="landing-screen-label">Menú de Ana</p>
    <div className="landing-meals">
      <div><strong>Desayuno</strong><p>Avena con yogur y fresas</p></div>
      <div><strong>Comida</strong><p>Tazón de pollo, arroz y verduras</p></div>
      <div><strong>Cena</strong><p>Tostadas de frijoles con aguacate</p></div>
    </div>
  </Phone>;
}

export function LandingProductSections() {
  return <>
    <section className="landing-shell landing-section">
      <div className="landing-section-intro"><h2>Menús personalizados <em>en segundos</em></h2><p>Genera un menú con los datos de la consulta y el SMAE.</p></div>
      <div className="landing-menu-flow">
        <ol className="landing-feature-grid landing-menu-steps">
          <li>
            <span className="landing-step-number">Paso 1</span><ClipboardList aria-hidden="true" />
            <h3>Abre el Taller de dietas</h3><p>Retoma los datos de la consulta.</p>
            <ArrowDown className="landing-menu-next" size={22} aria-hidden="true" />
          </li>
          <li>
            <span className="landing-step-number">Paso 2</span><Utensils aria-hidden="true" />
            <h3>Genera el menú</h3><p>Obtén una propuesta en segundos.</p>
            <ArrowDown className="landing-menu-next" size={22} aria-hidden="true" />
          </li>
          <li>
            <span className="landing-step-number">Paso 3</span><FileText aria-hidden="true" />
            <h3>Ajusta y comparte</h3><p>Edita porciones e ingredientes. Exporta en PDF o TXT.</p>
            <ArrowRight className="landing-menu-next landing-menu-to-phone" size={28} aria-hidden="true" />
          </li>
        </ol>
        <div className="landing-menu-result"><p className="landing-eyebrow">Así lo recibe tu paciente</p><MenuPhone /></div>
      </div>
    </section>
    <section className="landing-product">
      <div className="landing-shell landing-section">
        <div className="landing-section-intro"><h2>Dale a tus pacientes <em>más que una dieta</em></h2><p>Con Superlink, tu paciente tiene a la mano lo que acordaron y puede consultarlo entre citas.</p></div>
        <div className="landing-feature-grid">
          <MenuPhone />
          <Phone title="Mis indicaciones" tone="care">
            <p className="landing-screen-label">Acuerdo de la consulta</p>
            <h4>Prepara tu comida para dos turnos</h4>
            <p>Lleva la comida que acordamos y aprovecha tu pausa para comer.</p>
            <p className="landing-screen-label">Para la próxima cita</p>
            <p>Anota cuánta hambre sentiste al llegar a casa.</p>
          </Phone>
          <Phone title="Mi suplementación" tone="supplement">
            <p className="landing-screen-label">Pauta de ejemplo</p>
            <h4>Suplemento A · Cápsulas</h4>
            <dl><dt>Horario</dt><dd>Por la mañana</dd><dt>Duración</dt><dd>Hasta la próxima revisión</dd></dl>
          </Phone>
        </div>
      </div>
    </section>
    <section className="landing-shell landing-section">
      <div className="landing-section-intro"><h2>Complementa tu consulta <em>con suplementos</em></h2><p>Explora el catálogo por síntoma o situación clínica. Revisa las presentaciones y prepara las indicaciones para tu paciente.</p></div>
      <LandingSupplementExample />
    </section>
    <section id="nuthrick-ai" className="landing-product">
      <div className="landing-shell landing-section">
        <div className="landing-section-intro"><h2>Asistente <em>Nuthrick</em></h2><p>Convierte los datos de la consulta en propuestas que puedes revisar y ajustar.</p></div>
        <div className="landing-ai-root"><Sparkles aria-hidden="true" /><strong>Inteligencia artificial</strong></div>
        <div className="landing-feature-grid landing-assistant-grid">{assistant.map(({ icon: Icon, title, text }, index) => <article key={title} data-output={index}><span className="landing-ai-arrow"><ArrowDown aria-hidden="true" size={19} /></span><Icon aria-hidden="true" /><h3>{title}</h3><p>{text}</p></article>)}</div>
      </div>
    </section>
  </>;
}
