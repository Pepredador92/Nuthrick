import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { useState } from "react";
import type { Consultation, Patient } from "@/src/types/domain";
import { ConsultationMeasurements } from "./ConsultationMeasurements";
import references from "@/src/features/interpretations/references.json";
const interpretationsApi = vi.hoisted(() => ({ load: vi.fn() }));
vi.mock("@/src/services/interpretations", () => ({ loadInterpretationData: interpretationsApi.load }));

const api = vi.hoisted(() => ({ load: vi.fn(), save: vi.fn(), saveWorkspace: vi.fn(), saveFollowup: vi.fn(), savePatientWorkspace: vi.fn() }));
const calculationApi = vi.hoisted(() => ({ load: vi.fn(), save: vi.fn() }));
const bioimpedanceApi = vi.hoisted(() => ({ load: vi.fn(), save: vi.fn() }));
const patientApi = vi.hoisted(() => ({ update: vi.fn() }));
const prenatalApi = vi.hoisted(() => ({ hasSaved: vi.fn(), load: vi.fn(), save: vi.fn(), saveWorkspace: vi.fn() }));
vi.mock("@/src/services/prenatalMeasurements", () => ({
  hasSavedPrenatalMeasurements: prenatalApi.hasSaved,
  loadPrenatalMeasurements: prenatalApi.load,
  savePrenatalMeasurements: prenatalApi.save,
  savePrenatalWorkspace: prenatalApi.saveWorkspace,
}));
vi.mock("@/src/services/patients", () => ({ updatePatient: patientApi.update }));
vi.mock("@/src/services/consultationMeasurements", async () => ({
  loadConsultationMeasurements: api.load,
  saveConsultationMeasurements: api.save,
  saveMeasurementWorkspace: api.saveWorkspace,
  savePatientMeasurementFollowup: api.saveFollowup,
  savePatientMeasurementWorkspace: api.savePatientWorkspace,
}));
vi.mock("@/src/services/consultationCalculations", () => ({
  loadCalculationCatalog: calculationApi.load,
  saveConsultationCalculationResults: calculationApi.save,
}));
vi.mock("@/src/services/bioimpedance", () => ({
  loadConsultationDeviceData: bioimpedanceApi.load,
  saveDeviceMeasurements: bioimpedanceApi.save,
}));

const catalog = [
  { id: "weight", code: "weight", name: "Masa corporal", display_name: "Peso corporal", clinical_name: "Masa corporal", category: "general", subcategory: "general", unit: "kg", data_type: "number", min_value: 0.001, max_value: 1000, decimal_places: 2, description: "Masa corporal medida directamente.", synonyms: ["peso"], display_order: 10, source_kind: "direct", choice_options: [] },
  { id: "height", code: "height", name: "Estatura", display_name: "Estatura", clinical_name: "Estatura", category: "general", subcategory: "general", unit: "cm", data_type: "number", min_value: 0.001, max_value: 300, decimal_places: 1, description: "Estatura medida directamente.", synonyms: ["talla"], display_order: 20, source_kind: "direct", choice_options: [] },
  { id: "waist_circumference", code: "waist_circumference", name: "Circunferencia de cintura", display_name: "Cintura", clinical_name: "Circunferencia de cintura", category: "circumference", subcategory: "circumferences", unit: "cm", data_type: "number", min_value: 0.001, max_value: 400, decimal_places: 1, description: "Circunferencia de cintura.", synonyms: ["brazo"], display_order: 30, source_kind: "direct", choice_options: [] },
  { id: "hip_circumference", code: "hip_circumference", name: "Circunferencia de cadera", display_name: "Cadera", clinical_name: "Circunferencia de cadera", category: "circumference", subcategory: "circumferences", unit: "cm", data_type: "number", min_value: 0.001, max_value: 400, decimal_places: 1, description: "Circunferencia de cadera.", synonyms: [], display_order: 35, source_kind: "direct", choice_options: [] },
  { id: "hemoglobin", code: "hemoglobin", name: "Hemoglobina", display_name: "Hemoglobina", clinical_name: "Hemoglobina", category: "laboratory", subcategory: "complete_blood_count_red", unit: "g/dL", data_type: "number", min_value: 0, max_value: 100, decimal_places: 1, description: "Analito.", synonyms: [], display_order: 40, source_kind: "laboratory_reported", choice_options: [] },
];

