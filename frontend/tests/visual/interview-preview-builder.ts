type Question = {
  key: string;
  label: string;
  kind?: 'boolean' | 'short_text' | 'long_text' | 'number' | 'select' | 'multi_select';
  help?: string;
  when?: string;
  contains?: string;
  options?: string[];
  required?: boolean;
};
export type Block = { title: string; questions: Question[] };

export function buildInterviewPreview(key: string, name: string, type: string, blocks: Block[]) {
  const id = `preview-${key}-${type}`;
  return {
    template: {
      id,
      template_key: key === 'prenatal' || key === 'weight' ? id : `system_catalog_${key.replaceAll('-', '_')}_${type}`,
      version: 1,
      name, consultation_type: type, is_system: true, is_default: false, is_active: true, estimated_duration_minutes: null },
    sections: blocks.map(({ title }, index) => ({
      id: `${id}-${index}`, section_key: `${key}-${index}`, title, description: '', display_order: index, is_active: true,
    })),
    questions: blocks.flatMap(({ questions }, index) => questions.map((question, order) => ({
      id: `${id}-${question.key}`, section_id: `${id}-${index}`, question_key: question.key,
      label: question.label, question_type: question.kind ?? 'long_text', help_text: question.help ?? null,
      response_area: 'patient_reported', configuration: question.options ? { options: question.options } : {}, is_active: true, is_required: question.required ?? false,
      display_order: order, visibility_condition: question.when ? { question_key: question.when, ...(question.contains ? { contains: question.contains } : { equals: true }) } : null,
    }))),
  };
}
