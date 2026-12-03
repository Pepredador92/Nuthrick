import type { PortalPlan } from './portal-plan.ts';

export const publishedPlanTextLimit = 12_000;
export type PublishedPlanEdits = { days: Record<string, string>; instructions: string };
export type PublishedPlanEditor = {
  days: { name: string; text: string }[];
  instructions: string;
  hasShoppingList: boolean;
};

export function readPublishedPlanEdits(input: Record<string, unknown>): PublishedPlanEdits {
  const { days, instructions } = input;
  if (!days || typeof days !== 'object' || Array.isArray(days) ||
    typeof instructions !== 'string' || instructions.length > publishedPlanTextLimit) {
    throw new Error('invalid_input');
  }
  // deno-lint-ignore no-control-regex -- reject control characters except line breaks and tabs.
  const valid = (value: string) => !/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/.test(value);
  const entries = Object.entries(days);
  if (!valid(instructions) || entries.some(([index, value]) =>
    !/^[0-6]$/.test(index) || typeof value !== 'string' || !value.trim() ||
    value.length > publishedPlanTextLimit || !valid(value))) throw new Error('invalid_input');
  const edits = { days: Object.fromEntries(entries), instructions };
  if (new TextEncoder().encode(JSON.stringify(edits)).length > 110_000) throw new Error('invalid_input');
  return edits;
}

const quantity = new Intl.NumberFormat('es-MX', { maximumFractionDigits: 3 });

export function editablePlanDays(plan: PortalPlan): PublishedPlanEditor['days'] {
  return plan.days.map(day => ({
    name: day.name,
    text: day.text ?? day.meals.map(meal => {
      const ingredients = meal.ingredients.map(item => `• ${quantity.format(item.amount)} ${item.unit} de ${item.name}`);
      const alternatives = meal.ingredients.filter(item => item.alternatives.length).map(item =>
        `${item.name}: ${item.alternatives.map(alt => `${quantity.format(alt.amount)} ${alt.unit} de ${alt.name}`).join(' o ')}.`);
      return [
        [meal.name, meal.time].filter(Boolean).join(' · '),
        meal.title,
        ...ingredients,
        ...(meal.instructions.length ? [`Preparación: ${meal.instructions.join('\n')}`] : []),
        ...(alternatives.length ? ['Sustituciones: Elige una alternativa por porción.', ...alternatives] : []),
      ].join('\n');
    }).join('\n\n'),
  }));
}

export function planClinicalReference(raw: Record<string, unknown>, publication: string): string {
  const reference = (raw.history_edit as Record<string, unknown> | undefined)?.clinical_reference_at;
  return typeof reference === 'string' && Date.parse(reference) <= Date.parse(publication) ? reference : publication;
}