const calculations = [
  { code: "bmi", name: "Índice de masa corporal", category: "index", method_version: "1.0.0", status: "implemented", display_order: 10, definition: { catalogVersion: 1, resultKey: "bmi", resultName: "Índice de masa corporal", methodName: "IMC", summary: "Peso y estatura.", unit: "kg/m²", decimalPlaces: 1, inputs: [{ key: "weight", label: "Peso", source: "consultation_measurement", measurementCode: "weight" }, { key: "height", label: "Estatura", source: "patient_record", patientField: "height_cm" }], dependencies: [], references: [], limitations: "Sin clasificación." } },
  { code: "waist_hip_ratio", name: "Índice cintura/cadera", category: "index", method_version: "1.0.0", status: "implemented", display_order: 20, definition: { catalogVersion: 1, resultKey: "waist_hip_ratio", resultName: "Índice cintura/cadera", methodName: "Relación cintura/cadera", summary: "Cintura y cadera.", unit: "razón", decimalPlaces: 2, inputs: [{ key: "waist", label: "Cintura", source: "consultation_measurement", measurementCode: "waist_circumference" }, { key: "hip", label: "Cadera", source: "consultation_measurement", measurementCode: "hip_circumference" }], dependencies: [], references: [], limitations: "Sin clasificación." } },
  { code: "density_jackson_pollock_7", name: "Densidad corporal", category: "density", method_version: "pending", status: "not_implemented", display_order: 110, definition: { catalogVersion: 1, resultKey: "body_density", resultName: "Densidad corporal", methodName: "Jackson & Pollock 7", summary: "Pendiente.", unit: "g/cm³", decimalPlaces: 5, inputs: [{ key: "sex", label: "Sexo para ecuaciones", source: "patient_record", patientField: "equation_sex" }, { key: "age", label: "Edad en esta consulta", source: "patient_derived", derivation: "age_at_consultation" }], dependencies: [], references: [], limitations: "Pendiente." } },
];
const consultation = { id: "consultation", patient_id: "patient", consultation_date: "2026-09-04T12:00:00Z" } as Consultation;
const patient = { id: "patient", full_name: "Paciente de prueba", weight_kg: 80, height_cm: 174, birth_date: "1992-06-10", equation_sex: "male" } as Patient;

const prenatalCatalog = [
  ["prenatal_weeks", "Semanas de gestación"],
  ["prenatal_days", "Días adicionales de gestación"],
  ["prenatal_type", "Tipo de embarazo"],
  ["prenatal_weight_kg", "Peso pregestacional"],
  ["prenatal_weight_source", "Origen del peso pregestacional"],
  ["prenatal_previous_weight", "Pesos por semana de gestación"],
  ["physical_activity_level", "Actividad física habitual"],
  ["relaxed_arm_circumference", "Circunferencia media del brazo"],
].map(([code, display_name]) => ({
  ...catalog[0], id: code, code, display_name, name: display_name, unit: null, category: "clinical",
  subcategory: code.startsWith("prenatal_") ? "prenatal" : "generales",
}));
const prenatal = {
  clinicalDate: "2026-09-04", prenatalFields: null,
  answers: { prenatal_weeks: 14, prenatal_days: 0, prenatal_activity: "Poco activa", prenatal_type: "Único",
    prenatal_weight_kg: 60, prenatal_weight_source: "Medido antes del embarazo" },
  openInterview: vi.fn(), beforeSave: async () => true,
};
const loadPrenatalCatalog = () => api.load.mockResolvedValue({
  catalog: [...catalog, ...prenatalCatalog], values: [],
  workspaceIds: ["weight", "height", "waist_circumference"], hasFollowup: false, followupIds: [], previousValues: {},
});

