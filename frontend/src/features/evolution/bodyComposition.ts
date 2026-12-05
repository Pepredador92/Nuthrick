import type { LongitudinalPoint, LongitudinalSeries } from "./longitudinal";

const fatCodes = new Set(["fat_mass", "fat_mass_device"]);
const leanCodes = new Set(["fat_free_mass", "fat_free_mass_device"]);
export const bodyCompositionCodes = new Set([...fatCodes, ...leanCodes, "body_fat_percentage", "body_fat_percentage_device"]);

function singleComparablePoint(series: LongitudinalSeries, fat: LongitudinalPoint) {
  const matches = series.points.filter(point =>
    point.consultation_id === fat.consultation_id &&
    (series.sourceType !== "bioimpedance_device" || (
      Boolean(fat.source_reference.device_session_id) &&
      point.source_reference.device_session_id === fat.source_reference.device_session_id
    )));
  return matches.length === 1 ? matches[0] : undefined;
}

function compatible(left: LongitudinalSeries, right: LongitudinalSeries) {
  if (left.sourceType !== right.sourceType) return false;
  const fat = left.points[0]?.source_reference;
  const lean = right.points[0]?.source_reference;
  if (!fat || !lean) return false;
  if (left.sourceType === "bioimpedance_device") {
    return Boolean(fat.professional_device_id) && fat.professional_device_id === lean.professional_device_id;
  }
  const method = fat.calculation_code?.replace(/^fat_mass_/, "");
  return Boolean(method && fat.method_version) && method === lean.calculation_code?.replace(/^fat_free_mass_/, "")
    && fat.method_version === lean.method_version;
}

export function bodyCompositionSeries(series: readonly LongitudinalSeries[]): LongitudinalSeries[] {
  const output: LongitudinalSeries[] = [];
  const fats = series.filter(item => fatCodes.has(item.conceptCode ?? "") && item.unit === "kg");
  const leans = series.filter(item => leanCodes.has(item.conceptCode ?? "") && item.unit === "kg");
  for (const fat of fats) {
    const matches = leans.filter(lean => compatible(fat, lean));
    if (matches.length !== 1) continue;
    const [lean] = matches;
    const pairs = [...fat.points].sort((a, b) => a.consultation_date.localeCompare(b.consultation_date)).flatMap(point => {
      const other = singleComparablePoint(lean, point);
      return other && typeof point.raw_value === "number" && typeof other.raw_value === "number"
        && Number.isFinite(point.raw_value) && Number.isFinite(other.raw_value)
        && point.raw_value >= 0 && other.raw_value > 0
        ? [{ point, fat: point.raw_value, lean: other.raw_value }] : [];
    });
    if (pairs.length < 2) continue;
    const [baseline] = pairs;
    const changes = pairs.slice(1).filter(({ point }) => point.consultation_date > baseline.point.consultation_date);
    if (!changes.length) continue;
    const provenance = fat.provenance ?? fat.method ?? fat.label;
    const provenanceLabel = fat.method ?? provenance;
    for (const [part, label] of [["fat", "Masa grasa perdida"], ["lean", "Masa libre de grasa perdida"]] as const) {
      output.push({
        id: `composition:${part}:${fat.id}:${lean.id}`, label: `${label} · ${provenanceLabel}`,
        concept: label, conceptCode: part === "fat" ? "fat_mass_lost" : "fat_free_mass_lost",
        category: "calculations", sourceType: "calculation", graphable: true, unit: "kg",
        method: "Cambio acumulado desde el primer registro comparable", provenance,
        points: [baseline, ...changes].map(entry => {
          const fatLoss = baseline.fat - entry.fat, leanLoss = baseline.lean - entry.lean;
          const value = part === "fat" ? fatLoss : leanLoss;
          return {
            ...entry.point, raw_value: value, unit: "kg",
            display_value: value.toLocaleString("es-MX", { maximumFractionDigits: 2 }),
            interpretation: null,
            source_reference: { baseline_consultation_id: baseline.point.consultation_id, fat_loss_kg: String(fatLoss), lean_loss_kg: String(leanLoss) },
          };
        }),
      });
    }
  }
  return output;
}

export function compositionLoss(point: LongitudinalPoint | undefined) {
  const fat = point?.source_reference.fat_loss_kg;
  const lean = point?.source_reference.lean_loss_kg;
  if (fat == null || lean == null) return null;
  const fatKg = Number(fat), leanKg = Number(lean), total = fatKg + leanKg;
  if (!Number.isFinite(total)) return null;
  return { fatKg, leanKg, total, split: total > 0 && fatKg >= 0 && leanKg >= 0 };
}
