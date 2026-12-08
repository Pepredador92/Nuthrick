import {
  Activity,
  Apple,
  Baby,
  CalendarDays,
  Check,
  ClipboardCheck,
  ClipboardList,
  FileText,
  FolderOpen,
  Globe,
  HeartPulse,
  History,
  Leaf,
  Link2,
  MessageCircle,
  Pill,
  Scale,
  Sparkles,
  Target,
  Utensils,
  Weight,
  type LucideIcon,
} from 'lucide-react';

const profiles: { name: string; sample: string; Icon: LucideIcon; tone: string }[] = [
  { name: 'Exploratoria', sample: 'Motivo · hábitos', Icon: MessageCircle, tone: 'moss' },
  { name: 'Personalizada', sample: 'Ejemplo: control de peso', Icon: Weight, tone: 'gold' },
  { name: 'Prenatal', sample: 'Etapa · síntomas', Icon: Baby, tone: 'rose' },
  { name: 'Deportiva', sample: 'Entrenamiento · recuperación', Icon: Activity, tone: 'blue' },
  { name: 'Enfermedades crónicas', sample: 'Antecedentes · tratamiento', Icon: HeartPulse, tone: 'bark' },
  { name: 'GLP-1', sample: 'Tratamiento · tolerancia', Icon: Pill, tone: 'sage' },
];

const tools: { label: string; Icon: LucideIcon }[] = [
  { label: 'Expedientes clínicos', Icon: FolderOpen },
  { label: 'Historial de consultas', Icon: History },
  { label: 'Agenda con Google Calendar', Icon: CalendarDays },
  { label: 'Documentos en PDF', Icon: FileText },
  { label: 'Compartir por WhatsApp', Icon: MessageCircle },
  { label: 'Perfil profesional público', Icon: Globe },
];

function ProfileCard({ name, sample, Icon, tone }: (typeof profiles)[number]) {
  return <li className="lc-profile" data-tone={tone}>
    <span className="lc-profile-icon"><Icon size={17} aria-hidden="true" /></span>
    <span className="lc-profile-copy"><strong>{name}</strong><small>{sample}</small></span>
  </li>;
}

function InterviewIllustration() {
  return <div className="lc-interview-diagram" aria-label="Diagrama de plantillas de entrevista por tipo de paciente">
    <div className="lc-interview-path">
      <div className="lc-interview-hub"><span><ClipboardList size={21} aria-hidden="true" /></span><div><small>PLANTILLAS DE ENTREVISTA</small><strong>Elige una base y adáptala a tu consulta</strong></div></div>
      <div className="lc-interview-versions" aria-label="Versiones de cada plantilla"><span>Inicial</span><span>Seguimiento</span><span className="is-editable">Copia editable</span></div>
    </div>
    <div className="lc-interview-connector" aria-hidden="true"><i /><i /><i /><i /><i /><i /></div>
    <div className="lc-profile-grid-heading"><strong>Plantillas para distintos perfiles</strong><span>Perfiles de ejemplo</span></div>
    <ul className="lc-profile-grid" aria-label="Perfiles de pacientes">{profiles.map(profile => <ProfileCard key={profile.name} {...profile} />)}</ul>
    <p className="lc-illustration-caption">Cada plantilla tiene una versión inicial y otra de seguimiento.</p>
  </div>;
}

const proposals = [
  { title: 'Diagnóstico PES', text: 'Problema, etiología y signos o síntomas.', Icon: ClipboardCheck, tone: 'gold', action: 'Revisar propuesta' },
  { title: 'Objetivos', text: 'Qué quieren trabajar juntos.', Icon: Target, tone: 'sage', action: 'Acordar objetivo' },
  { title: 'Estrategias', text: 'Opciones para abordar el problema.', Icon: Leaf, tone: 'moss', action: 'Revisar estrategia' },
  { title: 'Indicaciones', text: 'Acciones para llevar a su día a día.', Icon: ClipboardList, tone: 'blue', action: 'Preparar indicaciones' },
];

