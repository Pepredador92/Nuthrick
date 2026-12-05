import { buildInterviewPreview, type Block } from './interview-preview-builder';

const initial: Block[] = [
  { title: 'Motivo de consulta y objetivos deportivos', questions: [
    { key: 'motivation', label: '¿Qué te motivó a acudir a una consulta de nutrición deportiva?', kind: 'multi_select', options: ['Mejorar mi rendimiento deportivo', 'Aumentar mi masa muscular', 'Disminuir mi porcentaje de grasa', 'Mejorar mi fuerza', 'Mejorar mi resistencia', 'Tener más energía durante el entrenamiento', 'Mejorar mi recuperación', 'Prepararme para una competencia', 'Mejorar mi salud', 'Otro'] },
    { key: 'goal', label: '¿Qué objetivo deportivo tienes y para cuándo te gustaría alcanzarlo?' },
  ] },
  { title: 'Perfil deportivo', questions: [
    { key: 'sport', label: '¿Qué deporte o disciplinas practicas?', kind: 'short_text' },
    { key: 'level', label: '¿Desde cuándo practicas tu deporte y a qué nivel?' },
    { key: 'demands', label: '¿Qué exige más tu disciplina y cómo sabes si estás progresando?' },
  ] },
  { title: 'Entrenamiento y calendario competitivo', questions: [
    { key: 'training', label: '¿Cómo es una semana típica de entrenamiento? Cuéntame cuántas sesiones haces, cuánto duran y qué tan intensas son.' },
    { key: 'load', label: '¿Cambió tu carga recientemente o esperas cambios en las próximas semanas?' },
    { key: 'competition', label: '¿Tienes alguna competencia próxima?', kind: 'boolean' },
    { key: 'competition_details', label: '¿Cuándo es y qué debes prever para comer y beber durante el evento?', when: 'competition', help: 'Explora duración, condiciones del lugar y qué alimentos y bebidas tendrá a mano.' },
  ] },
  { title: 'Antecedentes clínicos y lesiones', questions: [
    { key: 'history', label: '¿Qué antecedentes de salud o lesiones debemos tomar en cuenta para tu entrenamiento?' },
    { key: 'repeat_injuries', label: '¿Has tenido lesiones que se repiten o molestias que todavía limitan tu entrenamiento?', kind: 'boolean' },
    { key: 'injury_details', label: '¿Qué pasó, cómo te recuperaste y qué te indicó el equipo que te atiende?', when: 'repeat_injuries' },
  ] },
  { title: 'Alimentación e hidratación deportiva', questions: [
    { key: 'fuel', label: '¿Qué sueles comer antes, durante y después de entrenar? ¿Qué cambia en tus días de descanso?' },
    { key: 'hydration', label: '¿Cómo te hidratas durante el entrenamiento y qué tan bien te funciona?' },
    { key: 'food_signals', label: '¿Qué situaciones notas al comer o entrenar?', kind: 'multi_select', options: ['Entreno en ayunas', 'Molestias digestivas', 'Limito los carbohidratos', 'Ninguna de estas', 'Otra'] },
    { key: 'fasting', label: '¿Por qué entrenas en ayunas y cómo te sientes durante esas sesiones?', when: 'food_signals', contains: 'Entreno en ayunas' },
    { key: 'gut', label: '¿Cuándo aparecen las molestias y qué habías comido o bebido antes?', when: 'food_signals', contains: 'Molestias digestivas' },
    { key: 'carbs', label: '¿En qué días limitas los carbohidratos y qué te lleva a hacerlo?', when: 'food_signals', contains: 'Limito los carbohidratos' },
  ] },
  { title: 'Recuperación y disponibilidad energética', questions: [
    { key: 'recovery', label: '¿Cómo te recuperas entre sesiones? ¿Cómo estás durmiendo y descansando?' },
    { key: 'signals', label: '¿Has notado algún cambio en cómo te sientes o rindes?', kind: 'multi_select', options: ['Fatiga persistente', 'Menor rendimiento', 'Enfermedades frecuentes', 'Recuperación más lenta', 'Sin cambios', 'Otro'], help: 'Registra lo referido. Usa los hallazgos para orientar la revisión profesional.' },
    { key: 'fatigue', label: '¿Desde cuándo sientes fatiga y en qué sesiones o momentos del día la notas?', when: 'signals', contains: 'Fatiga persistente' },
    { key: 'performance', label: '¿Desde cuándo cambió tu rendimiento y cómo lo notaste?', when: 'signals', contains: 'Menor rendimiento' },
    { key: 'energy', label: 'Cuando aumenta el entrenamiento, ¿qué cambia en tu forma de comer?' },
    { key: 'sensitive', label: 'Si te sientes cómodo hablando del tema, ¿has notado cambios en tu ciclo menstrual, si aplica, o en tu deseo sexual?', help: 'Plantea esta pregunta en privado y respeta si la persona prefiere no responder.' },
  ] },
  { title: 'Historia del peso y relación con la alimentación', questions: [
    { key: 'weight', label: '¿Ha cambiado tu peso recientemente de forma rápida o inesperada?', kind: 'boolean' },
    { key: 'weight_detail', label: '¿Qué cambió, en cuánto tiempo y qué notaste durante ese periodo?', when: 'weight' },
    { key: 'relationship', label: '¿Cómo te sientes con tu alimentación y con los cambios que buscas en tu cuerpo?' },
    { key: 'pressure', label: '¿Has sentido presión por alcanzar cierto peso o cambiar tu cuerpo para entrenar o competir?' },
  ] },
  { title: 'Medicamentos, suplementación y laboratorios', questions: [
    { key: 'medication', label: '¿Tomas algún medicamento o cambió algo en tu tratamiento?' },
    { key: 'supplements', label: '¿Usas suplementos o productos para entrenar?', kind: 'boolean' },
    { key: 'supplement_detail', label: '¿Qué productos usas, cómo los tomas y qué efecto o molestia has notado?', when: 'supplements', help: 'Registra dosis y frecuencia. Revisa el etiquetado y las implicaciones antidopaje cuando corresponda.' },
    { key: 'labs', label: '¿Hay estudios recientes o hallazgos que tu equipo de salud te haya pedido revisar?' },
  ] },
  { title: 'Entorno deportivo, barreras y prioridades', questions: [
    { key: 'barriers', label: '¿Qué se te dificulta al comer o hidratarte alrededor de tus entrenamientos?' },
    { key: 'support', label: '¿Con qué apoyo o recursos cuentas para hacer cambios?' },
    { key: 'priority', label: '¿Qué te gustaría trabajar primero?' },
  ] },
];

