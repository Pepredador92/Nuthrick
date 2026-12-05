import { describe, expect, it } from "vitest";
import { bodyCompositionSeries, compositionLoss } from "./bodyComposition";
import type { LongitudinalSeries } from "./longitudinal";

function compartment(part: "fat_mass" | "fat_free_mass", values: number[], version = "2"): LongitudinalSeries {
  const calculation_code = part + "_jp7_siri";
  return {
    id: calculation_code, label: part, concept: part, conceptCode: part, unit: "kg", category: "calculations",
    sourceType: "calculation", method: "JP7 + Siri", provenance: null, graphable: true,
    points: values.map((raw_value, index) => ({
      consultation_id: String(index), consultation_date: `2026-10-0${index + 1}T12:00:00Z`,
      raw_value, display_value: String(raw_value), unit: "kg", source_reference: { calculation_code, method_version: version },
    })),
  };
}

describe("composición del cambio de peso", () => {
  it("acumula ambas pérdidas desde la primera consulta comparable", () => {
    const [fat, lean] = bodyCompositionSeries([compartment("fat_mass", [40, 35, 32.5]), compartment("fat_free_mass", [60, 59, 57.5])]);
    expect(fat.points.map(point => point.raw_value)).toEqual([0, 5, 7.5]);
    expect(lean.points.map(point => point.raw_value)).toEqual([0, 1, 2.5]);
    expect(compositionLoss(fat.points.at(-1))).toEqual({ fatKg: 7.5, leanKg: 2.5, total: 10, split: true });
  });
  it("no mezcla versiones ni divide el cambio en porcentajes cuando un compartimento sube", () => {
    const fat = compartment("fat_mass", [40, 35]);
    expect(bodyCompositionSeries([fat, compartment("fat_free_mass", [60, 62], "1")])).toEqual([]);
    const [series] = bodyCompositionSeries([fat, compartment("fat_free_mass", [60, 62])]);
    expect(compositionLoss(series.points[1])).toMatchObject({ fatKg: 5, leanKg: -2, split: false });
  });
});