function ClinicalDiagram() {
  return <div className="lc-clinical-map" aria-label="Flujo de revisión clínica con apoyo de inteligencia artificial">
    <svg className="lc-clinical-lines" viewBox="0 0 1200 590" preserveAspectRatio="none" aria-hidden="true" focusable="false">
      <path d="M300 78 C300 126 480 120 600 173" /><path d="M900 78 C900 126 720 120 600 173" />
      <path d="M600 252 C600 289 150 284 150 343" /><path d="M600 252 C600 289 450 284 450 343" />
      <path d="M600 252 C600 289 750 284 750 343" /><path d="M600 252 C600 289 1050 284 1050 343" />
      <path d="M150 444 C150 501 480 490 600 535" /><path d="M450 444 C450 492 520 492 600 535" />
      <path d="M750 444 C750 492 680 492 600 535" /><path d="M1050 444 C1050 501 720 490 600 535" />
    </svg>
    <div className="lc-clinical-sources">
      <article className="lc-clinical-source"><span className="lc-source-icon"><MessageCircle size={19} /></span><div><strong>Entrevista nutricional</strong><p>Hábitos alimentarios · dificultades · estilo de vida</p></div><span className="lc-source-detail">Lo que cuenta tu paciente</span></article>
      <article className="lc-clinical-source"><span className="lc-source-icon"><Activity size={19} /></span><div><strong>Evaluación nutricional</strong><p>Mediciones · resultados · hallazgos clínicos</p></div><span className="lc-source-detail">Lo que observas y mides</span></article>
    </div>
    <div className="lc-ai-analysis"><span className="lc-ai-icon"><Sparkles size={21} aria-hidden="true" /></span><div><small>APOYO PARA TU REVISIÓN</small><strong>Análisis clínico con apoyo de IA</strong><p>Nuthrick organiza los hallazgos y te ayuda a explorar qué podrías trabajar.</p></div><span className="lc-analysis-status"><i /> Para revisar</span></div>
    <div className="lc-proposals" aria-label="Propuestas que puedes revisar por separado">
      {proposals.map(({ title, text, Icon, tone, action }) => <article className="lc-proposal" data-tone={tone} key={title}>
        <span className="lc-proposal-icon"><Icon size={17} aria-hidden="true" /></span><strong>{title}</strong><p>{text}</p><span className="lc-proposal-action">{action} <span aria-hidden="true">→</span></span>
      </article>)}
    </div>
    <div className="lc-professional-review"><span><Check size={16} aria-hidden="true" /></span><strong>Tu criterio profesional</strong><p>Tú revisas cada propuesta y decides qué conversar con tu paciente.</p></div>
  </div>;
}

function EvaluationIllustration() {
  return <div className="lc-evaluation-visual">
    <div className="lc-chart-card">
      <header><span><Activity size={16} /> Evolución de peso gestacional</span><small>Ejemplo ilustrativo</small></header>
      <svg className="lc-pregnancy-chart" viewBox="0 0 560 260" role="img" aria-label="Gráfica ilustrativa de evolución gestacional con intervalo orientativo para embarazo único y normopeso pregestacional">
        <rect x="74" y="30" width="424" height="176" rx="12" className="lc-chart-background" />
        <path d="M84 201 L188 174 L292 144 L396 114 L488 99 L488 39 L396 61 L292 104 L188 147 L84 185 Z" className="lc-chart-reference" />
        <path d="M84 152 H488 M84 99 H488 M84 45 H488" className="lc-chart-gridline" />
        <path d="M84 206 H498 M84 34 V206" className="lc-chart-axis" />
        <path d="M84 193 C122 188 153 165 188 161 S255 140 292 131 S361 107 396 94 S456 82 488 77" className="lc-chart-patient-line" />
        {[['13',84,193],['20',188,161],['28',292,131],['36',396,94],['40',488,77]].map(([week,x,y]) => <circle key={week} cx={x} cy={y} r="5" className="lc-chart-point" />)}
        {[['13',84],['20',188],['28',292],['36',396],['40',488]].map(([label,x]) => <text key={label} x={x} y="229" textAnchor="middle" className="lc-chart-label">{label}</text>)}
        {[['15',45],['10',99],['5',152],['0',206]].map(([label,y]) => <text key={label} x="68" y={Number(y) + 3} textAnchor="end" className="lc-chart-label">{label}</text>)}
        <text x="24" y="42" className="lc-chart-unit">kg</text><text x="290" y="252" textAnchor="middle" className="lc-chart-axis-label">Semanas de gestación</text>
      </svg>
      <div className="lc-chart-legend"><span><i className="lc-legend-band" />Intervalo orientativo</span><span><i className="lc-legend-line" />Evolución registrada</span></div>
      <p className="lc-chart-footnote">Referencia IOM 2009 para embarazo único · normopeso pregestacional. Datos ilustrativos.</p>
    </div>
    <div className="lc-evaluation-mini">
      <div className="lc-evaluation-mini-heading"><span><Scale size={16} /></span><div><strong>Evaluaciones según perfil</strong><small>Más que peso y porcentaje de grasa</small></div></div>
      <div className="lc-evaluation-metrics"><span><b><Scale size={14} aria-hidden="true" /></b> Composición corporal</span><span><b><Activity size={14} aria-hidden="true" /></b> Porcentaje de grasa</span></div>
    </div>
  </div>;
}

