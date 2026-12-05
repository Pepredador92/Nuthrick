import { buildInterviewPreview, type Block } from './interview-preview-builder';

function block(title: string, key: string, labels: string[]): Block {
  return { title, questions: labels.map((label, index) => ({ key: `${key}_${index}`, label })) };
}

const initial = [
  block('Motivo y prioridades', 'reason', [
    '¿Qué te trae a consulta en este momento?',
    '¿Qué te gustaría mejorar con estas consultas?',
    '¿Qué esperas de mí para que este proceso te resulte útil?',
  ]),
  block('Salud y antecedentes', 'health', [
    '¿Qué diagnósticos o antecedentes de salud debemos conocer?',
    '¿Qué medicamentos o suplementos tomas?',
    '¿Hay síntomas, alergias o restricciones que afecten tu alimentación?',
    '¿Ha cambiado tu peso o tu apetito sin proponértelo?',
  ]),
  block('Alimentación y rutina', 'routine', [
    '¿Cómo suele ser tu alimentación en una semana habitual y qué cambia entre semana y fin de semana?',
    '¿Qué alimentos disfrutas y cuáles evitas?',
    '¿Cómo son tus horarios y qué tan fácil te resulta comer en tu rutina?',
    '¿Cómo son tu descanso y tu actividad física?',
  ]),
  block('Barreras y acuerdos', 'plan', [
    '¿Qué cambios has intentado antes y qué te ayudó?',
    '¿Qué se te dificulta y con qué apoyo cuentas?',
    '¿Qué cambio te gustaría intentar primero?',
    '¿Qué acordamos revisar en la siguiente consulta?',
  ]),
];

const followUp = [
  block('Bienestar y cambios', 'progress', [
    '¿Cómo te has sentido desde la última consulta?',
    '¿Qué cambios positivos has notado?',
    '¿Cambió algo en tu salud, medicamentos o estudios?',
    '¿Hay algún síntoma nuevo o algo que quieras revisar primero?',
  ]),
  block('Alimentación y acuerdos', 'goals', [
    '¿Qué pudiste poner en práctica de lo que acordamos?',
    '¿Qué acuerdo quedó pendiente?',
    '¿Cómo cambió tu alimentación o tu apetito?',
    '¿Cambió algo en tu sueño, actividad o rutina?',
  ]),
  block('Barreras y apoyo', 'support', [
    '¿Qué se te dificultó más?',
    '¿Qué te ayudó a mantener los cambios?',
    '¿Con qué apoyo cuentas para seguir?',
  ]),
  block('Ajustes y cierre', 'next', [
    '¿Qué te gustaría mantener?',
    '¿Qué ajuste te parece más fácil de intentar?',
    '¿Qué acordamos revisar la próxima vez?',
  ]),
];

export function shortExploratoryPreview(type: string, sourceId: string) {
  const result = buildInterviewPreview('short-exploratory', 'Versión breve', type, type === 'follow_up' ? followUp : initial);
  return { ...result, template: { ...result.template, source_template_id: sourceId } };
}
