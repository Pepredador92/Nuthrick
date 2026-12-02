import { fireEvent, render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Consultation, Patient } from "@/src/types/domain";
import type { PrenatalContext, PrenatalRecord } from "@/src/services/prenatalMeasurements";
import { evaluatePrenatalMeasurements, expectedGain, extractPrenatalInterview, gestationalAge, maxReferenceGestation } from "@/src/features/consultations/prenatalMeasurements";
import { PrenatalMeasurements } from "./PrenatalMeasurements";

const api = vi.hoisted(() => ({ load: vi.fn(), save: vi.fn() }));
vi.mock("@/src/services/prenatalMeasurements", () => ({
  loadPrenatalMeasurements: api.load,
  savePrenatalMeasurements: api.save,
}));

const consultation = { id: "current" } as Consultation;
const patient = { birth_date: "1998-01-01", height_cm: 160 } as Patient;
const initialContext: PrenatalContext = {
  gestation_days: 98, pregnancy_type: "single", pre_pregnancy_weight: 60,
  weight_source: "documented", activity: "low_active", edema: null, previous_weight: null, previous_date: null,
};
const first: PrenatalRecord = {
  ...initialContext, consultation_id: "first", date: "2026-10-30", pregnancy_id: "pregnancy", weight: 62, height: 160,
};
const another: PrenatalRecord = { ...first, consultation_id: "other", pregnancy_id: "other-pregnancy", date: "2026-11-12", gestation_days: 112, weight: 90 };

const renderWorkspace = (answers: Record<string, unknown> = {}) => render(<PrenatalMeasurements
  consultation={consultation} patient={patient} answers={answers} clinicalDate="2026-11-27" optionalFields={["previous_weight", "arm"]}
  beforeSave={async () => true} onPendingChange={vi.fn()} openInterview={vi.fn()} />);