function SharedLinkDiagram() {
  return <div className="lc-share-diagram" aria-label="Diagrama de los contenidos que el paciente puede consultar en Super Link">
    <div className="lc-share-hub"><span><Link2 size={19} aria-hidden="true" /></span><div><strong>Un enlace para continuar el proceso</strong><small>Se abre desde el navegador, sin instalar una aplicación</small></div><i><Check size={14} aria-hidden="true" /></i></div>
    <svg className="lc-share-connectors" viewBox="0 0 900 92" preserveAspectRatio="none" aria-hidden="true" focusable="false"><path d="M450 0 V40 M150 40 H750 M150 40 V92 M450 40 V92 M750 40 V92" /></svg>
    <div className="lc-share-cards">
      <article className="lc-share-card lc-share-card--guide"><header><span><ClipboardCheck size={15} /></span><strong>Indicaciones</strong></header><p>Acuerdos para llevar a casa</p><div className="lc-share-check"><i><Check size={10} /></i><span>Organizar una cena práctica</span></div><div className="lc-share-check"><i><Check size={10} /></i><span>Observar horarios y barreras</span></div></article>
      <article className="lc-share-card lc-share-card--plan"><header><span><Utensils size={15} /></span><strong>Plan de alimentación</strong></header><p>Ejemplo de tiempos de comida</p><div className="lc-share-meals"><span>Desayuno</span><span>Comida</span><span>Cena</span></div><small>Porciones · preparación · alternativas</small></article>
      <article className="lc-share-card lc-share-card--results"><header><span><Activity size={15} /></span><strong>Resultados</strong></header><p>Información para revisar juntos</p><div className="lc-share-result-pills"><span>Mediciones</span><span>Acuerdos</span><span>Evolución</span></div><div className="lc-share-history"><i /><span>Consulta actual</span><i /><span>Seguimiento</span></div></article>
    </div>
    <p className="lc-no-app"><span><Check size={13} /></span> El paciente consulta lo que tú decides compartir</p>
  </div>;
}

function WorkshopIllustration() {
  const meals = [
    { title: 'Desayuno', foods: [['Avena', '½ taza'], ['Yogur natural', '1 porción'], ['Fruta', '1 pieza']] },
    { title: 'Comida', foods: [['Pollo', '1 porción'], ['Arroz', '½ taza'], ['Verduras', '2 tazas']] },
    { title: 'Cena', foods: [['Huevo', '2 piezas'], ['Tortillas', '2 piezas'], ['Frijoles', '½ taza']] },
  ];
  return <div className="lc-workshop-diagram" aria-label="Diagrama de organización de un plan de alimentación">
    <div className="lc-workshop-diagram-heading"><div><small>UN PLAN, DISTINTAS COMBINACIONES</small><strong>Organiza los alimentos por tiempo de comida</strong></div><span><Check size={13} /> Adaptable al paciente</span></div>
    <div className="lc-workshop-body">
      <div className="lc-meal-columns">{meals.map(({ title, foods }, index) => <section className="lc-meal-column" key={title} data-meal={index}>
        <h4><span>{index === 0 ? '☼' : index === 1 ? '◉' : '☾'}</span>{title}</h4>
        {foods.map(([food, portion]) => <div className="lc-meal-food" key={food}><i className={`lc-food-dot is-food-${food.toLowerCase().replaceAll(' ', '-')}`} /><span>{food}</span><small>{portion}</small></div>)}
      </section>)}</div>
      <div className="lc-workshop-tools"><span><Scale size={15} /> Equivalentes</span><span><Apple size={15} /> Despensa de alimentos</span><span><Utensils size={15} /> Ajuste de recetas</span></div>
    </div>
  </div>;
}

