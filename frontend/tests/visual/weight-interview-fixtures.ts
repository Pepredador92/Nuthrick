import { buildInterviewPreview, type Block } from './interview-preview-builder';

const initial: Block[] = [
  { title: 'Motivo de consulta y consentimiento', questions: [
    { key: 'weight_permission', label: '¿Te parece bien que hablemos sobre tu peso y cómo puede relacionarse con tu salud?', kind: 'select', options: ['Sí', 'Prefiero no abordar el peso por ahora'] },
    { key: 'motivation', label: '¿Qué te motivó a venir a consulta nutricional?', kind: 'multi_select', options: ['Mejorar mi salud', 'Disminuir mi peso', 'Mejorar mi composición corporal', 'Mejorar mi apariencia física', 'Tener más energía', 'Mejorar mi relación con la comida', 'Controlar una enfermedad', 'Recomendación médica', 'Mejorar mi rendimiento físico', 'Otro'] },
    { key: 'referral', label: '¿Quién te recomendó venir a consulta?', kind: 'select', options: ['Iniciativa propia', 'Profesional de la salud', 'Familiar o amigo', 'Redes sociales', 'Otro'] },
  ] },
  { title: 'Antecedentes clínicos y familiares', questions: [
    { key: 'history', label: '¿Qué diagnósticos o antecedentes de salud debemos tomar en cuenta?' },
    { key: 'family', label: '¿Qué antecedentes de salud relevantes hay en tu familia?' },
    { key: 'limitations', label: '¿Alguna molestia o condición te dificulta hacer tus actividades habituales?' },
  ] },
  { title: 'Historia y evolución del peso', questions: [
    { key: 'weight_history', label: '¿Desde cuándo notaste cambios importantes en tu peso?', when: 'weight_permission', contains: 'Sí' },
    { key: 'weight_context', label: '¿Con qué situaciones o cambios en tu rutina los relacionas?', when: 'weight_permission', contains: 'Sí' },
    { key: 'recent_change', label: 'Si hubo un cambio reciente que no esperabas, ¿cuándo empezó y qué más notaste?', when: 'weight_permission', contains: 'Sí' },
  ] },
  { title: 'Tratamientos anteriores', questions: [
    { key: 'prior_treatment', label: '¿Has intentado antes algún cambio o tratamiento relacionado con tu alimentación o tu peso?', kind: 'boolean' },
    { key: 'prior_outcome', label: '¿Qué probaste, qué te ayudó y qué hizo difícil mantenerlo?', when: 'prior_treatment' },
  ] },
  { title: 'Alimentación y conducta alimentaria', questions: [
    { key: 'routine', label: '¿Cómo es tu alimentación en un día habitual? ¿Qué cambia cuando se altera tu rutina?' },
    { key: 'eating_experience', label: '¿Qué situaciones reconoces en tu forma de comer?', kind: 'multi_select', options: ['Hambre frecuente', 'Comer por estrés o ansiedad', 'Sentir que pierdo el control al comer', 'Ninguna de estas', 'Prefiero no responder'] },
    { key: 'loss_of_control', label: 'Cuando sientes que pierdes el control al comer, ¿qué suele pasar antes y cómo te sientes después?', when: 'eating_experience', contains: 'Sentir que pierdo el control al comer' },
  ] },
  { title: 'Actividad física, descanso y estilo de vida', questions: [
    { key: 'movement', label: '¿Cómo te mueves en un día normal? ¿Cuánto tiempo sueles pasar sentado?' },
    { key: 'sleep', label: '¿Cómo duermes y cómo te sientes al despertar o durante el día?' },
    { key: 'movement_barriers', label: '¿Qué facilita o limita que puedas moverte como quisieras?' },
  ] },
  { title: 'Aspectos psicológicos y sociales', questions: [
    { key: 'wellbeing', label: '¿Cómo influyen el estrés o tus emociones en tu alimentación?' },
    { key: 'food_access', label: '¿Hay algo en tus horarios, presupuesto o acceso a alimentos que te dificulte hacer cambios?' },
    { key: 'support', label: '¿Con qué personas o recursos cuentas para apoyarte?' },
  ] },
  { title: 'Medicamentos, suplementos y estudios', questions: [
    { key: 'medication', label: '¿Tomas algún medicamento actualmente?', kind: 'boolean' },
    { key: 'medication_details', label: '¿Cuál tomas, desde cuándo y qué cambios has notado desde que lo empezaste?', when: 'medication' },
    { key: 'supplements', label: '¿Usas algún suplemento o producto para bajar de peso?' },
    { key: 'studies', label: '¿Tienes estudios recientes o algún resultado que quieras revisar?' },
  ] },
  { title: 'Motivación y disposición al cambio', questions: [
    { key: 'priority', label: '¿Qué te gustaría mejorar primero?' },
    { key: 'readiness', label: 'En una escala de 0 a 10, ¿qué tan preparado te sientes para empezar un cambio?', kind: 'number' },
    { key: 'first_step', label: '¿Qué primer paso te parece posible y qué apoyo necesitarías?' },
  ] },
];

