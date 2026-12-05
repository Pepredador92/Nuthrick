import { buildInterviewPreview, type Block } from './interview-preview-builder';

type Question = Block['questions'][number];

const stages = ['Lactante menor · 0–5 meses', 'Lactante mayor · 6–23 meses', 'Preescolar · 2–5 años', 'Escolar · 6–11 años', 'Adolescente · 12–17 años'];

const stage: Question = {
  key: 'stage', label: '¿En qué etapa se encuentra el paciente?', kind: 'select', options: stages, required: true,
  help: 'Selecciona la etapa para mostrar las preguntas correspondientes.',
};

const byStage = (index: number, labels: string[]): Question[] =>
  labels.map((label, position) => ({ key: `stage_${index}_${position}`, label, when: 'stage', contains: stages[index] }));

const safety: Block = {
  title: 'Seguridad clínica',
  questions: [{
    key: 'safety', label: '¿Presenta actualmente alguna de estas señales de alarma?', kind: 'multi_select', required: true,
    options: ['Dificultad respiratoria intensa', 'Vómitos persistentes o de color verde', 'Incapacidad para consumir o retener líquidos', 'Signos importantes de deshidratación', 'Somnolencia anormal o dificultad para despertar', 'Dolor abdominal intenso', 'Sangrado digestivo', 'Dificultad grave para tragar', 'Ninguna de estas señales'],
    help: 'Registra lo referido y sigue el protocolo de atención de tu servicio cuando corresponda.',
  }],
};

const initial: Block[] = [
  safety,
  { title: 'Motivo de consulta y expectativas', questions: [
    stage,
    { key: 'reason', label: '¿Qué les trae a consulta y qué les preocupa de la alimentación o del crecimiento?' },
    { key: 'expectations', label: '¿Qué les gustaría mejorar? Si el paciente puede participar, ¿qué le gustaría trabajar a él o ella?' },
  ] },
  { title: 'Antecedentes clínicos, familiares y perinatales', questions: [
    { key: 'history', label: '¿Qué diagnósticos, hospitalizaciones o antecedentes familiares debemos considerar?' },
    { key: 'perinatal', label: 'Cuando corresponda, ¿qué antecedentes del embarazo, nacimiento o primeros meses conviene conocer?' },
    { key: 'allergy', label: '¿Hay alguna alergia alimentaria referida o confirmada?', kind: 'boolean' },
    { key: 'allergy_detail', label: '¿Con qué alimento ocurrió, qué reacción hubo y qué les indicó su equipo de salud?', when: 'allergy' },
  ] },
  { title: 'Historia del crecimiento', questions: [
    { key: 'growth_history', label: '¿Qué les han comentado en sus controles acerca del crecimiento?' },
    { key: 'growth_changes', label: '¿Han notado cambios en el crecimiento o tienen mediciones anteriores para revisar?', help: 'Usa Mediciones para registrar peso, talla y otros valores.' },
  ] },
  { title: 'Alimentación y tolerancia', questions: [
    { key: 'symptoms', label: '¿Alguna molestia afecta el apetito o la alimentación?', kind: 'multi_select', options: ['Poco apetito', 'Estreñimiento', 'Diarrea recurrente', 'Dificultad para tragar', 'Ninguna', 'Otra'] },
    { key: 'stools', label: '¿Con qué frecuencia evacúa y qué cambios han notado en sus evacuaciones o molestias?', when: 'symptoms', contains: 'Estreñimiento' },
    { key: 'diarrhea', label: '¿Desde cuándo sucede y qué cambios han notado cuando se presenta?', when: 'symptoms', contains: 'Diarrea recurrente' },
    { key: 'swallowing', label: '¿Con qué texturas o líquidos ocurre? ¿Han notado tos o atragantamiento?', when: 'symptoms', contains: 'Dificultad para tragar' },
    ...byStage(0, [
      '¿Cómo se alimenta actualmente: lactancia, fórmula o ambas?',
      '¿Cómo suelen ser sus tomas? ¿Notan dificultad con el agarre, la succión o cansancio?',
      'Si usa fórmula, ¿cómo la preparan y conservan?',
      '¿Cómo han sido sus evacuaciones y pañales mojados? ¿Qué apoyo tienen para las tomas?',
    ]),
    ...byStage(1, ['¿Cómo empezó a comer otros alimentos y qué texturas acepta actualmente?', '¿Cómo combinan las tomas de leche con las comidas?']),
    ...byStage(2, ['¿Qué alimentos y texturas acepta? ¿Qué suele pasar cuando prueban algo nuevo?']),
    ...byStage(3, ['¿Cómo son las comidas en la escuela? ¿Qué le gusta llevar o qué encuentra ahí?']),
    ...byStage(4, ['¿Cómo te sientes con tu alimentación y con los cambios en tu cuerpo? ¿Hay algo que te preocupe?']),
  ] },
  { title: 'Conducta alimentaria y dinámica de las comidas', questions: [
    { key: 'mealtime', label: '¿Cómo suelen transcurrir las comidas en casa? ¿Quién acompaña al paciente?' },
    { key: 'selectivity', label: '¿Hay alimentos o texturas que rechaza de manera repetida?', kind: 'boolean' },
    { key: 'selectivity_detail', label: '¿Cuáles acepta, cuáles evita desde cuándo y cómo reacciona la familia?', when: 'selectivity' },
  ] },
  { title: 'Actividad física, sueño y descanso', questions: [
    { key: 'routine', label: '¿Cómo son el juego o la actividad, el descanso y el sueño en su rutina habitual?' },
  ] },
  { title: 'Entorno familiar y escolar', questions: [
    { key: 'caregivers', label: '¿Quién se encarga de la alimentación en casa, la escuela o la guardería?' },
    { key: 'access', label: '¿Qué apoyos tienen y qué dificulta conseguir o preparar los alimentos que necesitan?' },
  ] },
  { title: 'Medicamentos, suplementos, estudios y prioridades', questions: [
    { key: 'medication', label: '¿Toma algún medicamento o suplemento? ¿Ha cambiado algo recientemente?' },
    { key: 'studies', label: '¿Tienen estudios recientes o indicaciones del equipo pediátrico para revisar?' },
    { key: 'priority', label: '¿Qué les gustaría atender primero y qué cambio ven posible en casa?' },
  ] },
];

