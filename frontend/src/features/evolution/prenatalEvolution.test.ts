import { describe, expect, it } from "vitest";
import { prenatalTrendLayout, rateStartDay } from "@/src/features/consultations/prenatalChartGeometry";
import type { PrenatalMeasurements, PrenatalRecord } from "@/src/services/prenatalMeasurements";
import { availablePrenatalCharts, buildPrenatalEvolution, prenatalExportLines, prenatalTrendObservations, signedKg } from "./prenatalEvolution";

const patient = { birth_date: "1990-05-10", height_cm: 165 };
const current: PrenatalRecord = {
  consultation_id: "current", pregnancy_id: "current-pregnancy", date: "2026-10-10", weight: 69, height: 165,
  gestation_days: 103, pregnancy_type: "single", pre_pregnancy_weight: 66, activity: "low_active",
  weight_source: "documented", edema: null, previous_weight: null, previous_date: null,
};
const early: PrenatalRecord = {
  ...current, consultation_id: "early", date: "2026-09-03", gestation_days: 66, weight: 67,
};
const data: PrenatalMeasurements = {
  records: [current, early, { ...early, consultation_id: "prior", pregnancy_id: "prior-pregnancy", weight: 79 }],
  measurements: {},
  weekly_weights: [
    { pregnancy_id: current.pregnancy_id, gestation_days: 28, days_known: false, weight: 66.8 },
    { pregnancy_id: current.pregnancy_id, gestation_days: 35, days_known: true, weight: 67.2 },
    { pregnancy_id: "prior-pregnancy", gestation_days: 21, days_known: true, weight: 80 },
  ],
};

describe("saved prenatal evolution", () => {
  it("uses the first registered week and the pre-pregnancy BMI, including weeks added after a consultation", () => {
    const evolution = buildPrenatalEvolution(data, patient)!;
    expect(evolution.gain).toMatchObject({ gain: 3, weekLabel: "Semana 14 + 5 días", category: "Normopeso", position: "above" });
    const trend = evolution.trend!;
    expect(trend.points.map(point => [point.days, point.weight])).toEqual([[28, 66.8], [35, 67.2], [66, 67], [103, 69]]);
    expect(trend.rate).toEqual([0.35, 0.5]);
    const observations = prenatalTrendObservations(trend.points, trend.baseline);
    const plot = prenatalTrendLayout(observations, trend.rate, true, 640, 264, signedKg);
    expect(plot.band.map(({ start, end }) => [start, end])).toEqual([[28, rateStartDay], [rateStartDay, 280]]);
    expect(plot.labels.map(label => label.text)).toContain("+3.0 kg");
  });

  it("retains only the source pregnancy and weights at or before the exported visit", () => {
    const evolution = buildPrenatalEvolution(data, patient, early.consultation_id)!;
    expect(evolution.trend?.points.map(point => point.days)).toEqual([28, 35, 66]);
    expect(evolution.gain?.weekLabel).toBe("Semana 9 + 3 días");
    const txt = prenatalExportLines({ evolution, ids: ["prenatal-trend"] }).join("\n");
    expect(txt).toContain("Semana 4 · días sin registrar · Peso 66.80 kg · Ganancia +0.8 kg");
    expect(txt).toContain("Referencia IOM 2009");
    expect(txt).not.toContain("Ganancia de peso acumulada");
  });

  it("keeps the saved trajectory available when the latest prenatal visit is missing its current weight", () => {
    const evolution = buildPrenatalEvolution({
      ...data, records: [{ ...current, weight: null }, early],
    }, patient);
    expect(availablePrenatalCharts(evolution).map(chart => chart.id)).toEqual(["prenatal-trend"]);
    expect(evolution?.trend?.points.map(point => point.days)).toEqual([28, 35, 66]);
  });
});