const followUp: Block[] = [
  { title: 'Percepción y progreso', questions: [
    { key: 'wellbeing', label: '¿Cómo te has sentido desde nuestra última consulta?', kind: 'multi_select', options: ['Me siento mejor', 'Tengo más energía', 'Me siento más cómodo con mi alimentación', 'Me siento igual', 'Me siento cansado', 'Me siento frustrado', 'Me preocupan mis resultados', 'Otro'] },
    { key: 'changes', label: '¿Qué cambios positivos has notado durante este tiempo?', kind: 'multi_select', options: ['Mejor control del apetito', 'Mejor digestión', 'Mayor energía', 'Mejor descanso', 'Mejor rendimiento físico', 'Mejor relación con la comida', 'Mayor movilidad', 'Cambios en mi ropa', 'Mejor estado emocional', 'No he notado cambios', 'Otro'] },
    { key: 'tiredness', label: '¿Desde cuándo notas el cansancio y en qué momentos del día?', when: 'wellbeing', contains: 'Me siento cansado' },
    { key: 'expectations', label: '¿Qué esperabas que cambiara durante este periodo?', when: 'wellbeing', contains: 'Me siento frustrado' },
  ] },
  { title: 'Progreso de los objetivos acordados', questions: [
    { key: 'goal_review', label: '¿Qué pudiste poner en práctica de los objetivos que acordamos?', help: 'Revisa cada objetivo previo: alcanzado, parcial, no alcanzado o no evaluado.' },
    { key: 'goal_barriers', label: '¿Qué te ayudó y qué se te dificultó con esos acuerdos?' },
  ] },
  { title: 'Alimentación, apetito y saciedad', questions: [
    { key: 'eating_changes', label: '¿Qué cambió en tu alimentación y cómo te has sentido con esos cambios?' },
    { key: 'appetite', label: '¿Qué has notado respecto a tu apetito o al comer?', kind: 'multi_select', options: ['Hambre frecuente', 'Antojos frecuentes', 'Ansiedad por comer', 'Pérdida de control al comer', 'Ninguno de estos', 'Otro'] },
    { key: 'hunger', label: '¿En qué momento del día tienes más hambre?', when: 'appetite', contains: 'Hambre frecuente' },
    { key: 'cravings', label: '¿En qué situaciones aparecen los antojos?', when: 'appetite', contains: 'Antojos frecuentes' },
    { key: 'anxiety', label: '¿Qué suele ocurrir antes de que sientas esa necesidad de comer?', when: 'appetite', contains: 'Ansiedad por comer' },
    { key: 'loss_of_control', label: '¿Con qué frecuencia te sucede y cómo te sientes después?', when: 'appetite', contains: 'Pérdida de control al comer' },
    { key: 'tolerance', label: '¿Has notado algún cambio en tu digestión o en cómo toleras los alimentos?' },
  ] },
  { title: 'Salud y estilo de vida', questions: [
    { key: 'health', label: '¿Cambió algo en tu salud, tu actividad, tu descanso o tu estado de ánimo?' },
    { key: 'medication_changed', label: '¿Cambió algún medicamento o suplemento desde la última consulta?', kind: 'boolean' },
    { key: 'medication_details', label: '¿Qué cambió, cuándo y por qué motivo?', when: 'medication_changed' },
  ] },
  { title: 'Barreras y facilitadores', questions: [
    { key: 'barriers', label: '¿Qué te dificultó hacer los cambios que acordamos?', kind: 'multi_select', options: ['Presupuesto', 'Falta de tiempo', 'Horarios', 'Acceso a alimentos', 'Otra dificultad', 'Ninguna'] },
    { key: 'cost', label: '¿Qué alimentos te resulta difícil comprar regularmente?', when: 'barriers', contains: 'Presupuesto' },
    { key: 'time', label: '¿En qué momento del día se te dificulta más organizar tu alimentación?', when: 'barriers', contains: 'Falta de tiempo' },
    { key: 'support', label: '¿Qué te ayudó y qué apoyo te serviría para continuar?' },
  ] },
  { title: 'Prioridades y cierre', questions: [
    { key: 'next_priority', label: '¿Qué te gustaría mantener o ajustar antes de la siguiente cita?' },
  ] },
];

export const weightInterviewPreview = (type: string) => buildInterviewPreview('weight', 'Sobrepeso u obesidad', type, type === 'follow_up' ? followUp : initial);
