import { buildInterviewPreview, type Block } from './interview-preview-builder';

type Question = Block['questions'][number];

const safety: Question = {
  key: 'safety', label: '¿Presentas actualmente alguna de estas señales de alarma?',
  kind: 'multi_select', required: true,
  options: ['Dolor u opresión en el pecho', 'Dificultad respiratoria intensa', 'Confusión o pérdida del conocimiento', 'Vómitos persistentes', 'Incapacidad para retener líquidos', 'Dolor abdominal intenso', 'Hipoglucemia grave o que no se resuelve', 'Ninguna de estas señales'],
  help: 'Registra lo referido y sigue el protocolo de tu servicio cuando corresponda.',
};

const conditions = [
  'Diabetes mellitus', 'Hipertensión arterial', 'Enfermedad renal crónica', 'Dislipidemia',
  'Enfermedad hepática', 'Enfermedad cardiovascular o insuficiencia cardiaca',
  'Enfermedad oncológica', 'Tratamiento con GLP-1 o GIP/GLP-1', 'Otra',
];

const conditionDetails = (index: number, questions: string[], prefix = 'detail'): Question[] =>
  questions.map((label, position) => ({
    key: `${prefix}_${index}_${position}`, label, when: 'conditions', contains: conditions[index],
  }));

const initial: Block[] = [
  { title: 'Señales de alarma', questions: [safety] },
  { title: 'Motivo de consulta y expectativas', questions: [
    { key: 'reason', label: '¿Qué te trajo a consulta nutricional en este momento?' },
    { key: 'expectations', label: '¿Qué te gustaría mejorar en tu salud o en tu día a día?' },
  ] },
  { title: 'Enfermedades y antecedentes clínicos', questions: [
    { key: 'conditions', label: '¿Qué diagnósticos te han confirmado o qué tratamientos hay que tomar en cuenta?', kind: 'multi_select', options: conditions },
    { key: 'clinical_history', label: '¿Desde cuándo tienes esos diagnósticos y quién lleva tu seguimiento?' },
    { key: 'hospitalization', label: '¿Has tenido alguna hospitalización o complicación reciente?', kind: 'boolean' },
    { key: 'hospitalization_context', label: '¿Por qué ingresaste y qué cambió al salir?', when: 'hospitalization' },
    ...conditionDetails(0, [
      '¿Cómo monitoreas tu glucosa?',
      '¿Has notado episodios de glucosa baja o elevada? ¿Cuándo ocurrieron?',
      '¿Qué se te dificulta al organizar tus comidas y el control de la glucosa?',
      '¿Te han informado de alguna complicación relacionada con la diabetes?',
    ]),
    ...conditionDetails(1, [
      '¿Dónde y con qué frecuencia revisas tu presión arterial?',
      '¿Qué alimentos salados o productos procesados consumes con frecuencia?',
      '¿Has notado hinchazón o retención de líquidos? ¿Desde cuándo?',
    ]),
    ...conditionDetails(2, [
      '¿Qué etapa de la enfermedad renal te ha explicado tu equipo de salud?',
      '¿Qué tratamiento renal recibes actualmente?',
      '¿Te han indicado cambios en tu alimentación o en la cantidad de líquidos?',
      '¿Has notado cambios en tu apetito, peso, cantidad de orina o hinchazón?',
      'Si recibes diálisis, ¿cómo son tus horarios y qué cambia en tu alimentación esos días?',
    ]),
  ] },
  { title: 'Medicamentos y tratamiento', questions: [
    { key: 'treatment', label: '¿Qué medicamentos y suplementos tomas actualmente?' },
    { key: 'treatment_barriers', label: '¿Has tenido molestias o dificultades para seguir el tratamiento que te indicaron?' },
  ] },
  { title: 'Historia del peso y riesgo de desnutrición', questions: [
    { key: 'weight_loss', label: '¿Has bajado de peso sin proponértelo?', kind: 'boolean' },
    { key: 'weight_loss_context', label: '¿Cuánto peso perdiste, en cuánto tiempo y qué cambió en tu apetito o alimentación?', when: 'weight_loss' },
    { key: 'intake_change', label: '¿Has comido menos de lo habitual o has tenido dificultad para terminar tus comidas?' },
  ] },
  { title: 'Alimentación y tolerancia', questions: [
    { key: 'appetite', label: '¿Cómo está tu apetito y qué molestias afectan lo que puedes comer o beber?' },
    { key: 'swallowing', label: '¿Te cuesta masticar o tragar algún alimento?', kind: 'boolean' },
    { key: 'swallowing_context', label: '¿Desde cuándo y con qué alimentos o consistencias te sucede?', when: 'swallowing' },
    { key: 'restrictions', label: '¿Qué cambios o restricciones de alimentación te indicaron y cómo te ha ido con ellos?' },
  ] },
  { title: 'Actividad física y capacidad funcional', questions: [
    { key: 'activity', label: '¿Cómo te mueves en un día habitual?' },
    { key: 'function', label: '¿Has perdido fuerza o te cuesta hacer actividades que antes podías hacer?' },
  ] },
  { title: 'Entorno y aspectos psicosociales', questions: [
    { key: 'access', label: '¿Hay algo en tu presupuesto, horarios o acceso a alimentos que te dificulte comer como quisieras?' },
    { key: 'support', label: '¿Con quién cuentas para comprar, cocinar o seguir tus indicaciones?' },
  ] },
  { title: 'Estudios y prioridades de hoy', questions: [
    { key: 'studies', label: '¿Tienes estudios recientes o algún hallazgo que te pidieron revisar?' },
    { key: 'priority', label: '¿Qué te preocupa más o qué te gustaría trabajar primero?' },
  ] },
];

