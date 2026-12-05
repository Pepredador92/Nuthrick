import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { listAvailableTemplates } from '../../../tests/visual/template-editor-fixtures';
import { measurementProfiles, resolveMeasurementProfile } from './measurementProfiles';

const migration = readFileSync(
  resolve(process.cwd(), '../supabase/migrations/20261205050737_interview_design_catalog.sql'),
  'utf8',
);
const entries = JSON.parse(migration.split('$designs$')[1]) as {
  key: string;
  name: string;
  type: string;
  sections: { title: string; questions: { question_key: string; label: string }[] }[];
}[];

describe('Correspondencia del catálogo de entrevistas', () => {
  it.each(['initial', 'follow_up'])('empareja títulos, preguntas y mediciones para %s', async (type) => {
    const catalog = await listAvailableTemplates(type);
    const seeded = entries.filter(entry => entry.type === type);

    expect(seeded).toHaveLength(8);
    for (const entry of seeded) {
      const preview = catalog.find(item => item.template.template_key === entry.key);
      expect(preview?.template.name, entry.key).toBe(entry.name);
      expect(preview?.sections.map(section => section.title), entry.key).toEqual(entry.sections.map(section => section.title));
      expect(preview?.questions.map(({ question_key, label }) => ({ question_key, label })), entry.key)
        .toEqual(entry.sections.flatMap(section => section.questions.map(({ question_key, label }) => ({ question_key, label }))));
    }

    const paired = catalog.map(({ template }) => resolveMeasurementProfile(template.template_key, template.name))
      .filter(profile => profile !== null);
    expect(paired.sort()).toEqual(Object.keys(measurementProfiles).sort());
  });

  it.each(Object.keys(measurementProfiles))('distingue el inicio del seguimiento para %s', async (profile) => {
    const [initial, followUp] = await Promise.all(['initial', 'follow_up'].map(async type => {
      const catalog = await listAvailableTemplates(type);
      return catalog.find(({ template }) => resolveMeasurementProfile(template.template_key, template.name) === profile);
    }));
    expect(initial?.questions.length).toBeGreaterThan(0);
    expect(followUp?.questions.length).toBeGreaterThan(0);
    expect(initial?.questions.map(question => question.label)).not.toEqual(followUp?.questions.map(question => question.label));
    if (profile === 'pediatric') {
      expect(initial?.questions.some(question => question.question_key === 'main_reason')).toBe(false);
    }
  });
});
