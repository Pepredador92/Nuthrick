import { buildInterviewPreview, type Block } from './interview-preview-builder';

const safety: Block['questions'][number] = {
  key: 'safety',
  label: '¿Presentas actualmente alguna de estas señales de alarma?',
  kind: 'multi_select',
  required: true,
  options: ['Dolor abdominal intenso o persistente', 'Vómitos persistentes', 'Incapacidad para retener líquidos', 'Distensión abdominal intensa con ausencia de evacuaciones o gases', 'Desmayo o confusión', 'Signos importantes de deshidratación', 'Ninguna de estas señales'],
  help: 'Registra lo que refiere la persona y sigue el protocolo de atención de tu servicio si corresponde.',
};

const digestion: Block['questions'] = [
  { key: 'digestion', label: '¿Qué molestias digestivas has notado?', kind: 'multi_select', options: ['Náuseas', 'Vómitos', 'Estreñimiento', 'Diarrea', 'Distensión', 'Ninguna', 'Otra'] },
  { key: 'nausea', label: '¿Con qué frecuencia aparecen las náuseas y cuándo las notas respecto a las comidas o la dosis?', when: 'digestion', contains: 'Náuseas' },
  { key: 'vomiting', label: '¿Con qué frecuencia has vomitado? ¿Has podido retener alimentos y líquidos?', when: 'digestion', contains: 'Vómitos' },
  { key: 'constipation', label: '¿Qué cambió en la frecuencia o la consistencia de tus evacuaciones?', when: 'digestion', contains: 'Estreñimiento' },
];

const appetite: Block['questions'] = [
  { key: 'appetite', label: '¿Cómo están tu apetito y tu saciedad?', kind: 'multi_select', options: ['Poco o ningún apetito', 'Me lleno muy rápido', 'Me cuesta comer alimentos con proteína', 'Sin dificultades', 'Otro cambio'] },
  { key: 'low_appetite', label: 'En esos días, ¿cuántas comidas haces y cuánto logras comer?', when: 'appetite', contains: 'Poco o ningún apetito' },
  { key: 'early_fullness', label: '¿Cuánto puedes comer antes de sentirte lleno?', when: 'appetite', contains: 'Me lleno muy rápido' },
  { key: 'protein_tolerance', label: '¿Qué alimentos con proteína todavía toleras?', when: 'appetite', contains: 'Me cuesta comer alimentos con proteína' },
  { key: 'meals', label: '¿Cómo son tus comidas en un día habitual y qué alimentos te cuestan más?' },
  { key: 'hydration', label: '¿Cómo te va con los líquidos durante el día? ¿Hay algo que te dificulte beber?' },
];

const initial: Block[] = [
  { title: 'Señales de alarma', questions: [safety] },
  { title: 'Motivo de consulta y expectativas', questions: [
    { key: 'motivation', label: '¿Qué te trae a consulta nutricional en este momento?' },
    { key: 'expectations', label: '¿Qué esperas del tratamiento y qué te gustaría mejorar además del peso?' },
  ] },
  { title: 'Tratamiento farmacológico', questions: [
    { key: 'treatment_status', label: '¿En qué etapa del tratamiento estás?', kind: 'select', options: ['Aún no inicio', 'Ya inicié', 'Lo pausé o suspendí'] },
    { key: 'prescription', label: '¿Qué medicamento te indicaron, quién lo indicó y con qué frecuencia lo usas?' },
    { key: 'dose_history', label: '¿Cuándo empezaste y cuándo fue el último cambio de dosis, si lo hubo?' },
  ] },
  { title: 'Antecedentes clínicos e historia del peso', questions: [
    { key: 'history', label: '¿Qué diagnósticos o antecedentes debemos tener en cuenta?' },
    { key: 'weight_history', label: '¿Qué cambios de peso has notado antes o desde que empezaste el tratamiento?' },
    { key: 'prior_treatment', label: '¿Qué tratamientos o cambios de alimentación probaste antes y cómo te fue?' },
  ] },
  { title: 'Apetito, alimentación e hidratación', questions: appetite },
  { title: 'Tolerancia gastrointestinal', questions: [
    ...digestion,
    { key: 'digestive_impact', label: '¿Alguna molestia te ha dificultado comer, beber o hacer tus actividades?' },
  ] },
  { title: 'Fuerza y actividad física', questions: [
    { key: 'movement', label: '¿Qué actividad física haces en una semana habitual? ¿Realizas ejercicios de fuerza?' },
    { key: 'strength', label: '¿Has notado cambios en tu fuerza o dificultad para hacer actividades que antes podías hacer?' },
  ] },
  { title: 'Relación con la comida y barreras', questions: [
    { key: 'relationship', label: '¿Cómo te has sentido con tu alimentación y con los cambios de apetito o peso?' },
    { key: 'barriers', label: '¿Qué te dificulta comer como quisieras? ¿Qué apoyo tienes para hacer cambios?' },
  ] },
  { title: 'Medicamentos, suplementos, estudios y prioridades', questions: [
    { key: 'other_products', label: '¿Qué otros medicamentos o suplementos tomas? ¿Cambió algo recientemente?' },
    { key: 'studies', label: '¿Tienes estudios recientes o algún resultado que tu equipo de salud te pidió revisar?' },
    { key: 'priority', label: '¿Qué es lo más importante que te gustaría resolver hoy?' },
  ] },
];

const followUp: Block[] = [
  { title: 'Seguridad clínica', questions: [safety] },
  { title: 'Evolución del tratamiento farmacológico', questions: [
    { key: 'dose_changed', label: '¿Cambió el medicamento, la dosis o la frecuencia desde la última cita?', kind: 'boolean' },
    { key: 'dose_details', label: '¿Qué cambió, cuándo y qué notaste desde entonces?', when: 'dose_changed' },
  ] },
  { title: 'Progreso y objetivos anteriores', questions: [
    { key: 'progress', label: '¿Cómo te has sentido desde la última cita? ¿Qué cambios te han resultado útiles?' },
    { key: 'goals', label: '¿Qué pudiste poner en práctica de lo que acordamos y qué quedó pendiente?' },
  ] },
  { title: 'Apetito, alimentación e hidratación', questions: appetite },
  { title: 'Tolerancia gastrointestinal', questions: digestion.map(question => question.key === 'digestion' ? {
    ...question, label: '¿Qué molestias digestivas siguen presentes o aparecieron desde la última cita?',
  } : question) },
  { title: 'Fuerza y actividad física', questions: [
    { key: 'strength', label: '¿Te sientes con la misma fuerza para tus actividades? ¿Qué cambios has notado?' },
    { key: 'movement', label: '¿Cambió tu actividad física o cómo toleras el ejercicio?' },
  ] },
  { title: 'Relación con la comida y barreras', questions: [
    { key: 'relationship', label: '¿Cómo te has sentido con tu alimentación y con los cambios en tu cuerpo desde la última cita?' },
    { key: 'barriers', label: '¿Qué te dificultó seguir los acuerdos y qué te ayudó a mantenerlos?' },
  ] },
  { title: 'Salud, prioridades y cierre', questions: [
    { key: 'health', label: '¿Hubo cambios en tu salud, otros tratamientos o estudios desde la última consulta?' },
    { key: 'priority', label: '¿Qué te gustaría mantener o ajustar antes de la próxima cita?' },
  ] },
];

export const glp1InterviewPreview = (type: string) =>
  buildInterviewPreview('glp1', 'Tratamiento con GLP-1', type, type === 'follow_up' ? followUp : initial);
