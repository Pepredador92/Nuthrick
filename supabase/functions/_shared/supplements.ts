// Shared arithmetic and validation for editor, publication and patient projection.
export type SupplementNutrition = { energy_kcal: number; carbohydrate_g: number; protein_g: number; fat_g: number };
export type SupplementProduct = SupplementNutrition & {
  id: string; name: string; brand: string; presentation: string; serving_label: string;
  serving_grams: number | null; scoops_per_serving: number | null;
  serving_unit?: 'tableta' | 'cápsula' | 'sobre';
  nutrition_status?: 'none' | 'unverified';
  known_nutrients?: (keyof SupplementNutrition)[];
  source_url: string | null; label_url: string | null; verified_at: string | null;
};
export type SupplementDirections = { schedule: string; duration: string; notes: string };
export type SupplementItem = { id: string; product: SupplementProduct; quantity: number; unit: 'serving' | 'scoop' | 'g'; instructions: string; directions?: SupplementDirections };
export type SupplementCatalogItem = SupplementProduct & { owner_id: string | null; active: boolean };
export const nutritionKeys = ['energy_kcal','carbohydrate_g','protein_g','fat_g'] as const;
export const zeroNutrition = (): SupplementNutrition => ({energy_kcal:0,carbohydrate_g:0,protein_g:0,fat_g:0});
const finite = (v: unknown, positive = false): v is number => typeof v === 'number' && Number.isFinite(v) && (positive ? v > 0 : v >= 0) && v <= 100000;
const nonempty = (v: unknown, max: number) => typeof v === 'string' && v.trim().length > 0 && v.length <= max;
const nullableNumber = (v: unknown) => v === null || finite(v, true);
const optionalText = (v: unknown, max: number) => v === null || typeof v === 'string' && v.length <= max;
export function isSupplementProduct(value: unknown): value is SupplementProduct {
  if (!value || typeof value !== 'object') return false;
  const p = value as SupplementProduct;
  return nonempty(p.id,100) && nonempty(p.name,180) && typeof p.brand === 'string' && p.brand.length <= 120
    && typeof p.presentation === 'string' && p.presentation.length <= 120 && nonempty(p.serving_label,180)
    && nullableNumber(p.serving_grams) && nullableNumber(p.scoops_per_serving)
    && (p.serving_unit === undefined || ['tableta', 'cápsula', 'sobre'].includes(p.serving_unit))
    && (p.nutrition_status === undefined || p.nutrition_status === 'unverified' ||
      p.nutrition_status === 'none' && nutritionKeys.every(k => p[k] === 0))
    && (p.known_nutrients === undefined || p.nutrition_status === 'unverified' && Array.isArray(p.known_nutrients)
      && p.known_nutrients.length <= nutritionKeys.length && p.known_nutrients.every(k => nutritionKeys.includes(k))
      && nutritionKeys.every(k => p.known_nutrients!.includes(k) || p[k] === 0))
    && optionalText(p.source_url,2000) && optionalText(p.label_url,2000) && optionalText(p.verified_at,50)
    && nutritionKeys.every(k => finite(p[k]));
}
export function isSupplementList(value: unknown): value is SupplementItem[] {
  if (!Array.isArray(value) || value.length > 30) return false;
  const ids = new Set<string>();
  return value.every((v: SupplementItem) => {
    if (!v || !nonempty(v.id,100) || ids.has(v.id) || !isSupplementProduct(v.product) || !finite(v.quantity,true)
      || !['serving','scoop','g'].includes(v.unit) || typeof v.instructions !== 'string' || v.instructions.length > 1500
      || v.directions !== undefined && (!v.directions || !nonempty(v.directions.schedule,230)
        || !nonempty(v.directions.duration,230) || typeof v.directions.notes !== 'string' || v.directions.notes.length > 600)
      || v.unit === 'g' && !v.product.serving_grams || v.unit === 'scoop' && !v.product.scoops_per_serving) return false;
    ids.add(v.id); return true;
  });
}
export const roundNutrition = (value: number) => Math.round((value + Number.EPSILON) * 1e6) / 1e6;
export function supplementServings(item: SupplementItem) {
  return item.unit === 'g' ? item.quantity / item.product.serving_grams! : item.unit === 'scoop' ? item.quantity / item.product.scoops_per_serving! : item.quantity;
}
export function supplementTotals(items: SupplementItem[] = []): SupplementNutrition {
  if (!isSupplementList(items)) throw new Error('La suplementación contiene cantidades o etiquetas inválidas.');
  const total = zeroNutrition();
  for (const item of items) for (const k of nutritionKeys) total[k] += item.product[k] * supplementServings(item);
  for (const k of nutritionKeys) total[k] = roundNutrition(total[k]);
  return total;
}
export function splitSupplementTargets(daily: SupplementNutrition, items: SupplementItem[] = []) {
  const supplements = supplementTotals(items), food = zeroNutrition(), excess = zeroNutrition();
  for (const k of nutritionKeys) {
    food[k] = supplements[k] === 0 ? daily[k] : roundNutrition(Math.max(0, daily[k] - supplements[k]));
    excess[k] = roundNutrition(Math.max(0, supplements[k] - daily[k]));
  }
  return { daily, supplements, food, excess };
}
function dailySupplementQuantity(item: SupplementItem) {
  const amount = item.quantity.toLocaleString('es-MX',{maximumFractionDigits:3});
  if (item.unit === 'g') return `${amount} g al día`;
  if (item.unit === 'scoop') return `${amount} medida${item.quantity === 1 ? '' : 's'} del producto al día${item.product.serving_grams ? ` (${roundNutrition(supplementServings(item)*item.product.serving_grams)} g)` : ''}`;
  if (item.product.serving_unit) return `${amount} ${item.product.serving_unit}${item.quantity === 1 ? '' : 's'} al día`;
  return `${amount} ${item.quantity === 1 ? 'porción' : 'porciones'} al día`;
}