const followUp: Block[] = [
  { title: 'Seguridad clínica', questions: [safety] },
  { title: 'Percepción y progreso', questions: [
    { key: 'progress', label: '¿Cómo te has sentido y qué cambios notaste desde la última cita?' },
  ] },
  { title: 'Evolución de la enfermedad y tratamiento', questions: [
    { key: 'health_changes', label: '¿Cambió algo en tu salud, tratamiento o indicaciones desde la última consulta?' },
    { key: 'hospitalization', label: '¿Tuviste alguna complicación, visita a urgencias o ingreso al hospital?' },
    { key: 'conditions', label: '¿Qué condiciones vamos a revisar hoy?', kind: 'multi_select', options: conditions, help: 'Ten a la vista los diagnósticos y los acuerdos de la consulta anterior.' },
    ...conditionDetails(0, ['¿Cómo han estado tus registros de glucosa? ¿Tuviste episodios de glucosa baja o dificultad con los horarios de comida?']),
    ...conditionDetails(1, ['¿Cómo han estado tus registros de presión y qué se te dificultó al hacer los cambios acordados?']),
    ...conditionDetails(2, ['¿Cambió tu tratamiento renal o alguna indicación? ¿Notaste cambios de apetito, peso o hinchazón?']),
    ...conditionDetails(3, ['¿Qué cambios en tu alimentación pudiste mantener? ¿Tienes resultados nuevos para revisar?']),
    ...conditionDetails(4, ['¿Notaste cambios en el apetito, la fuerza o el volumen abdominal? ¿Cambió tu consumo de alcohol?']),
    ...conditionDetails(5, ['¿Notaste más cansancio, hinchazón o cambios bruscos de peso? ¿Cambió alguna indicación?']),
    ...conditionDetails(6, ['¿Cómo afectó el tratamiento tu alimentación? ¿Notaste pérdida involuntaria de peso o de fuerza?']),
    ...conditionDetails(7, ['¿Cambió la dosis, tu apetito o cómo toleras los alimentos?']),
  ] },
  { title: 'Progreso de los objetivos anteriores', questions: [
    { key: 'goals', label: '¿Qué pudiste poner en práctica de lo que acordamos?' },
    { key: 'goal_outcome', label: '¿Qué te funcionó y qué acuerdo sigue pendiente o necesita un ajuste?' },
  ] },
  { title: 'Alimentación, apetito y tolerancia', questions: [
    { key: 'appetite', label: '¿Cambió tu apetito o la cantidad que puedes comer?' },
    { key: 'symptoms', label: '¿Qué molestias siguen presentes o aparecieron desde la última cita?' },
    { key: 'hydration', label: '¿Cómo te ha ido para beber líquidos y seguir las indicaciones que te dieron?' },
  ] },
  { title: 'Capacidad funcional y actividad física', questions: [
    { key: 'function', label: '¿Cambió tu fuerza, tu movilidad o lo que puedes hacer en un día habitual?' },
  ] },
  { title: 'Barreras y facilitadores', questions: [
    { key: 'barriers', label: '¿Qué se te dificultó y qué te ayudó a mantener los cambios?' },
  ] },
  { title: 'Prioridades y cierre', questions: [
    { key: 'priority', label: '¿Qué te gustaría mantener o ajustar antes de la próxima cita?' },
  ] },
];

export const chronicInterviewPreview = (type: string) =>
  buildInterviewPreview('chronic', 'Enfermedades crónicas', type, type === 'follow_up' ? followUp : initial);
