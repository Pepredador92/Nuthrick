import { buildInterviewPreview, type Block } from './interview-preview-builder';

const safety: Block = {
  title: 'Seguridad clínica',
  questions: [{
    key: 'safety', label: '¿Presenta actualmente alguna de estas señales de alarma?',
    kind: 'multi_select', required: true,
    options: ['Dificultad respiratoria intensa', 'Atragantamiento con dificultad para respirar', 'Incapacidad para tragar saliva o líquidos', 'Alteración reciente del estado de conciencia', 'Debilidad facial o corporal repentina', 'Alteración repentina del habla', 'Signos importantes de deshidratación', 'Ninguna de estas señales'],
    help: 'Registra lo referido y sigue el protocolo de atención de tu servicio cuando corresponda.',
  }],
};

const swallowingDetails: Block['questions'] = [
  { key: 'swallowing_signs', label: '¿Qué dificultades o cambios han notado al comer o beber?', kind: 'multi_select', options: ['Tos al comer o beber', 'Atragantamiento', 'Voz húmeda después de comer', 'Dificultad para masticar', 'Fatiga durante la comida', 'Ninguna', 'Otra'] },
  { key: 'cough', label: '¿Con qué alimentos, bebidas o consistencias aparece la tos y con qué frecuencia?', when: 'swallowing_signs', contains: 'Tos al comer o beber' },
  { key: 'choking', label: '¿En qué circunstancias ocurrió el atragantamiento y cuántas veces ha sucedido?', when: 'swallowing_signs', contains: 'Atragantamiento' },
  { key: 'voice', label: '¿En qué momento cambia la voz y con qué alimentos o líquidos lo notan?', when: 'swallowing_signs', contains: 'Voz húmeda después de comer' },
  { key: 'chewing', label: '¿Qué alimentos cuesta masticar? ¿Hay dolor, molestias dentales o dificultad para mover el alimento?', when: 'swallowing_signs', contains: 'Dificultad para masticar' },
  { key: 'meal_fatigue', label: '¿Cuándo aparece el cansancio durante la comida y qué cambia en la cantidad que logra comer?', when: 'swallowing_signs', contains: 'Fatiga durante la comida' },
];

const initial: Block[] = [
  safety,
  { title: 'Tamizaje nutricional y de deglución', questions: [
    { key: 'nutrition_screen', label: '¿Hay un resultado reciente de tamizaje nutricional?', help: 'Si ya se aplicó un instrumento, registra cuál fue, su fecha y resultado.' },
    { key: 'swallowing_screen', label: '¿Ya se realizó una valoración de la deglución? ¿Qué indicaciones dejó el equipo tratante?' },
  ] },
  { title: 'Motivo de consulta e informante', questions: [
    { key: 'reason', label: '¿Qué les gustaría resolver de la alimentación en esta consulta?' },
    { key: 'informant', label: '¿Quién aporta la información y cómo prefiere participar la persona en la conversación?' },
  ] },
  { title: 'Antecedentes neurológicos y clínicos', questions: [
    { key: 'diagnoses', label: '¿Qué diagnósticos confirmados debemos considerar?', kind: 'multi_select', options: ['Enfermedad de Parkinson', 'Evento vascular cerebral', 'Demencia', 'Otra condición neurológica'] },
    { key: 'history', label: '¿Desde cuándo se conocen estos diagnósticos y qué antecedentes afectan la alimentación?' },
    { key: 'care', label: '¿Quién lleva el seguimiento? ¿Hubo ingresos, complicaciones o cambios de indicaciones recientes?' },
    { key: 'parkinson_swallowing', label: '¿Tarda más en masticar o iniciar la deglución? ¿En qué momento de la comida lo nota?', when: 'diagnoses', contains: 'Enfermedad de Parkinson' },
    { key: 'parkinson_motion', label: '¿El temblor o la rigidez le dificulta usar los cubiertos o mantener la postura para comer?', when: 'diagnoses', contains: 'Enfermedad de Parkinson' },
    { key: 'parkinson_symptoms', label: '¿Notó estreñimiento, saciedad temprana o exceso de saliva? ¿Cómo afecta sus comidas?', when: 'diagnoses', contains: 'Enfermedad de Parkinson' },
    { key: 'parkinson_treatment', label: 'Si usa levodopa, ¿cómo coinciden sus horarios de toma y de comida? ¿Qué cambios ha notado?', when: 'diagnoses', contains: 'Enfermedad de Parkinson' },
  ] },
  { title: 'Historia del peso e ingesta', questions: [
    { key: 'weight_loss', label: '¿Ha perdido peso sin proponérselo?', kind: 'boolean' },
    { key: 'weight_detail', label: '¿Cuánto peso perdió, desde cuándo y qué cambios coincidieron con esa pérdida?', when: 'weight_loss' },
    { key: 'intake', label: '¿Ha cambiado la cantidad que logra comer o beber habitualmente?' },
  ] },
  { title: 'Alimentación, masticación y deglución', questions: [
    ...swallowingDetails,
    { key: 'consistency', label: '¿Qué consistencias tolera y cuáles le indicó su equipo de salud?' },
    { key: 'feeding_support', label: '¿Usa espesantes, sonda u otro apoyo para alimentarse?', kind: 'boolean' },
    { key: 'feeding_support_detail', label: '¿Qué le indicaron exactamente y qué dificultades han notado para prepararlo, administrarlo o tolerarlo?', when: 'feeding_support' },
  ] },
  { title: 'Autonomía alimentaria y capacidad funcional', questions: [
    { key: 'independence', label: '¿Qué puede hacer por su cuenta a la hora de comer y en qué necesita ayuda?' },
    { key: 'position', label: '¿Qué postura, cubiertos o apoyos le facilitan comer y beber?' },
    { key: 'duration', label: '¿Cuánto suele durar una comida y cuándo necesita descansar?' },
  ] },
  { title: 'Cognición, comunicación y estado emocional', questions: [
    { key: 'communication', label: '¿Hay cambios en la memoria, el ánimo o la comunicación que dificulten reconocer alimentos, expresar hambre o pedir ayuda?' },
  ] },
  { title: 'Entorno y apoyo del cuidador', questions: [
    { key: 'caregiver', label: '¿Quién compra, prepara y acompaña las comidas? ¿En qué momentos hay apoyo disponible?' },
    { key: 'barriers', label: '¿Qué se les dificulta al preparar los alimentos o seguir las indicaciones del equipo?' },
  ] },
  { title: 'Medicamentos, estudios y prioridades', questions: [
    { key: 'medication', label: '¿Qué medicamentos o suplementos usa y qué cambios han notado al tomarlos?' },
    { key: 'studies', label: '¿Hay estudios o indicaciones recientes del equipo tratante que debamos revisar?' },
    { key: 'priority', label: '¿Qué les gustaría resolver primero para facilitar las comidas?' },
  ] },
];

