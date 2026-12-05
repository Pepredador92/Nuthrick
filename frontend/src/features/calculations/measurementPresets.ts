import type { CalculationCatalogItem } from "./catalog";

export type MeasurementMethodPreset = "body-fat" | "somatochart";

export function measurementPresetMethods(catalog: readonly CalculationCatalogItem[], preset: MeasurementMethodPreset) {
  return catalog.filter(item => item.status === "implemented" && (
    preset === "body-fat" ? item.definition.resultKey === "body_fat_percentage" : item.code === "somatochart_coordinates"
  ));
}

export function measurementPresetCodes(catalog: readonly CalculationCatalogItem[], code: string): string[] {
  const byCode = new Map(catalog.map(item => [item.code, item]));
  const seen = new Set<string>();
  const codes = new Set<string>(["weight", "height"]);
  const collect = (key: string) => {
    const item = byCode.get(key);
    if (!item || seen.has(key)) return;
    seen.add(key);
    const definition = item.definition;
    for (const input of [...definition.inputs, ...(definition.variants ?? []).flatMap(variant => variant.inputs ?? [])]) {
      if (input.source === "consultation_measurement" && input.measurementCode) codes.add(input.measurementCode);
      if (input.source === "calculation_result" && input.calculationCode) collect(input.calculationCode);
    }
    definition.dependencies.forEach(collect);
  };
  collect(code);
  return [...codes];
}
