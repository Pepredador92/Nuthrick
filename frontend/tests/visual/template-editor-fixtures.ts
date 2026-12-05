import { shortExploratoryPreview } from './short-exploratory-fixtures';
import type { LoadedTemplate } from '../../src/services/consultations';
import { neurologicalInterviewPreview } from './neurological-interview-fixtures';
import { oncologyInterviewPreview } from './oncology-interview-fixtures';
import { pediatricInterviewPreview } from './pediatric-interview-fixtures';
import { geriatricInterviewPreview } from './geriatric-interview-fixtures';
import { chronicInterviewPreview } from './chronic-interview-fixtures';
import { glp1InterviewPreview } from './glp1-interview-fixtures';
import { sportInterviewPreview } from './sport-interview-fixtures';
import { weightInterviewPreview } from './weight-interview-fixtures';
import { prenatalPreview } from './prenatal-interview-fixtures';
import { initialInterview } from '../../src/features/consultations/interviewTemplate';

const template = {
  template: { id: 'preview-template', template_key: 'system_initial_v2', name: 'Consulta inicial', description: 'Plantilla de entrevista inicial', estimated_duration_minutes: 30, is_system: true, is_active: true, is_default: true },
  sections: initialInterview.sections.map((section, index) => ({ ...section, id: section.section_key, display_order: index, is_active: true })),
  questions: initialInterview.sections.flatMap(section => section.questions.map((question, index) => ({
    ...question, id: question.question_key, section_id: section.section_key, display_order: index, is_active: true,
  }))),
};

export const loadSystemTemplate = async (type = 'initial') => {
  const copy = structuredClone(template);
  if (type === 'follow_up') return {
    template: { ...copy.template, id: 'preview-follow-up', template_key: 'system_follow_up_v1', name: 'Consulta de seguimiento', description: 'Plantilla general de seguimiento', consultation_type: type },
    sections: [{ id: 'preview-progress', section_key: 'progress', title: 'Cambios y progresos', description: 'Revisa qué cambió desde la última consulta.', display_order: 0, is_active: true }],
    questions: [],
  };
  return { ...copy, template: { ...copy.template, consultation_type: type } };
};
const localCopies = new Map<string, LoadedTemplate>();
export const listAvailableTemplates = async (type: string) => {
  const base = await loadSystemTemplate(type);
  return [base, shortExploratoryPreview(type, base.template.id), prenatalPreview(type), weightInterviewPreview(type), sportInterviewPreview(type), glp1InterviewPreview(type), chronicInterviewPreview(type), geriatricInterviewPreview(type), pediatricInterviewPreview(type), oncologyInterviewPreview(type), neurologicalInterviewPreview(type), ...[...localCopies.values()].filter((item) => item.template.consultation_type === type)].map((item) => structuredClone(item));
};
const previewOnly = async () => { throw new Error('Vista local sin guardado'); };
export { previewOnly as archiveTemplate, previewOnly as deleteTemplate, previewOnly as restoreTemplate, previewOnly as restoreSystemTemplate, previewOnly as setDefaultTemplate };

export const createBlankTemplate = async (type: string, key: string, sourceTemplateId: string | null = null) => ({
  template: { ...template.template, id: key, source_template_id: sourceTemplateId, consultation_type: type, name: type === 'initial' ? 'Nueva entrevista inicial' : 'Nueva entrevista de seguimiento', is_system: false, is_default: false },
  sections: [],
  questions: [],
});

export const createPersonalTemplateCopy = async (source: LoadedTemplate, key: string) => {
  const copy = structuredClone(source);
  copy.template = { ...copy.template, id: key, name: source.template.name + ' · copia', source_template_id: source.template.id, is_system: false, is_default: false };
  const sectionIds = new Map(copy.sections.map((section) => [section.id, crypto.randomUUID()]));
  copy.sections = copy.sections.map((section) => ({ ...section, id: sectionIds.get(section.id)!, template_id: key }));
  copy.questions = copy.questions.map((question) => ({ ...question, id: crypto.randomUUID(), section_id: sectionIds.get(question.section_id)! }));
  localCopies.set(key, structuredClone(copy));
  return copy;
};

export const saveTemplate = async (loaded: LoadedTemplate) => {
  localCopies.set(loaded.template.id, structuredClone(loaded));
  return structuredClone(loaded);
};

export const canonicalSystemTemplateKeys = { initial: "system_initial_v2", follow_up: "system_follow_up_v1" } as const;