describe("ConsultationMeasurements", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    interpretationsApi.load.mockResolvedValue({ references, saved: [], pregnant: false, pregnancyFromInterview: false });
    api.load.mockResolvedValue({ catalog, values: [], workspaceIds: ["weight", "height"], hasFollowup: false, followupIds: [], previousValues: {} });
    api.save.mockImplementation(async (_consultation, payload: Record<string, number>) => Object.entries(payload).map(([measurement_type_id, value]) => ({ id: `measurement-${measurement_type_id}`, measurement_type_id, value })));
    patientApi.update.mockImplementation(async (_id, input: Partial<Patient>) => ({ ...patient, ...input }));
    prenatalApi.hasSaved.mockResolvedValue(false);
    prenatalApi.load.mockResolvedValue({ records: [], measurements: {} });
    prenatalApi.saveWorkspace.mockImplementation(async (_consultation, ids: string[]) => ids);
    api.saveWorkspace.mockImplementation(async (ids: string[]) => ids);
    api.saveFollowup.mockResolvedValue(["weight"]);
    calculationApi.load.mockResolvedValue(calculations);
    calculationApi.save.mockResolvedValue([]);
    bioimpedanceApi.load.mockResolvedValue({ catalog: [], devices: [], measurements: [], standardByDevice: new Map(), sessions: [] });
  });

  it("prefills the interview profile without changing the professional workspace", async () => {
    render(<ConsultationMeasurements consultation={consultation} patient={patient} suggestedProfile="weight" />);
    expect(await screen.findByText("Perfil de mediciones · Control de peso")).toBeInTheDocument();
    expect(screen.getByRole("textbox", { name: /Cintura/ })).toBeInTheDocument();
    expect(api.saveWorkspace).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Resultados" }));
    expect(screen.getByText("Datos necesarios: Peso actual y peso habitual")).toBeInTheDocument();
  });

  it("restores the patient selection and order ahead of the follow-up interview default", async () => {
    api.load.mockResolvedValue({
      catalog, values: [], workspaceIds: ["weight", "height", "waist_circumference"],
      patientWorkspace: { profile: "weight", measurement_ids: ["hip_circumference", "weight"] },
      hasFollowup: false, followupIds: [], previousValues: {},
    });
    render(<ConsultationMeasurements consultation={consultation} patient={patient} suggestedProfile="sport" />);
    expect(await screen.findByText("Perfil de mediciones · Control de peso")).toBeInTheDocument();
    expect(screen.queryByRole("textbox", { name: /Cintura/ })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Editar espacio" }));
    const selected = within(screen.getByRole("region", { name: "Tus mediciones" }));
    const text = selected.getByText("Cadera").compareDocumentPosition(selected.getByText("Peso corporal"));
    expect(text & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it("uses pink catalogue entries to set a prenatal workspace for this consultation and reuses the interview", async () => {
    loadPrenatalCatalog();
    prenatalApi.save.mockResolvedValue({ records: [], measurements: { weight: 62, height: 160 } });
    render(<ConsultationMeasurements consultation={consultation}
      patient={{ ...patient, birth_date: "1998-01-01", height_cm: 160 }} prenatal={prenatal} />);
    expect(await screen.findByRole("heading", { name: "Mediciones" })).toBeVisible();
    expect(screen.queryByRole("button", { name: "Abrir mediciones prenatales" })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Editar espacio" }));
    const editor = within(screen.getByRole("dialog", { name: "Editar espacio de trabajo" }));
    expect(editor.getByText("Semanas de gestación").closest(".prenatal-catalog-tile")).not.toBeNull();
    expect(editor.getByText("Actividad física habitual").closest(".prenatal-catalog-tile")).toBeNull();
    expect(editor.getAllByText("Peso corporal").every(item => !item.closest(".prenatal-catalog-tile"))).toBe(true);
    editor.getByText("Datos de gestación", { exact: true }).closest("details")!.open = true;
    fireEvent.click(editor.getByRole("button", { name: "Agregar datos prenatales básicos" }));
    fireEvent.click(editor.getByRole("button", { name: "Subir Semanas de gestación" }));
    fireEvent.click(editor.getByRole("button", { name: "Subir Semanas de gestación" }));
    fireEvent.click(editor.getByRole("button", { name: "Guardar cambios" }));

    expect(await screen.findByRole("heading", { name: "Mediciones prenatales" })).toBeVisible();
    expect(prenatalApi.saveWorkspace).toHaveBeenCalledWith("consultation",
      ["weight", "prenatal_weeks", "height", "prenatal_days", "prenatal_type", "prenatal_weight_kg", "prenatal_weight_source", "physical_activity_level", "prenatal_previous_weight"]);
    expect(api.saveWorkspace).not.toHaveBeenCalled();
    expect(screen.getByLabelText("Semanas de gestación")).toHaveValue("14");
    expect(screen.getByLabelText("Días adicionales")).toHaveValue("0");
    expect(screen.getByLabelText("Actividad física habitual")).toHaveDisplayValue("Poco activa");
    expect(screen.getByLabelText("Actividad física habitual")).toBeDisabled();
    expect(screen.getByLabelText(/^cintura/i)).toBeVisible();
    fireEvent.change(screen.getByLabelText("Peso actual (kg)"), { target: { value: "62" } });
    fireEvent.click(screen.getByRole("button", { name: "Resultados" }));
    expect(screen.getByText("2,514 kcal/día")).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "Gráficas" }));
    expect(screen.getByText("Dentro del intervalo orientativo")).toBeVisible();
    expect(screen.getByRole("heading", { name: "Seguimiento de ganancia gestacional" })).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "Registro" }));
    expect(screen.getByRole("heading", { name: "Pesos por semana de gestación" })).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "Guardar mediciones" }));
    expect(await screen.findByText("Mediciones prenatales guardadas.")).toBeVisible();
    expect(prenatalApi.save).toHaveBeenCalledWith("consultation", null, expect.objectContaining({
      gestation_days: 98, activity: "low_active",
    }), { weight: 62, height: 160 });
  });

  it("reopens a saved prenatal workspace with only its chosen fields", async () => {
    loadPrenatalCatalog();
    render(<ConsultationMeasurements consultation={{ ...consultation, prenatal_workspace_ids: ["weight", "height", "prenatal_weeks"] }}
      patient={patient} prenatal={{ ...prenatal, answers: {} }} />);
    expect(await screen.findByLabelText("Semanas de gestación")).not.toHaveAttribute("readonly");
    expect(screen.queryByLabelText("Días adicionales")).not.toBeInTheDocument();
    expect(screen.queryByLabelText("Actividad física habitual")).not.toBeInTheDocument();
    expect(prenatalApi.hasSaved).not.toHaveBeenCalled();
  });

  it("restores the personal and legacy prenatal workspaces and respects an explicit return to general measurements", async () => {
    loadPrenatalCatalog();
    prenatalApi.hasSaved.mockResolvedValue(true);
    const personal = render(<ConsultationMeasurements consultation={consultation} patient={patient}
      prenatal={{ ...prenatal, prenatalFields: ["arm"] }} />);
    expect(await screen.findByLabelText("Circunferencia media del brazo (cm)")).toBeVisible();
    expect(prenatalApi.hasSaved).not.toHaveBeenCalled();
    personal.unmount();

    const legacy = render(<ConsultationMeasurements consultation={consultation} patient={patient} prenatal={prenatal} />);
    expect(await screen.findByRole("heading", { name: "Mediciones prenatales" })).toBeVisible();
    expect(prenatalApi.hasSaved).toHaveBeenCalledWith("consultation");
    legacy.unmount();

    render(<ConsultationMeasurements consultation={{ ...consultation, prenatal_workspace_ids: [] }}
      patient={patient} prenatal={{ ...prenatal, prenatalFields: ["arm"] }} />);
    expect(await screen.findByRole("heading", { name: "Mediciones" })).toBeVisible();
  });
  it("shows immediate fields, excludes laboratories, and saves only captured values", async () => {
    render(<ConsultationMeasurements consultation={consultation} patient={patient} />);
    expect(await screen.findByRole("heading", { name: "Mediciones" })).toBeInTheDocument();
    expect(screen.getByText("Peso inicial")).toBeInTheDocument();
    expect(screen.getByText("174 cm")).toBeInTheDocument();
    expect(screen.getByText("Masculino")).toBeInTheDocument();
    expect(screen.getByLabelText(/peso corporal/i, { selector: "input" })).toBeInTheDocument();
    expect(screen.getByLabelText(/^estatura/i, { selector: "input" })).toHaveValue("174");
    fireEvent.change(screen.getByLabelText(/peso corporal/i, { selector: "input" }), { target: { value: "82.4" } });
    fireEvent.click(screen.getByRole("button", { name: "Resultados" }));
    expect(screen.getByText("27.2")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /guardar mediciones/i }));
    await waitFor(() => expect(api.save).toHaveBeenCalledWith(expect.anything(), { weight: 82.4 }));
    await waitFor(() => expect(calculationApi.save).toHaveBeenCalledWith("consultation", expect.objectContaining({ bmi: expect.objectContaining({ displayedResult: "27.2" }) }), false));
    expect(patientApi.update).not.toHaveBeenCalled();
    fireEvent.change(screen.getByLabelText(/buscar una medición/i), { target: { value: "hemoglobina" } });
    expect(await screen.findByText(/no encontramos una medición disponible/i)).toBeInTheDocument();
  });
  it("shows selected Altura in workspace order even when the patient follow-up excludes it", async () => {
    api.load.mockResolvedValue({ catalog: catalog.map(item => item.code === "height" ? { ...item, display_name: "Altura" } : item), values: [], workspaceIds: ["height", "weight", "waist_circumference"], hasFollowup: true, followupIds: ["weight"], previousValues: {} });
    render(<ConsultationMeasurements consultation={consultation} patient={patient} />);
    const basics = await screen.findByRole("region", { name: "Mediciones básicas" });
    expect(within(basics).getByLabelText(/^altura/i, { selector: "input" })).toHaveValue("174");
    expect(Array.from(basics.querySelectorAll("input")).map(input => input.id)).toEqual(["measurement-height", "measurement-weight"]);
    expect(screen.queryByLabelText(/^cintura/i, { selector: "input" })).not.toBeInTheDocument();
    expect(api.save).not.toHaveBeenCalled();
    expect(patientApi.update).not.toHaveBeenCalled();
  });
  it("captures a missing height, updates the patient, and calculates with the new height before and after saving", async () => {
    const changedPatient = vi.fn();
    function Visit() {
      const [currentPatient, setCurrentPatient] = useState({ ...patient, height_cm: null } as Patient);
      return <ConsultationMeasurements consultation={consultation} patient={currentPatient} onPatientChange={next => { changedPatient(next); setCurrentPatient(next); }} />;
    }
    render(<Visit />);
    const height = await screen.findByLabelText(/^estatura/i, { selector: "input" });
    expect(height).toHaveValue("");
    fireEvent.change(screen.getByLabelText(/^peso corporal/i, { selector: "input" }), { target: { value: "82.4" } });
    fireEvent.change(height, { target: { value: "175,5 cm" } });
    fireEvent.click(screen.getByRole("button", { name: "Resultados" }));
    expect(screen.getByText("26.8")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /guardar mediciones/i }));
    await waitFor(() => expect(api.save).toHaveBeenCalledWith(consultation, { weight: 82.4, height: 175.5 }));
    await waitFor(() => expect(patientApi.update).toHaveBeenCalledWith("patient", { height_cm: 175.5 }));
    await waitFor(() => expect(calculationApi.save).toHaveBeenCalledWith("consultation", expect.objectContaining({ bmi: expect.objectContaining({ displayedResult: "26.8", inputs: expect.objectContaining({ height: expect.objectContaining({ value: "175.5" }) }) }) }), false));
    await waitFor(() => expect(changedPatient).toHaveBeenCalledWith(expect.objectContaining({ height_cm: 175.5 })));
    fireEvent.click(screen.getByRole("button", { name: "Registro" }));
    expect(screen.getByText("175.5 cm")).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "Resultados" }));
    expect(screen.getByText("26.8")).toBeInTheDocument();
    expect(height).toHaveValue("175.5");
  });
  it("loads this consultation's saved height without changing the patient on opening", async () => {
    api.load.mockResolvedValue({ catalog, values: [{ measurement_type_id: "height", value: 168 }], workspaceIds: ["weight", "height"], hasFollowup: true, followupIds: ["weight"], previousValues: {} });
    render(<ConsultationMeasurements consultation={consultation} patient={patient} />);
    expect(await screen.findByLabelText(/^estatura/i, { selector: "input" })).toHaveValue("168");
    expect(screen.getByText("174 cm")).toBeInTheDocument();
    expect(patientApi.update).not.toHaveBeenCalled();
    expect(api.save).not.toHaveBeenCalled();
  });
  it("rejects heights outside the patient's range before saving any data", async () => {
    render(<ConsultationMeasurements consultation={consultation} patient={patient} />);
    const height = await screen.findByLabelText(/^estatura/i, { selector: "input" });
    fireEvent.change(height, { target: { value: "19" } });
    fireEvent.click(screen.getByRole("button", { name: /guardar mediciones/i }));
    expect(await screen.findByRole("alert")).toHaveTextContent("La estatura debe estar entre 20 y 300 cm.");
    expect(height).toHaveFocus();
    expect(api.save).not.toHaveBeenCalled();
    expect(patientApi.update).not.toHaveBeenCalled();
    expect(calculationApi.save).not.toHaveBeenCalled();
  });
  it("keeps a failed height update pending and retries before persisting calculations", async () => {
    const onPendingChange = vi.fn();
    patientApi.update.mockRejectedValueOnce(new Error("No connection"));
    render(<ConsultationMeasurements consultation={consultation} patient={patient} onPendingChange={onPendingChange} />);
    const height = await screen.findByLabelText(/^estatura/i, { selector: "input" });
    fireEvent.change(height, { target: { value: "180" } });
    fireEvent.click(screen.getByRole("button", { name: /guardar mediciones/i }));
    expect(await screen.findByRole("alert")).toHaveTextContent("no pudimos actualizar la estatura de la ficha");
    expect(height).toHaveValue("180");
    expect(calculationApi.save).not.toHaveBeenCalled();
    expect(onPendingChange).toHaveBeenLastCalledWith(true);
    fireEvent.click(screen.getByRole("button", { name: /guardar mediciones/i }));
    await waitFor(() => expect(patientApi.update).toHaveBeenCalledTimes(2));
    await waitFor(() => expect(onPendingChange).toHaveBeenLastCalledWith(false));
    expect(patientApi.update).toHaveBeenLastCalledWith("patient", { height_cm: 180 });
    expect(calculationApi.save).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });
  it("removes height from the patient only when the field is explicitly cleared", async () => {
    const onPatientChange = vi.fn();
    render(<ConsultationMeasurements consultation={consultation} patient={patient} onPatientChange={onPatientChange} />);
    const height = await screen.findByLabelText(/^estatura/i, { selector: "input" });
    fireEvent.change(height, { target: { value: "" } });
    fireEvent.click(screen.getByRole("button", { name: /guardar mediciones/i }));
    await waitFor(() => expect(patientApi.update).toHaveBeenCalledWith("patient", { height_cm: null }));
    expect(api.save).toHaveBeenCalledWith(consultation, {});
    expect(onPatientChange).toHaveBeenCalledWith(expect.objectContaining({ height_cm: null }));
    await waitFor(() => expect(calculationApi.save).toHaveBeenCalledWith("consultation", {}, false));
  });
  it("normalizes commas and units, calculates immediately, and prevents invalid saves", async () => {
    render(<ConsultationMeasurements consultation={consultation} patient={patient} />);
    const weight = await screen.findByLabelText(/peso corporal/i, { selector: "input" });
    fireEvent.change(weight, { target: { value: "82,4 kg" } });
    fireEvent.click(screen.getByRole("button", { name: "Resultados" }));
    expect(screen.getByText("27.2")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Registro" }));
    fireEvent.blur(weight);
    expect(weight).toHaveValue("82.4");
    fireEvent.change(weight, { target: { value: "82,4 lb" } });
    fireEvent.click(screen.getByRole("button", { name: /guardar mediciones/i }));
    expect(weight).toHaveAttribute("aria-invalid", "true");
    expect(api.save).not.toHaveBeenCalled();
    expect(calculationApi.save).not.toHaveBeenCalled();
    fireEvent.change(weight, { target: { value: "82,4" } });
    fireEvent.click(screen.getByRole("button", { name: /guardar mediciones/i }));
    await waitFor(() => expect(api.save).toHaveBeenCalledWith(consultation, { weight: 82.4 }));
  });
  it("groups active measurements by named categories without relying on color", async () => {
    api.load.mockResolvedValue({ catalog, values: [], workspaceIds: ["weight", "waist_circumference", "hip_circumference"], hasFollowup: false, followupIds: [], previousValues: {} });
    render(<ConsultationMeasurements consultation={consultation} patient={patient} />);
    const basic = await screen.findByRole("region", { name: "Mediciones básicas" });
    const girths = screen.getByRole("region", { name: "Circunferencias" });
    expect(within(basic).getByLabelText(/peso corporal/i, { selector: "input" })).toBeInTheDocument();
    expect(within(girths).getByLabelText(/^cintura/i)).toBeInTheDocument();
    expect(within(girths).getByLabelText(/^cadera/i)).toBeInTheDocument();
  });
  it("reorders from keyboard and drag using the existing workspace save without changing measurements", async () => {
    api.load.mockResolvedValue({ catalog, values: [{ measurement_type_id: "waist_circumference", value: 90 }], workspaceIds: ["weight", "waist_circumference", "hip_circumference"], hasFollowup: false, followupIds: [], previousValues: {} });
    render(<ConsultationMeasurements consultation={consultation} patient={patient} />);
    fireEvent.click(await screen.findByRole("button", { name: "Subir Cadera" }));
    await waitFor(() => expect(api.saveWorkspace).toHaveBeenLastCalledWith(["weight", "hip_circumference", "waist_circumference"]));
    await waitFor(() => expect(screen.getByRole("button", { name: "Subir Cadera" })).toBeDisabled());
    const transfer = { setData: vi.fn(), effectAllowed: "", dropEffect: "" };
    fireEvent.dragStart(screen.getByRole("button", { name: "Arrastrar Cintura" }), { dataTransfer: transfer });
    fireEvent.drop(document.querySelector('[data-measurement="hip_circumference"]')!, { dataTransfer: transfer });
    await waitFor(() => expect(api.saveWorkspace).toHaveBeenLastCalledWith(["weight", "waist_circumference", "hip_circumference"]));
    expect(screen.getByLabelText(/^cintura/i)).toHaveValue("90");
    expect(api.save).not.toHaveBeenCalled();
    expect(calculationApi.save).not.toHaveBeenCalled();
  });
  it("rejects a drop in another category and keeps the old order if persistence fails", async () => {
    api.load.mockResolvedValue({ catalog, values: [], workspaceIds: ["weight", "waist_circumference", "hip_circumference"], hasFollowup: false, followupIds: [], previousValues: {} });
    render(<ConsultationMeasurements consultation={consultation} patient={patient} />);
    const handle = await screen.findByRole("button", { name: "Arrastrar Cintura" });
    fireEvent.dragStart(handle, { dataTransfer: { setData: vi.fn() } });
    fireEvent.drop(document.querySelector('[data-measurement="weight"]')!, { dataTransfer: {} });
    expect(api.saveWorkspace).not.toHaveBeenCalled();
    api.saveWorkspace.mockRejectedValueOnce(new Error("No se pudo guardar el orden."));
    fireEvent.click(screen.getByRole("button", { name: "Subir Cadera" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("No se pudo guardar el orden.");
    expect(screen.getByRole("button", { name: "Subir Cintura" })).toBeDisabled();
  });
  it("adds a searched measurement to the habitual workspace without saving a clinical value", async () => {
    render(<ConsultationMeasurements consultation={consultation} patient={patient} />);
    await screen.findByRole("heading", { name: "Mediciones" });
    fireEvent.change(screen.getByLabelText(/buscar una medición/i), { target: { value: "brazo" } });
    fireEvent.click(await screen.findByRole("button", { name: /agregar al espacio/i }));
    await waitFor(() => expect(api.saveWorkspace).toHaveBeenCalledWith(["weight", "height", "waist_circumference"]));
    expect(api.save).not.toHaveBeenCalled();
  });
  it("updates interpretations reactively and removes them when the required measurement is cleared", async () => {
    render(<ConsultationMeasurements consultation={consultation} patient={patient} />);
    const weight = await screen.findByLabelText(/peso corporal/i, { selector: "input" });
    fireEvent.change(weight,{target:{value:"74"}});
    fireEvent.click(screen.getByRole("button", { name: "Resultados" }));
    expect(screen.getAllByText("Peso normal")[0]).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Registro" }));
    fireEvent.change(weight,{target:{value:"82"}});
    fireEvent.click(screen.getByRole("button", { name: "Resultados" }));
    expect(screen.getAllByText("Sobrepeso / preobesidad")[0]).toBeInTheDocument();
    expect(screen.queryAllByText("Peso normal")).toHaveLength(0);
    fireEvent.click(screen.getByRole("button", { name: "Registro" }));
    fireEvent.change(weight,{target:{value:""}});
    fireEvent.click(screen.getByRole("button", { name: "Resultados" }));
    expect(screen.queryAllByText("Sobrepeso / preobesidad")).toHaveLength(0);
    expect(api.save).not.toHaveBeenCalled();
  });
  it("loads the saved historical value and interpretation despite new defaults and never resaves on opening", async () => {
    const snapshot = {state:"classified",rule:{id:"original",label:"Clasificación histórica",lower:25,upper:30,lowerInclusive:true,upperInclusive:false,description:"Original"},reference:references[0],value:27.8,unit:"kg/m²",context:{age:34,sex:"male",pregnant:false,bmi:27.8},interpretedAt:"2026-09-04T12:00:00Z"};
    interpretationsApi.load.mockResolvedValue({references:[{...references[0],version:"99"}],pregnant:false,pregnancyFromInterview:false,saved:[{id:"saved",consultation_id:"consultation",calculation_code:"bmi",method_name:"IMC",method_version:"original",raw_result:27.8,displayed_result:"27.8",unit:"kg/m²",result_values:{},input_snapshot:{weight:{value:"84.2"},height:{value:"174"}},dependency_snapshot:{},definition_snapshot:calculations[0].definition,interpretation_snapshot:snapshot}]});
    render(<ConsultationMeasurements consultation={consultation} patient={patient} />);
    fireEvent.click(await screen.findByRole("button", { name: "Resultados" }));
    expect((await screen.findAllByText("Clasificación histórica"))[0]).toBeInTheDocument();
    expect(screen.getByText("27.8")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button",{name:/guardar mediciones/i}));
    expect(api.save).not.toHaveBeenCalled(); expect(calculationApi.save).not.toHaveBeenCalled();
  });
  it("allows newly available formulas to be persisted without changing a measurement", async () => {
    const savedBmi = {id:"saved",consultation_id:"consultation",calculation_code:"bmi",method_name:"IMC",method_version:"1.0.0",raw_result:27.8,displayed_result:"27.8",unit:"kg/m²",result_values:{},input_snapshot:{weight:{value:"84.2"},height:{value:"174"}},dependency_snapshot:{},definition_snapshot:calculations[0].definition,interpretation_snapshot:null};
    interpretationsApi.load.mockResolvedValue({ references, saved: [savedBmi], pregnant: false, pregnancyFromInterview: false });
    api.load.mockResolvedValue({ catalog, values: [
      { id: "weight-id", measurement_type_id: "weight", value: 82.4 },
      { id: "waist-id", measurement_type_id: "waist_circumference", value: 90 },
      { id: "hip-id", measurement_type_id: "hip_circumference", value: 100 },
    ], workspaceIds: ["weight", "height", "waist_circumference", "hip_circumference"], hasFollowup: false, followupIds: [], previousValues: {} });
    api.save.mockResolvedValue([
      { id: "weight-id", measurement_type_id: "weight", value: 82.4 },
      { id: "waist-id", measurement_type_id: "waist_circumference", value: 90 },
      { id: "hip-id", measurement_type_id: "hip_circumference", value: 100 },
    ]);
    render(<ConsultationMeasurements consultation={consultation} patient={patient} />);
    fireEvent.click(await screen.findByRole("button", { name: /guardar resultados calculados/i }));
    await waitFor(() => expect(calculationApi.save).toHaveBeenCalledWith("consultation", expect.objectContaining({ waist_hip_ratio: expect.any(Object) }), false));
  });
  it("prioritizes the patient follow-up, shows the prior value, and lets it be updated", async () => {
    api.load.mockResolvedValue({
      catalog,
      values: [],
      workspaceIds: ["weight", "height", "waist_circumference"],
      hasFollowup: true,
      followupIds: ["weight"],
      previousValues: { weight: { measurement_type_id: "weight", value: 82.4, unit: "kg", measured_at: "2026-09-01T12:00:00Z" } },
    });
    api.saveFollowup.mockResolvedValue(["weight", "waist_circumference"]);
    render(<ConsultationMeasurements consultation={consultation} patient={patient} />);
    expect(await screen.findByRole("heading", { name: /seguimiento de este paciente/i })).toBeInTheDocument();
    expect(screen.getByText("Anterior: 82.4 kg")).toBeInTheDocument();
    expect(screen.queryByLabelText(/^cintura$/i)).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /editar seguimiento/i }));
    fireEvent.click(screen.getByRole("checkbox", { name: /cintura/i }));
    fireEvent.click(screen.getByRole("button", { name: /guardar seguimiento/i }));
    await waitFor(() => expect(api.saveFollowup).toHaveBeenCalledWith("patient", ["weight", "waist_circumference"]));
  });
  it("adds formula inputs to the global workspace without creating clinical values", async () => {
    render(<ConsultationMeasurements consultation={consultation} patient={patient} />);
    fireEvent.click(await screen.findByRole("button", { name: "Resultados" }));
    await screen.findByRole("heading", { name: "Datos calculados" });
    fireEvent.click(screen.getByRole("tab", { name: "Métodos" }));
    fireEvent.click(screen.getByRole("button", { name: /agregar faltantes a mi espacio/i }));
    await waitFor(() => expect(api.saveWorkspace).toHaveBeenCalledWith(["weight", "height", "waist_circumference", "hip_circumference"]));
    expect(api.save).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: /densidad corporal/i }));
    expect(screen.getByText("Pendiente de implementación")).toBeInTheDocument();
  });
});
