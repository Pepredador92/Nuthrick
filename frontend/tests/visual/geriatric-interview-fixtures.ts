import { buildInterviewPreview, type Block } from './interview-preview-builder';

const security: Block = {
  title: 'Seguridad clínica',
  questions: [{
    key: 'safety', label: '¿Presenta actualmente alguna de estas señales de alarma?',
    kind: 'multi_select', required: true,
    options: ['Dificultad respiratoria intensa', 'Dolor abdominal intenso', 'Vómitos persistentes', 'Incapacidad para tragar alimentos o líquidos', 'Incapacidad para retener líquidos', 'Confusión de aparición reciente', 'Desmayo o pérdida del conocimiento', 'Ninguna de estas señales'],
    help: 'Registra lo referido y sigue el protocolo de atención de tu servicio cuando corresponda.',
  }],
};

const eating: Block['questions'] = [
  { key: 'eating_changes', label: '¿Qué ha cambiado en su apetito o en lo que puede comer y beber?', kind: 'multi_select', options: ['Menos apetito', 'Dificultad para masticar', 'Dificultad para tragar', 'Le cuesta beber líquidos', 'Sin cambios', 'Otro'] },
  { key: 'appetite_detail', label: '¿Desde cuándo tiene menos apetito y cuánto ha cambiado lo que logra comer?', when: 'eating_changes', contains: 'Menos apetito' },
  { key: 'chewing_detail', label: '¿Qué alimentos le cuesta masticar? ¿Nota alguna molestia con los dientes o la prótesis?', when: 'eating_changes', contains: 'Dificultad para masticar' },
  { key: 'swallowing_detail', label: '¿Con qué alimentos o líquidos le cuesta tragar? ¿Ha notado tos o atragantamiento?', when: 'eating_changes', contains: 'Dificultad para tragar' },
  { key: 'hydration', label: '¿Qué le resulta fácil o difícil al tomar líquidos durante el día?' },
];

const initial: Block[] = [
  security,
  { title: 'Tamizaje nutricional', questions: [
    { key: 'screening', label: '¿Hay un resultado reciente de tamizaje nutricional?', help: 'Si ya se aplicó un instrumento, registra su nombre, resultado y fecha.' },
    { key: 'weight_loss', label: '¿Ha perdido peso sin proponérselo?', kind: 'boolean' },
    { key: 'weight_loss_details', label: '¿Cuánto peso perdió, desde cuándo y qué cambios ocurrieron en ese periodo?', when: 'weight_loss' },
  ] },
  { title: 'Motivo de consulta y prioridades personales', questions: [
    { key: 'reason', label: '¿Qué le gustaría revisar en la consulta de hoy?' },
    { key: 'priority', label: '¿Qué cambio en su alimentación, fuerza o autonomía sería más útil en su día a día?' },
  ] },
  { title: 'Antecedentes clínicos y medicamentos', questions: [
    { key: 'history', label: '¿Qué enfermedades o antecedentes de salud debemos conocer?' },
    { key: 'care_changes', label: '¿Tuvo alguna enfermedad, hospitalización o cambio de tratamiento reciente?' },
    { key: 'medication', label: '¿Qué medicamentos o suplementos toma? ¿Ha notado alguna molestia al tomarlos?' },
  ] },
  { title: 'Alimentación, apetito y tolerancia', questions: [
    ...eating,
    { key: 'restrictions', label: '¿Le han indicado algún cambio o restricción en su alimentación? ¿Cómo le ha ido con eso?' },
  ] },
  { title: 'Fuerza, movilidad y autonomía', questions: [
    { key: 'strength', label: '¿Le cuesta más levantarse de una silla, caminar o cargar objetos que antes podía manejar?' },
    { key: 'falls', label: '¿Ha tenido alguna caída recientemente?', kind: 'boolean' },
    { key: 'fall_detail', label: '¿Cuántas veces se cayó, qué estaba haciendo y qué le cuesta hacer desde entonces?', when: 'falls' },
    { key: 'daily_activity', label: '¿Qué actividades hace por su cuenta y en cuáles necesita apoyo?' },
  ] },
  { title: 'Memoria y estado emocional', questions: [
    { key: 'wellbeing', label: '¿Ha notado cambios en su ánimo o memoria que afecten sus comidas, lo que bebe o la toma de medicamentos?' },
  ] },
  { title: 'Entorno, alimentación y apoyo social', questions: [
    { key: 'living', label: '¿Con quién vive o con quién suele comer?' },
    { key: 'food_access', label: '¿Quién se encarga de comprar y preparar sus alimentos?' },
    { key: 'support', label: '¿Qué dificultades tiene para conseguir comida o pedir apoyo cuando lo necesita?' },
  ] },
  { title: 'Estudios y cierre de la entrevista', questions: [
    { key: 'studies', label: '¿Tiene estudios recientes o indicaciones de su equipo de salud que convenga revisar?' },
    { key: 'next_step', label: '¿Qué le gustaría resolver primero y con qué apoyo cuenta para hacerlo?' },
  ] },
];

const followUp: Block[] = [
  security,
  { title: 'Percepción y bienestar', questions: [
    { key: 'wellbeing', label: '¿Cómo se ha sentido desde la última consulta? ¿Qué cambios ha notado en su día a día?' },
  ] },
  { title: 'Progreso de los objetivos anteriores', questions: [
    { key: 'goals', label: '¿Qué pudo poner en práctica de lo que acordamos?' },
    { key: 'goal_outcome', label: '¿Qué le ayudó y qué quedó pendiente o necesita ajustarse?' },
  ] },
  { title: 'Apetito, alimentación e hidratación', questions: [
    ...eating,
    { key: 'tolerance', label: '¿Qué alimentos o preparaciones le han resultado más fáciles de comer desde la última cita?' },
  ] },
  { title: 'Fuerza, movilidad y autonomía', questions: [
    { key: 'function', label: '¿Cambió su fuerza, su movilidad o el apoyo que necesita para sus actividades?' },
    { key: 'falls', label: '¿Tuvo alguna caída desde la última consulta? ¿Cómo afectó sus actividades?' },
  ] },
  { title: 'Salud, medicamentos y estado emocional', questions: [
    { key: 'health', label: '¿Cambió algo en su salud, medicamentos o indicaciones desde la última cita?' },
    { key: 'mood', label: '¿Notó cambios en su ánimo o memoria que le dificulten comer, beber o seguir los acuerdos?' },
  ] },
  { title: 'Entorno, apoyo y barreras', questions: [
    { key: 'support', label: '¿Cambió el apoyo que recibe para comprar, cocinar o acompañarle durante las comidas?' },
  ] },
  { title: 'Prioridades y cierre', questions: [
    { key: 'priority', label: '¿Qué le gustaría mantener o ajustar antes de la próxima cita?' },
  ] },
];

export const geriatricInterviewPreview = (type: string) =>
  buildInterviewPreview('geriatric', 'Geriátrica', type, type === 'follow_up' ? followUp : initial);
