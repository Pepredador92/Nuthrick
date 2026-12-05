import { buildInterviewPreview, type Block } from './interview-preview-builder';

const safety: Block['questions'][number] = {
  key: 'alarm', label: '¿Presentas alguna señal de alarma en este momento?',
  kind: 'boolean', required: true, help: 'Registra lo que refiere la paciente y sigue el protocolo de tu servicio si corresponde.',
};
const gestation: Block['questions'] = [
  { key: 'weeks', label: 'Semanas completas de gestación', kind: 'number' },
  { key: 'days', label: 'Días adicionales de gestación', kind: 'number' },
];

const initial: Block[] = [
  { title: 'Señales de alarma', questions: [safety] },
  { title: 'Embarazo, antecedentes y derivación', questions: [
    ...gestation,
    { key: 'pregnancy_type', label: '¿Es un embarazo único o múltiple?', kind: 'short_text' },
    { key: 'history', label: '¿Qué antecedentes de salud o de embarazos anteriores debemos tomar en cuenta?' },
    { key: 'prenatal_care', label: '¿Ya estás en control prenatal?', kind: 'boolean' },
    { key: 'referral', label: '¿Quién te recomendó venir a consulta?', kind: 'short_text' },
    { key: 'activity', label: '¿Cómo es tu actividad física habitual?' },
  ] },
  { title: 'Peso antes del embarazo', questions: [
    { key: 'weight_source', label: '¿De dónde viene el peso de referencia?', kind: 'short_text' },
    { key: 'weight_changed', label: '¿Has notado un cambio importante de peso desde antes del embarazo?', kind: 'boolean' },
    { key: 'weight_context', label: '¿Qué crees que pudo influir en ese cambio?', when: 'weight_changed', help: 'Registra el valor del peso de referencia en Mediciones.' },
  ] },
  { title: 'Alimentación y tolerancia', questions: [
    { key: 'food_symptoms', label: '¿Qué molestias han afectado lo que puedes comer o beber?' },
    { key: 'food_barriers', label: '¿Qué debemos tomar en cuenta de tu alimentación? ¿Hay algo que te dificulte comer como quisieras?', help: 'Explora horarios, acceso a alimentos, preferencias o dificultades para preparar comidas.' },
  ] },
  { title: 'Medicamentos y suplementos', questions: [
    { key: 'medication', label: '¿Tomas algún medicamento actualmente?' },
    { key: 'supplements', label: '¿Tomas suplementos actualmente?', kind: 'boolean' },
    { key: 'supplement_details', label: '¿Cuáles tomas y cómo te ha ido con ellos?', when: 'supplements', help: 'Registra nombre, dosis, frecuencia y dificultades para tomarlos, según corresponda.' },
  ] },
  { title: 'Estudios y prioridad de hoy', questions: [
    { key: 'available_tests', label: '¿Qué estudios prenatales tienes disponibles? ¿Te compartieron algún hallazgo?', help: 'Captura los resultados numéricos en Laboratorios.' },
    { key: 'priority', label: '¿Qué te preocupa más de tu alimentación o qué te gustaría resolver hoy?' },
  ] },
];

const followUp: Block[] = [
  { title: 'Seguridad y etapa gestacional', questions: [safety, ...gestation] },
  { title: 'Cambios y progreso', questions: [
    { key: 'food_progress', label: '¿Cómo te ha ido con tu alimentación? ¿Qué cambios pudiste hacer?' },
    { key: 'goal_progress', label: '¿Qué pudiste poner en práctica de lo que acordamos?', help: 'Ten a la vista los objetivos de la consulta anterior.' },
  ] },
  { title: 'Salud y evolución del embarazo', questions: [
    { key: 'symptoms_progress', label: '¿Cómo han cambiado tus molestias? ¿Has notado alguna nueva?' },
    { key: 'care_changed', label: '¿Cambió algo en tu salud, tus estudios o tu control prenatal?', kind: 'boolean' },
    { key: 'care_details', label: '¿Qué cambió y qué te indicó tu equipo prenatal?', when: 'care_changed' },
  ] },
  { title: 'Medicamentos y suplementación', questions: [
    { key: 'treatment_changed', label: '¿Cambió algún medicamento o suplemento, o has tenido dificultades para tomarlo?', kind: 'boolean' },
    { key: 'treatment_details', label: '¿Qué cambió o qué dificultad encontraste?', when: 'treatment_changed' },
  ] },
  { title: 'Mediciones e indicadores', questions: [
    { key: 'indicators', label: '¿Qué indicadores se revisaron hoy y qué cambió desde la última consulta?', help: 'Resume lo relevante. Consulta los valores en Mediciones y Laboratorios.' },
  ] },
  { title: 'Barreras y ajustes', questions: [
    { key: 'barriers', label: '¿Qué se te dificultó y qué te ayudó a seguir lo que acordamos?' },
  ] },
  { title: 'Objetivos y cierre', questions: [
    { key: 'next_priority', label: '¿Qué te gustaría resolver o mejorar antes de la próxima cita?' },
    { key: 'next_review', label: '¿Qué acordaron revisar en la siguiente consulta?', help: 'Registra los objetivos y las indicaciones en sus secciones correspondientes.' },
  ] },
];

export const prenatalPreview = (type: string) => buildInterviewPreview('prenatal', 'Prenatal', type, type === 'follow_up' ? followUp : initial);