const followUp: Block[] = [
  { title: 'Percepción y progreso', questions: [
    { key: 'progress', label: '¿Cómo te has sentido desde nuestra última consulta y qué cambios has notado?', kind: 'multi_select', options: ['Mayor energía', 'Mejor resistencia', 'Mayor fuerza', 'Mejor recuperación', 'Mejor descanso', 'Mejor digestión', 'Mayor satisfacción con mi alimentación', 'Mejor relación con la comida', 'Sin cambios', 'Me siento peor', 'Otro'] },
  ] },
  { title: 'Objetivos anteriores', questions: [
    { key: 'goals', label: '¿Qué pudiste poner en práctica de lo que acordamos?', help: 'Ten a la vista los objetivos de la consulta anterior.' },
    { key: 'response', label: '¿Qué te funcionó y qué acuerdo te gustaría ajustar?' },
  ] },
  { title: 'Entrenamiento y rendimiento', questions: [
    { key: 'load', label: '¿Qué cambió en tus entrenamientos o en tu calendario de competencias?' },
    { key: 'performance', label: '¿Cómo cambió tu rendimiento en los indicadores que acordamos revisar?' },
  ] },
  { title: 'Alimentación e hidratación', questions: [
    { key: 'fuel', label: '¿Cómo te funcionó lo que comiste antes, durante y después de entrenar?' },
    { key: 'hydration', label: '¿Cómo te fue con la hidratación durante las sesiones y competencias?' },
    { key: 'tolerance', label: '¿En qué sesiones notaste hambre, falta de energía o molestias digestivas?' },
  ] },
  { title: 'Recuperación, salud y relación con la comida', questions: [
    { key: 'recovery', label: '¿Cómo te has recuperado entre sesiones? ¿Cambió tu sueño o tu energía?' },
    { key: 'health_change', label: '¿Hay síntomas nuevos, lesiones o cambios en cómo te sientes con tu alimentación?', kind: 'boolean' },
    { key: 'health_detail', label: '¿Qué cambió, desde cuándo y qué impacto tuvo en tu entrenamiento o tu día?', when: 'health_change' },
  ] },
  { title: 'Medicamentos, suplementación y estudios', questions: [
    { key: 'treatment', label: '¿Cambió algún medicamento o suplemento, o hay resultados nuevos que quieras revisar?', help: 'Si cambió un producto, pregunta cómo lo toma, qué beneficio espera y cómo lo tolera.' },
  ] },
  { title: 'Barreras y próximas metas', questions: [
    { key: 'barriers', label: '¿Qué se te dificultó y qué te ayudó a seguir los acuerdos?' },
    { key: 'next_goal', label: '¿Qué te gustaría mantener o ajustar antes de nuestra próxima consulta?' },
  ] },
];

export const sportInterviewPreview = (type: string) =>
  buildInterviewPreview('sport', 'Deportiva', type, type === 'follow_up' ? followUp : initial);