export function LandingCapabilities() {
  return <section id="caracteristicas" className="landing-section lc-section" aria-labelledby="lc-title">
    <div className="landing-shell">
      <header className="lc-section-heading"><p className="landing-eyebrow">Herramientas para tu consulta</p><h2 id="lc-title">Todo lo que puedes hacer con Nuthrick</h2></header>
      <div className="lc-layout">
        <article className="lc-feature lc-feature--interviews">
          <div className="lc-feature-heading"><div><p className="lc-kicker"><span>01</span> ENTREVISTAS ESPECIALIZADAS</p><h3>Una consulta diseñada para cada tipo de paciente.</h3><p>Usa plantillas con preguntas para distintos perfiles o crea una copia y adáptala a tu manera de consultar.</p></div><span className="lc-feature-icon"><ClipboardList size={22} /></span></div>
          <InterviewIllustration />
        </article>

        <article className="lc-feature lc-feature--clinical">
          <div className="lc-feature-heading"><div><p className="lc-kicker"><span>02</span> REVISIÓN CLÍNICA</p><h3>Una segunda mirada a lo que descubriste en consulta.</h3><p>Apóyate en la inteligencia artificial para identificar aspectos que pudieron pasar desapercibidos y proponer un diagnóstico PES, objetivos, estrategias e indicaciones.</p></div><span className="lc-feature-icon"><Sparkles size={22} /></span></div>
          <ClinicalDiagram />
        </article>

        <article className="lc-feature lc-feature--evaluation">
          <div className="lc-feature-heading"><div><p className="lc-kicker"><span>03</span> EVALUACIÓN Y EVOLUCIÓN</p><h3>No todos tus pacientes progresan de la misma manera.</h3><p>Revisa mediciones, cálculos y gráficas que corresponden a cada perfil. Observa más que el peso y el porcentaje de grasa.</p></div><span className="lc-feature-icon"><Activity size={22} /></span></div>
          <EvaluationIllustration />
        </article>

        <article className="lc-feature lc-feature--superlink">
          <div className="lc-feature-heading"><div><p className="lc-kicker"><span>04</span> SUPER LINK</p><h3>Todo lo que trabajaron en consulta, en un solo enlace.</h3><p>Comparte indicaciones, estrategias, plan y resultados para que tu paciente los consulte desde un mismo enlace, sin instalar una aplicación.</p></div><span className="lc-feature-icon"><Link2 size={22} /></span></div>
          <SharedLinkDiagram />
        </article>

        <article className="lc-feature lc-feature--workshop">
          <div className="lc-feature-heading"><div><p className="lc-kicker"><span>05</span> TALLER DE DIETAS</p><h3>Construye tus planes de alimentación a tu manera.</h3><p>Distribuye equivalentes, organiza los tiempos de comida y ajusta ingredientes y recetas hasta adaptarlos a las necesidades de tu paciente.</p></div><span className="lc-feature-icon"><Utensils size={22} /></span></div>
          <WorkshopIllustration />
        </article>

        <section className="lc-practice" aria-labelledby="lc-practice-title">
          <div className="lc-practice-copy"><p className="lc-kicker"><span>06</span> ORGANIZACIÓN DEL CONSULTORIO</p><h3 id="lc-practice-title">Que ningún detalle de tu consulta se pierda.</h3><p>Retoma lo que trabajaste con cada paciente y mantén organizada la información de tu consultorio:</p></div>
          <ul className="lc-tools">{tools.map(({ label, Icon }) => <li key={label}><span><Icon size={20} aria-hidden="true" /></span><strong>{label}</strong></li>)}</ul>
        </section>
      </div>
    </div>
  </section>;
}