export function supplementQuantityLabel(item: SupplementItem) {
  const daily = dailySupplementQuantity(item);
  return item.unit === 'serving' && !item.product.serving_unit
    ? `${daily} · Porción de referencia: ${item.product.serving_label}` : daily;
}

export function formatSupplementDirections(item: SupplementItem, directions: SupplementDirections) {
  return [
    supplementQuantityLabel(item) + '.',
    'Cuándo tomarlo: ' + directions.schedule,
    'Duración o revisión: ' + directions.duration,
    directions.notes,
  ].filter(Boolean).join('\n');
}

const asSentence = (text: string) => /[.!?…]$/.test(text) ? text : `${text}.`;

// Only join phrases that read as part of a sentence. Keep custom instructions in their own words.
function inlineDirection(text: string, connector: RegExp) {
  const clause = text.replace(/(?<!\b[ap]\.\s*m)\.$/i, '');
  if (!connector.test(clause) || /[.!?;\r\n]/.test(clause.replace(/\b[ap]\.\s*m\./gi, ''))) return '';
  return clause[0].toLocaleLowerCase('es-MX') + clause.slice(1);
}

export function supplementDocumentDirections(item: SupplementItem) {
  const daily = dailySupplementQuantity(item);
  const dose = item.quantity === 1 && item.unit !== 'g'
    ? daily.replace(/^1 /, item.unit === 'serving' && item.product.serving_unit === 'sobre' ? 'un ' : 'una ')
    : daily;
  const timingConnector = /^(?:a|al|antes|cada|con|despu[eé]s|en|entre|por|repartid[oa])\b/i;
  const servingNote = item.unit === 'serving' && !item.product.serving_unit
    ? asSentence(`Una porción equivale a ${item.product.serving_label}`) : '';
  if (!item.directions) {
    const saved = item.instructions.trim();
    const text = ` ${saved.toLocaleLowerCase('es-MX')}`;
    if (text.includes(` ${daily.toLocaleLowerCase('es-MX')}`) || text.includes(` ${dose.toLocaleLowerCase('es-MX')}`)) return saved;
    const timing = inlineDirection(saved, timingConnector);
    return [asSentence(`Toma ${dose}${timing ? ` ${timing}` : ''}`), timing ? '' : saved, servingNote].filter(Boolean).join(' ');
  }
  const { schedule, duration, notes } = item.directions;
  const timing = inlineDirection(schedule.trim(), timingConnector);
  const period = duration.trim();
  const end = inlineDirection(
    /^\d+\s+(?:d[ií]as?|semanas?|mes(?:es)?|años?)\b/i.test(period) ? `durante ${period}` : period,
    /^(?:durante|hasta|por)\b/i,
  );
  const intake = asSentence([`Toma ${dose}`, timing, end].filter(Boolean).join(' '));
  return [intake, timing ? '' : asSentence(schedule.trim()), end ? '' : asSentence(period), servingNote, notes.trim()].filter(Boolean).join(' ');
}

export type PatientSupplement = {name:string;brand:string;presentation:string;quantity:string;instructions:string};
export function patientSupplements(
  value: unknown,
  instructionsFor = (item: SupplementItem) => item.directions ? formatSupplementDirections(item, item.directions) : item.instructions,
): PatientSupplement[] {
  if (value === undefined) return [];
  if (!isSupplementList(value)) throw new Error('invalid_plan');
  return value.map(item=>({name:item.product.name,brand:item.product.brand,presentation:item.product.presentation,quantity:supplementQuantityLabel(item),
    instructions:instructionsFor(item)}));
}

export function supplementDocumentFields(item: PatientSupplement) {
  const presentation = item.presentation.trim();
  const brand = item.brand.trim();
  return [
    ...(presentation ? [{ label: 'Presentación del producto', value: [presentation, brand].filter(Boolean).join(' · ') }]
      : brand ? [{ label: 'Marca', value: brand }] : []),
    ...(item.instructions ? [{ label: 'Cómo tomarlo', value: item.instructions }] : []),
  ];
}