const followUp: Block[] = [
  safety,
  { title: 'Evolución de la enfermedad neurológica', questions: [
    { key: 'health', label: '¿Cambió algo en su salud, medicamentos o indicaciones desde la última consulta?' },
  ] },
  { title: 'Percepción, progreso y objetivos', questions: [
    { key: 'progress', label: '¿Cómo se ha sentido y qué cambios han notado desde la última cita?' },
    { key: 'goals', label: '¿Qué pudieron poner en práctica de lo que acordamos y qué necesita ajustarse?' },
  ] },
  { title: 'Apetito, ingesta e hidratación', questions: [
    { key: 'intake', label: '¿Cambió su apetito o la cantidad que logra comer?' },
    { key: 'hydration', label: '¿Cómo le ha ido con los líquidos y qué dificulta beber suficiente?' },
  ] },
  { title: 'Masticación, deglución y tolerancia', questions: [
    ...swallowingDetails,
    { key: 'consistency', label: '¿Cómo ha tolerado las consistencias indicadas para alimentos y bebidas?' },
    { key: 'feeding_support', label: '¿Cambió el uso de espesantes, sonda u otro apoyo? ¿Qué les ha resultado más difícil?' },
  ] },
  { title: 'Autonomía, fuerza y capacidad funcional', questions: [
    { key: 'function', label: '¿Cambió la ayuda que necesita para comer, el tiempo de las comidas o la fatiga que siente?' },
  ] },
  { title: 'Cognición y estado emocional', questions: [
    { key: 'wellbeing', label: '¿Ha cambiado su ánimo, memoria o forma de comunicar lo que necesita durante las comidas?' },
  ] },
  { title: 'Cuidador, barreras y facilitadores', questions: [
    { key: 'support', label: '¿Qué ha facilitado las comidas y qué apoyo adicional necesitan?' },
  ] },
  { title: 'Prioridades y cierre', questions: [
    { key: 'priority', label: '¿Qué les gustaría mantener o ajustar antes de la próxima cita?' },
    { key: 'next_review', label: '¿Qué acordaron observar o revisar en la siguiente consulta?' },
  ] },
];

export const neurologicalInterviewPreview = (type: string) =>
  buildInterviewPreview('neurological', 'Neurológica', type, type === 'follow_up' ? followUp : initial);
