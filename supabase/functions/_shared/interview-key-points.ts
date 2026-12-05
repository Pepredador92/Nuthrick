import { emptyValue, matchesCondition } from './consultation-answers.ts';

export const objectiveKeys = ['objectives', 'treatment_objective', 'next_objectives'];
export const followupKeys = ['next_appointment', 'followup_indicators', 'followup_plan'];
const clinicalKeys = new Set([...objectiveKeys, ...followupKeys, 'nutrition_assessment', 'clinical_notes', 'first_actions', 'adjustments', 'professional_notes', 'recommendations', 'patient_instructions', 'measurement_notes', 'indicator_progress']);

export function questionModule(key: string): 'interview' | 'recall' | 'clinical' {
  if (key.startsWith('recall_')) return 'recall';
  if (key.startsWith('pes_') || clinicalKeys.has(key)) return 'clinical';
  return 'interview';
}

export function keyPointsInterview(
  sections: { questions: { question_key: string; label: string; visibility_condition?: Record<string, unknown> | null }[] }[],
  values: Record<string, unknown>,
) {
  const visible = sections.flatMap(section => section.questions).filter(question =>
    questionModule(question.question_key) === 'interview' && matchesCondition(question.visibility_condition, values));
  const answers = visible.flatMap(question => {
    const value = values[question.question_key];
    return emptyValue(value) ? [] : [{ question: question.label, value }];
  });
  return { answers, eligible: visible.length > 0 && 5 * answers.length >= 3 * visible.length };
}
