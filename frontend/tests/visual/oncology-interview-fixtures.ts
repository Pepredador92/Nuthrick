import { buildInterviewPreview, type Block } from './interview-preview-builder';

const safety: Block = {
  title: 'Seguridad clínica',
  questions: [{
    key: 'safety', label: '¿Presentas actualmente alguna de estas señales de alarma?', kind: 'multi_select', required: true,
    options: ['Fiebre durante el tratamiento oncológico', 'Dificultad respiratoria intensa', 'Vómitos persistentes', 'Incapacidad para retener líquidos', 'Incapacidad para tragar', 'Dolor abdominal intenso', 'Sangrado', 'Confusión o pérdida del conocimiento', 'Signos importantes de deshidratación', 'Ninguna de estas señales'],
    help: 'Registra lo referido y sigue el protocolo del equipo tratante o de tu servicio cuando corresponda.',
  }],
};

const symptomOptions = ['Falta de apetito', 'Saciedad temprana', 'Náuseas', 'Vómitos', 'Llagas o dolor en la boca', 'Dificultad para tragar', 'Cambios en el gusto', 'Diarrea', 'Estreñimiento', 'Fatiga', 'Ninguna', 'Otra'];
const symptomDetails = [
  ['appetite_detail', 'Falta de apetito', '¿Desde cuándo tienes menos apetito y cuánto logras comer?'],
  ['fullness', 'Saciedad temprana', '¿Cuánto puedes comer antes de sentirte lleno?'],
  ['nausea', 'Náuseas', '¿Cuándo aparecen las náuseas en relación con las comidas o con el ciclo de tratamiento?'],
  ['vomiting', 'Vómitos', '¿Con qué frecuencia has vomitado y qué líquidos puedes retener?'],
  ['mouth', 'Llagas o dolor en la boca', '¿Qué consistencias o temperaturas te causan molestias y cuáles toleras?'],
  ['swallowing', 'Dificultad para tragar', '¿Con qué alimentos o líquidos te cuesta tragar? ¿Notas dolor, tos o atragantamiento?'],
  ['taste', 'Cambios en el gusto', '¿Qué alimentos o sabores dejaste de tolerar y cuáles sigues disfrutando?'],
  ['diarrhea', 'Diarrea', '¿Desde cuándo ocurre, con qué frecuencia y cómo te ha ido para beber líquidos?'],
  ['constipation', 'Estreñimiento', '¿Qué cambió en tus evacuaciones y desde cuándo?'],
  ['fatigue', 'Fatiga', '¿Cómo afecta la fatiga tus comidas o las actividades que haces durante el día?'],
].map(([key, contains, label]) => ({ key, label, when: 'symptoms', contains }));

const symptoms = (label: string): Block['questions'] => [
  { key: 'symptoms', label, kind: 'multi_select', options: symptomOptions },
  ...symptomDetails,
];

