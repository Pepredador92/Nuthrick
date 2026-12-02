export const planExportSectionLabels = {
  diagnosis: 'Diagnóstico nutricional',
  objectives: 'Objetivos acordados',
  strategies: 'Estrategias acordadas',
  instructions: 'Indicaciones para el paciente',
  supplements: 'Suplementación',
  meals: 'Prescripción y dietas',
  shopping: 'Carrito del súper',
} as const;

export type PlanExportSection = keyof typeof planExportSectionLabels;

export function readPlanExportSections(value: unknown): PlanExportSection[] {
  if (!Array.isArray(value) || value.length > Object.keys(planExportSectionLabels).length ||
    new Set(value).size !== value.length ||
    !value.every(section => typeof section === 'string' && Object.hasOwn(planExportSectionLabels, section))) {
    throw new Error('invalid_input');
  }
  return value as PlanExportSection[];
}