const write = (label: string, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
const chart = (name: string) => within(screen.getByRole("heading", { name }).closest("section")!);
const bandStart = (withinChart: HTMLElement) => Number(withinChart.querySelector(".prenatal-band")?.getAttribute("d")?.split(" ")[1]);
const pointX = (marker: HTMLElement) => Number(marker.querySelector(".prenatal-point")?.getAttribute("cx"));

describe("prenatal measurement evaluation", () => {
  const example = { age: 28, height: 160, preWeight: 60, weight: 62, days: 98, type: "single", activity: "low_active" } as const;
  it("reproduces the references in the example and keeps the equations scoped", () => {
    const result = evaluatePrenatalMeasurements(example);
    expect(result.bmi).toBeCloseTo(23.44, 2);
    expect(result.gain).toBe(2);
    expect(result.range).toEqual([0.85, 2.5]);
    expect(result.position).toBe("inside");
    expect(result.energy).toBeCloseTo(2513.67);
    expect(evaluatePrenatalMeasurements({ ...example, preWeight: null })).toMatchObject({ bmi: null, gain: null, energy: null });
    expect(evaluatePrenatalMeasurements({ ...example, type: "multiple" })).toMatchObject({ gain: 2, range: null, energy: null });
    expect(evaluatePrenatalMeasurements({ ...example, age: 17 })).toMatchObject({ reference: null, energy: null });
    expect(evaluatePrenatalMeasurements({ ...example, days: 13 * 7 + 6 }).energy).toBeNull();
    expect(evaluatePrenatalMeasurements({ ...example, weight: 58 }).position).toBe("below");
    expect(gestationalAge(18, 2)).toBe(128);
    expect(gestationalAge(18, 8)).toBeNull();
  });

  it("treats the first prenatal control as an estimate and ignores hidden weight answers", () => {
    expect(extractPrenatalInterview({ prenatal_weight_kg: 60, prenatal_weight_source: "Registrado en el primer control prenatal" }))
      .toMatchObject({ source: "estimated", preWeight: 60 });
    expect(extractPrenatalInterview({ prenatal_weight_kg: 60, prenatal_weight_source: "Por confirmar", prenatal_type: "Por confirmar" }))
      .toMatchObject({ source: null, preWeight: null, typePending: true });
  });

  it.each([
    [44, "Bajo peso", [12.5, 18], [0.44, 0.58]],
    [60, "Normopeso", [11.5, 16], [0.35, 0.5]],
    [72, "Sobrepeso", [7, 11.5], [0.23, 0.33]],
    [82, "Obesidad", [5, 9], [0.17, 0.27]],
  ] as const)("uses the pregestational BMI and the applicable weekly rates for %s kg", (preWeight, label, total, rate) => {
    const input = { ...example, preWeight, weight: preWeight + 4 };
    for (const week of [4, 9]) {
      const early = evaluatePrenatalMeasurements({ ...input, days: week * 7 });
      expect(early).toMatchObject({ gain: 4, position: null, reference: { label, total, rate } });
      expect(early.range?.[0]).toBeCloseTo(0.5 * week / 13);
      expect(early.range?.[1]).toBeCloseTo(2 * week / 13);
    }
    expect(expectedGain(91, rate)).toEqual([0.5, 2]);
    const later = evaluatePrenatalMeasurements({ ...input, days: 112 });
    expect(later.range?.[0]).toBeCloseTo(0.5 + 3 * rate[0]);
    expect(later.range?.[1]).toBeCloseTo(2 + 3 * rate[1]);
    expect(expectedGain(maxReferenceGestation + 1, rate)).toBeNull();
  });
});

describe("private prenatal workspace", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    api.load.mockResolvedValue({ records: [], measurements: {} });
  });

  it("reuses interview answers and saves the first measurement and its context", async () => {
    api.save.mockResolvedValue({
      records: [{ ...first, consultation_id: consultation.id, date: "2026-11-27" }],
      measurements: { weight: 62, height: 160 },
    });
    renderWorkspace({
      prenatal_weeks: 14, prenatal_days: 0, prenatal_type: "Único",
      prenatal_weight_source: "Medido antes del embarazo", prenatal_weight_kg: 60,
    });
    expect(await screen.findByRole("heading", { name: "Mediciones prenatales" })).toBeVisible();
    expect(screen.getByLabelText("Semanas de gestación")).toHaveAttribute("readonly");
    expect(screen.getByLabelText("Peso pregestacional (kg)")).toHaveValue("60");
    write("Peso actual (kg)", "62");
    write("Actividad física habitual", "low_active");
    expect(screen.getByText("Dentro del intervalo orientativo")).toBeVisible();
    expect(screen.getByText("2,514 kcal/día")).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "Guardar mediciones" }));
    expect(await screen.findByText("Mediciones prenatales guardadas.")).toBeVisible();
    expect(api.save).toHaveBeenCalledWith("current", null, initialContext, { weight: 62, height: 160 });
  });

  it("uses history only from the chosen pregnancy and calculates the rate between visits", async () => {
    api.load.mockResolvedValue({ records: [another, first], measurements: { weight: 63.6 } });
    const { container } = renderWorkspace();
    const episode = await screen.findByLabelText("Embarazo al que corresponde la medición");
    expect(episode).toHaveValue("");
    fireEvent.change(episode, { target: { value: "pregnancy" } });
    write("Semanas de gestación", "18");
    expect(screen.getByLabelText("Peso pregestacional (kg)")).toHaveValue("60");
    expect(screen.getByText("400 g/semana")).toBeVisible();
    const data = within(screen.getByRole("table", { hidden: true }));
    expect(data.getByText("+2.0 kg")).toBeInTheDocument();
    expect(data.getByText("+3.6 kg")).toBeInTheDocument();
    expect(container.querySelectorAll(".prenatal-point")).toHaveLength(2);
  });

  it("plots retrospectively captured weights by gestational age, with readable labels and the reference start", async () => {
    const visit = { ...first, consultation_id: consultation.id, date: "2026-11-27", gestation_days: 96, weight: 64 };
    api.load.mockResolvedValue({ records: [visit], measurements: { weight: 64 }, weekly_weights: [
      { pregnancy_id: visit.pregnancy_id, gestation_days: 35, days_known: false, weight: 65 },
      { pregnancy_id: visit.pregnancy_id, gestation_days: 28, days_known: false, weight: 65.7 },
    ] });
    const { container } = renderWorkspace();
    await screen.findByRole("heading", { name: "Seguimiento de ganancia gestacional" });
    const history = chart("Seguimiento de ganancia gestacional");
    expect(history.getAllByRole("button", { name: /^Semana/ }).map(button => button.getAttribute("aria-label"))).toEqual([
      expect.stringContaining("Semana 4 · días sin registrar · +5.7 kg"),
      expect.stringContaining("Semana 5 · días sin registrar · +5.0 kg"),
      expect.stringContaining("Semana 13 + 5 días · +4.0 kg"),
    ]);
    expect(Array.from(container.querySelectorAll(".prenatal-point-label")).map(label => label.textContent)).toEqual([
      "+4.0 kg", "+5.7 kg", "+5.0 kg",
    ]);
    expect(container.querySelector(".prenatal-reference-tick")).toHaveTextContent("13");
    const historySection = screen.getByRole("region", { name: "Seguimiento de ganancia gestacional" });
    const firstMarker = history.getByRole("button", { name: /^Semana 4/ });
    expect(historySection.querySelector(".prenatal-band")).toHaveAttribute("data-estimated", "true");
    expect(bandStart(historySection)).toBe(pointX(firstMarker));
    expect(Array.from(container.querySelectorAll(".prenatal-week-tick")).map(tick => tick.textContent)).toEqual(expect.arrayContaining(["4", "5", "13"]));
    expect(history.queryByText("40", { exact: true })).not.toBeInTheDocument();
    fireEvent.click(history.getByRole("button", { name: "Ver hasta la semana 40" }));
    expect(history.getByText("40", { exact: true })).toBeInTheDocument();
    expect(bandStart(historySection)).toBe(pointX(firstMarker));
    fireEvent.keyDown(history.getByRole("button", { name: /^Semana 13/ }), { key: "Enter" });
    expect(history.getByRole("status")).toHaveTextContent("Peso 64.00 kg");
  });

  it("shows later measurements of the same pregnancy and draws arm history independently of weight", async () => {
    const visit = { ...first, consultation_id: consultation.id, date: "2026-11-27", gestation_days: 112, weight: 64 };
    const later = { ...first, consultation_id: "later", date: "2026-12-25", gestation_days: 140, weight: 65, arm_circumference: 31.1 };
    api.load.mockResolvedValue({ records: [later, visit, { ...another, arm_circumference: 55 }],
      measurements: { weight: 64 }, weekly_weights: [
        { pregnancy_id: visit.pregnancy_id, gestation_days: 126, days_known: true, weight: 64.5 },
      ] });
    renderWorkspace();
    await screen.findByRole("heading", { name: "Seguimiento de ganancia gestacional" });
    const weightHistory = screen.getByRole("region", { name: "Seguimiento de ganancia gestacional" });
    expect(bandStart(weightHistory)).toBe(pointX(within(weightHistory).getByRole("button", { name: /^Semana 16/ })));
    expect(weightHistory.querySelector(".prenatal-band")).not.toHaveAttribute("data-estimated");
    expect(screen.queryByRole("heading", { name: "Circunferencia del brazo relajado" })).not.toBeInTheDocument();
    expect(chart("Seguimiento de ganancia gestacional").getByRole("button", { name: /^Semana 18.*\+4\.5 kg/ })).toBeInTheDocument();
    expect(chart("Seguimiento de ganancia gestacional").getByRole("button", { name: /^Semana 20.*\+5\.0 kg/ })).toBeInTheDocument();
    write("Circunferencia media del brazo (cm)", "31.8");
    const arm = chart("Circunferencia del brazo relajado");
    expect(arm.getByRole("button", { name: /^Semana 16.*31\.8 cm/ })).toBeVisible();
    expect(arm.getByRole("button", { name: /^Semana 20.*31\.1 cm/ })).toBeVisible();
    expect(arm.queryByText(/55 cm|Intervalo orientativo/)).not.toBeInTheDocument();
  });

  it("explains the missing data under each chart and clears the notices when the data is entered", async () => {
    renderWorkspace();
    await screen.findByRole("heading", { name: "Mediciones prenatales" });
    const gain = () => chart("Ganancia de peso acumulada");
    const history = () => chart("Seguimiento de ganancia gestacional");
    write("Peso actual (kg)", "62");
    expect(gain().getByText("Registra el peso pregestacional para calcular la ganancia.")).toBeVisible();
    write("Peso pregestacional (kg)", "60");
    expect(history().getByText("Registra la edad gestacional para ubicar este peso en la gráfica.")).toBeVisible();
    expect(gain().getByText("Confirma el tipo de embarazo para mostrar el intervalo orientativo.")).toBeVisible();
    write("Tipo de embarazo", "single");
    expect(gain().getByText("Registra la edad gestacional para mostrar el intervalo orientativo de esta consulta.")).toBeVisible();
    write("Semanas de gestación", "14");
    expect(gain().getByText("Dentro del intervalo orientativo")).toBeVisible();
    expect(history().getByText("Evolución de la paciente")).toBeVisible();
    expect(history().queryByText(/Registra la edad gestacional/)).not.toBeInTheDocument();
    expect(gain().queryByText(/Confirma el tipo de embarazo/)).not.toBeInTheDocument();
  });

  it("keeps the observed gain and explains why the reference is unavailable for multiple pregnancies", async () => {
    renderWorkspace({ prenatal_type: "Múltiple", prenatal_weeks: 14 });
    await screen.findByRole("heading", { name: "Mediciones prenatales" });
    write("Peso actual (kg)", "62");
    write("Peso pregestacional (kg)", "60");
    const gain = chart("Ganancia de peso acumulada");
    const history = chart("Seguimiento de ganancia gestacional");
    const restriction = "El intervalo orientativo de este espacio corresponde a embarazos únicos.";
    expect(gain.getByText("+2.0 kg")).toBeVisible();
    expect(gain.getByText(restriction)).toBeVisible();
    expect(history.getByText(restriction)).toBeVisible();
    expect(history.getByText("Evolución de la paciente")).toBeVisible();
    expect(history.queryByText("Intervalo orientativo")).not.toBeInTheDocument();
  });

  it("shows the first-trimester estimate in the gain card and chart", async () => {
    renderWorkspace({ prenatal_type: "Único", prenatal_weeks: 12 });
    await screen.findByRole("heading", { name: "Mediciones prenatales" });
    write("Peso actual (kg)", "62");
    write("Peso pregestacional (kg)", "60");
    const gain = chart("Ganancia de peso acumulada");
    expect(gain.getByText("0.46 a 1.85 kg")).toBeVisible();
    expect(gain.getByText("Estimación del primer trimestre.")).toBeVisible();
    expect(gain.queryByText("Por encima del intervalo orientativo")).not.toBeInTheDocument();
    expect(chart("Seguimiento de ganancia gestacional").getByText("Evolución de la paciente")).toBeVisible();
  });

  it("saves an incomplete visit and preserves a previously dated weight", async () => {
    const legacy = { ...first, consultation_id: consultation.id, date: "2026-11-27", previous_weight: 61, previous_date: "2026-11-10" };
    api.load.mockResolvedValue({ records: [legacy], measurements: {} });
    api.save.mockResolvedValue({ records: [], measurements: { weight: 62 } });
    renderWorkspace();
    await screen.findByRole("heading", { name: "Mediciones prenatales" });
    write("Peso actual (kg)", "62");
    expect(screen.queryByLabelText("Fecha del peso anterior")).not.toBeInTheDocument();
    expect(chart("Seguimiento de ganancia gestacional").getByText("61.00 kg")).toBeInTheDocument();
    write("Actividad física habitual", "");
    fireEvent.click(screen.getByRole("button", { name: "Guardar mediciones" }));
    await screen.findByText("Mediciones prenatales guardadas.");
    expect(api.save).toHaveBeenCalledWith("current", "pregnancy",
      expect.objectContaining({ activity: null, previous_weight: 61, previous_date: "2026-11-10" }), { weight: 62, height: 160 });
  });

  it("adds, edits and removes weights by gestational week, and saves the chart history", async () => {
    const visit = { ...first, consultation_id: consultation.id, date: "2026-11-27", gestation_days: 98 };
    const existing = { gestation_days: 77, days_known: true, weight: 61 };
    const unrelated = { ...existing, pregnancy_id: another.pregnancy_id, weight: 91 };
    const data = { records: [visit, another], measurements: { weight: 62, height: 160 } };
    api.load.mockResolvedValue({ ...data, weekly_weights: [{ ...existing, pregnancy_id: visit.pregnancy_id }, unrelated] });
    api.save.mockImplementation(async (_visit, _pregnancy, _context, _values, weights) => ({
      ...data, weekly_weights: weights.next.map((point: typeof existing) => ({ ...point, pregnancy_id: visit.pregnancy_id })),
    }));
    renderWorkspace();
    const panel = await screen.findByRole("region", { name: "Pesos por semana de gestación" });
    const click = (name: string) => fireEvent.click(within(panel).getByRole("button", { name }));
    expect(panel).not.toHaveTextContent("91 kg");

    click("Agregar peso");
    write("Semana del registro", "15");
    write("Peso del registro (kg)", "61,4");
    click("Agregar al registro");
    expect(within(panel).getByRole("alert")).toHaveTextContent("ya haya transcurrido");
    write("Semana del registro", "9");
    click("Agregar al registro");
    expect(chart("Seguimiento de ganancia gestacional").getByText("61.40 kg")).toBeInTheDocument();
    expect(screen.getByText("333 g/semana")).toBeVisible();
    const history = screen.getByRole("region", { name: "Seguimiento de ganancia gestacional" });
    expect(bandStart(history)).toBe(pointX(within(history).getByRole("button", { name: /^Semana 9/ })));

    click("Editar peso de Semana 9 · días sin registrar");
    write("Semana del registro", "12");
    write("Días del registro (opcional)", "2");
    write("Peso del registro (kg)", "61.5");
    click("Aplicar cambios");
    expect(chart("Seguimiento de ganancia gestacional").getByText("Semana 12 + 2 días")).toBeInTheDocument();
    click("Quitar peso de Semana 11");
    click("Sí, quitar");
    expect(chart("Seguimiento de ganancia gestacional").queryByText("61.00 kg")).not.toBeInTheDocument();
    expect(chart("Ganancia de peso acumulada").getByText("+2.0 kg")).toBeVisible();

    click("Guardar cambios de peso");
    await screen.findByText("Mediciones prenatales guardadas.");
    expect(api.save).toHaveBeenCalledWith("current", "pregnancy", initialContext, data.measurements, {
      expected: [existing], next: [{ gestation_days: 86, days_known: true, weight: 61.5 }],
    });
    expect(within(panel).getByRole("button", { name: "Editar peso de Semana 12 + 2 días" })).toBeVisible();
  });
});