const initial: Block[] = [
  safety,
  { title: 'Tamizaje nutricional', questions: [
    { key: 'screening', label: '¿Hay un resultado reciente de tamizaje nutricional?', help: 'Si ya se aplicó un instrumento, anota el nombre, la fecha y el resultado.' },
  ] },
  { title: 'Motivo de consulta y expectativas', questions: [
    { key: 'reason', label: '¿Qué te trae a consulta nutricional en este momento?' },
    { key: 'expectations', label: '¿Qué te preocupa de tu alimentación y qué esperas de la consulta?' },
  ] },
  { title: 'Enfermedad y tratamiento oncológico', questions: [
    { key: 'diagnosis', label: '¿Qué te ha explicado tu equipo sobre el diagnóstico y el tratamiento?' },
    { key: 'location', label: '¿Dónde se localiza el cáncer?', kind: 'select', options: ['Cabeza y cuello', 'Otra localización', 'No lo sabe'] },
    { key: 'treatment', label: '¿Qué tratamiento recibes o tienes programado? ¿En qué etapa estás?' },
    { key: 'treatment_schedule', label: '¿Cuándo fue o será el próximo tratamiento? ¿Hay indicaciones de tu equipo que debamos tomar en cuenta?' },
    { key: 'head_neck_eating', label: '¿Qué consistencias puedes comer y cómo te va al masticar o tragar?', when: 'location', contains: 'Cabeza y cuello' },
    { key: 'head_neck_mouth', label: '¿Has tenido sequedad o llagas en la boca?', when: 'location', contains: 'Cabeza y cuello' },
    { key: 'head_neck_tube', label: '¿Usas alguna sonda de alimentación? ¿Qué indicaciones te dio tu equipo?', when: 'location', contains: 'Cabeza y cuello' },
  ] },
  { title: 'Historia del peso e ingesta alimentaria', questions: [
    { key: 'weight_loss', label: '¿Has perdido peso sin proponértelo?', kind: 'boolean' },
    { key: 'weight_loss_detail', label: '¿Cuánto cambió tu peso, desde cuándo y qué estaba pasando en ese periodo?', when: 'weight_loss' },
    { key: 'intake', label: '¿Estás comiendo menos de lo habitual? ¿Qué alimentos o bebidas toleras mejor?' },
  ] },
  { title: 'Síntomas que afectan la alimentación', questions: [
    ...symptoms('¿Qué molestias han cambiado lo que puedes comer o beber?'),
    { key: 'pattern', label: '¿En qué momentos del tratamiento suelen aparecer o empeorar las molestias?' },
  ] },
  { title: 'Fuerza, movilidad y capacidad funcional', questions: [
    { key: 'strength', label: '¿Has notado cambios en tu fuerza?' },
    { key: 'mobility', label: '¿Cambió tu capacidad para moverte o realizar tus actividades habituales?' },
    { key: 'independence', label: '¿Ahora necesitas ayuda para alguna actividad que antes hacías por tu cuenta?' },
  ] },
  { title: 'Entorno y aspectos psicosociales', questions: [
    { key: 'support', label: '¿Con quién cuentas para comprar, preparar alimentos o acompañarte durante las comidas?' },
    { key: 'access', label: '¿Hay algo en tus horarios, presupuesto o traslados que te dificulte alimentarte?' },
    { key: 'wellbeing', label: '¿Cómo te has sentido con los cambios en tu alimentación?' },
  ] },
  { title: 'Medicamentos, suplementos y estudios', questions: [
    { key: 'products', label: 'Además del tratamiento oncológico, ¿qué medicamentos, suplementos o productos naturales tomas?' },
    { key: 'studies', label: '¿Hay estudios recientes o resultados que tu equipo te pidió revisar?' },
  ] },
  { title: 'Prioridades y cierre', questions: [
    { key: 'priority', label: '¿Qué te gustaría resolver primero?' },
    { key: 'next_step', label: '¿Qué cambio ves posible antes de la próxima consulta y qué apoyo necesitas?' },
  ] },
];

const followUp: Block[] = [
  safety,
  { title: 'Evolución de la enfermedad y tratamiento', questions: [
    { key: 'treatment', label: '¿Cambió algo en tu diagnóstico, tratamiento o indicaciones desde la última consulta?' },
    { key: 'cycle', label: '¿En qué etapa o ciclo estás? ¿Hubo hospitalizaciones, pausas o cambios de fecha?' },
  ] },
  { title: 'Percepción, progreso y objetivos', questions: [
    { key: 'progress', label: '¿Cómo te has sentido y qué cambios has notado desde que nos vimos?' },
    { key: 'goals', label: '¿Qué pudiste poner en práctica de lo que acordamos y qué quedó pendiente?' },
  ] },
  { title: 'Apetito, ingesta e hidratación', questions: [
    { key: 'appetite', label: '¿Cómo ha cambiado tu apetito desde la última cita?' },
    { key: 'intake', label: '¿Cuánto logras comer en comparación con lo habitual y qué preparaciones toleras mejor?' },
    { key: 'hydration', label: '¿Cómo te ha ido con los líquidos? ¿Hay días en que te cuesta más beber?' },
  ] },
  { title: 'Síntomas y tolerancia al tratamiento', questions: [
    ...symptoms('¿Qué molestias siguen presentes o aparecieron desde la última cita?'),
    { key: 'cycle_pattern', label: '¿Cuándo aparecen, empeoran o mejoran las molestias dentro del ciclo de tratamiento?' },
  ] },
  { title: 'Fuerza, movilidad y capacidad funcional', questions: [
    { key: 'strength', label: '¿Cambió tu fuerza o qué tanto te cansas en tus actividades?' },
    { key: 'function', label: '¿Qué puedes hacer con la misma facilidad y en qué necesitas más apoyo?' },
  ] },
  { title: 'Entorno, barreras y apoyo', questions: [
    { key: 'barriers', label: '¿Qué te ha ayudado y qué se te complicó para alimentarte desde la última consulta?' },
  ] },
  { title: 'Prioridades y cierre', questions: [
    { key: 'priority', label: '¿Qué te gustaría mantener o ajustar antes de la siguiente cita?' },
    { key: 'next_review', label: '¿Qué acordaron revisar en la próxima consulta?' },
  ] },
];

export const oncologyInterviewPreview = (type: string) =>
  buildInterviewPreview('oncology', 'Oncológica', type, type === 'follow_up' ? followUp : initial);