const followUp: Block[] = [
  safety,
  { title: 'Percepción y progreso', questions: [
    stage,
    { key: 'progress', label: '¿Cómo se ha sentido el paciente y qué cambios han notado desde la última cita?' },
  ] },
  { title: 'Objetivos anteriores', questions: [
    { key: 'goals', label: '¿Qué pudieron poner en práctica de lo que acordamos?' },
    { key: 'goal_outcome', label: '¿Qué funcionó y qué quedó pendiente o necesita un ajuste?' },
  ] },
  { title: 'Alimentación, apetito y tolerancia', questions: [
    { key: 'appetite', label: '¿Qué ha cambiado en su apetito o su disposición para comer?' },
    { key: 'tolerance', label: '¿Hay molestias nuevas o alguna que siga dificultando comer o beber?' },
    { key: 'hydration', label: '¿Cambió cómo toma líquidos durante el día?' },
    ...byStage(0, ['¿Cómo han cambiado las tomas, los pañales mojados o las dificultades de lactancia?']),
    ...byStage(1, ['¿Qué alimentos o texturas nuevas aceptó? ¿Cambió cómo combinan la leche y las comidas?']),
    ...byStage(2, ['¿Probó alimentos nuevos? ¿Qué les ha ayudado cuando rechaza alguno?']),
    ...byStage(3, ['¿Cómo le ha ido con la alimentación en la escuela? ¿Cambió su rutina o actividad?']),
    ...byStage(4, ['¿Cómo te has sentido con tu alimentación o los cambios de tu cuerpo? ¿Cambió tu actividad deportiva o tu ciclo, si aplica?']),
  ] },
  { title: 'Conducta alimentaria y dinámica familiar', questions: [
    { key: 'mealtime', label: '¿Qué cambió al compartir las comidas o al acompañarle cuando rechaza un alimento?' },
  ] },
  { title: 'Salud, desarrollo y estilo de vida', questions: [
    { key: 'health', label: '¿Hubo cambios en su salud, medicamentos, desarrollo, actividad o descanso desde la última consulta?' },
  ] },
  { title: 'Entorno y barreras', questions: [
    { key: 'barriers', label: '¿Qué facilitó los cambios y qué se les complicó en casa, la escuela o la guardería?' },
  ] },
  { title: 'Prioridades y cierre', questions: [
    { key: 'priority', label: '¿Qué les gustaría mantener o ajustar antes de la próxima cita?' },
  ] },
];

export const pediatricInterviewPreview = (type: string) =>
  buildInterviewPreview('pediatric', 'Pediátrica', type, type === 'follow_up' ? followUp : initial);
