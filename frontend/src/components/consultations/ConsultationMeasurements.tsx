import { measurementPresetMethods, measurementPresetCodes, type MeasurementMethodPreset } from "@/src/features/calculations/measurementPresets";
import { MeasurementProfileHistory } from "./MeasurementProfileHistory";
import { measurementPriority, measurementPriorityLabels, recommendedPediatricCodes, measurementProfiles, profileMeasurementCodes, profileResults, type MeasurementProfile } from "@/src/features/consultations/measurementProfiles";
import { useCallback, useEffect, useMemo, useState } from "react";
import { ArrowDown, ArrowUp, LoaderCircle, Plus, Save, Search, Settings2, X } from "lucide-react";
import type { Consultation, Patient } from "@/src/types/domain";
import { updatePatient } from "@/src/services/patients";
import { calculateAge } from "@/src/features/patients/patientUtils";
import { loadConsultationMeasurements, saveConsultationMeasurements, saveMeasurementWorkspace, savePatientMeasurementWorkspace, savePrenatalSupplementaryMeasurements, savePatientMeasurementFollowup, type CatalogMeasurement, type PreviousMeasurement } from "@/src/services/consultationMeasurements";
import { ErrorState, LoadingState } from "@/src/components/ui/Status";
import { CalculationCatalog } from "@/src/components/consultations/CalculationCatalog";
import { loadCalculationCatalog, saveConsultationCalculationResults } from "@/src/services/consultationCalculations";
import { calculationResultPayload, evaluateCalculationCatalog } from "@/src/features/calculations/engine";
import { loadInterpretationData } from "@/src/services/interpretations";
import { extendInterpretationContext, interpretResult, interpretationContext } from "@/src/features/interpretations/engine";
import { restoreSavedCalculations, type SavedCalculationResult } from "@/src/features/interpretations/history";
import type { InterpretationReference } from "@/src/features/interpretations/types";
import type { CalculationCatalogItem } from "@/src/features/calculations/catalog";
import { BioimpedanceCapture } from "@/src/components/consultations/BioimpedanceCapture";

import { parseMeasurementNumber } from "@/src/features/calculations/measurementNumber";

import { MeasurementGrid } from "./MeasurementGrid";
import { reorderMeasurements } from "@/src/features/calculations/measurementGroups";
import { defaultPrenatalOptionalFields, prenatalCommonWorkspaceCodes, prenatalCoreWorkspaceCodes, prenatalOptionalWorkspaceCodes, prenatalWorkspaceCodes, type PrenatalOptionalField } from "@/src/features/consultations/prenatalMeasurements";
import { hasSavedPrenatalMeasurements, savePrenatalWorkspace } from "@/src/services/prenatalMeasurements";
import { PrenatalMeasurements } from "./PrenatalMeasurements";

export type MeasurementsView = "register" | "results" | "charts" | "history";
const measurementsViews = [
  ["register", "Registro"], ["results", "Resultados"], ["charts", "Gráficas"], ["history", "Historial"],
] as const;

type RawValues = Record<string, string | boolean>;
const categoryNames: Record<string, string> = { general: "Mediciones registradas", clinical: "Mediciones registradas", circumference: "Antropometría", skinfold: "Antropometría", bone_breadth: "Antropometría", anthropometric_length: "Antropometría" };
const subcategoryNames: Record<string, string> = { functional: "Pruebas funcionales", pediatric: "Mediciones pediátricas", clinical_additional: "Datos clínicos adicionales", generales: "Generales", temperatura: "Temperatura", pulso: "Pulso", otros_registrados: "Otros datos conservados", pliegues_cutaneos: "Pliegues cutáneos", circunferencias: "Circunferencias", diametros: "Diámetros", longitudes: "Longitudes" };
const categoryGroups = [
  { title: "Mediciones registradas", categories: ["general", "clinical"] },
  { title: "Antropometría", categories: ["skinfold", "circumference", "bone_breadth", "anthropometric_length"] },
];
function catalogLabel(measurement: CatalogMeasurement) {
  const category = categoryNames[measurement.category] ?? measurement.category;
  const subcategory = subcategoryNames[measurement.subcategory];
  return subcategory ? `${category} · ${subcategory}` : category;
}
function catalogSectionsForGroup(catalog: CatalogMeasurement[], group: typeof categoryGroups[number]) {
  const sections = new Map<string, CatalogMeasurement[]>();
  for (const measurement of catalog.filter((item) => item.subcategory !== "prenatal" && group.categories.includes(item.category))) {
    const key = ({ skinfold: "pliegues_cutaneos", circumference: "circunferencias", bone_breadth: "diametros", anthropometric_length: "longitudes" } as Record<string, string>)[measurement.category]
      ?? (measurement.subcategory === "general" ? "generales" : measurement.subcategory || "otros");
    sections.set(key, [...(sections.get(key) ?? []), measurement]);
  }
  return [...sections.entries()].map(([subcategory, measurements]) => ({
    title: subcategoryNames[subcategory] ?? subcategory,
    measurements,
  }));
}

function displayValue(value: unknown): string | boolean { return typeof value === "boolean" ? value : String(value ?? ""); }
function toPayloadValue(measurement: CatalogMeasurement, value: string | boolean | undefined): string | number | boolean | undefined {
  if (value === undefined || value === "") return undefined;
  if (measurement.data_type === "boolean") return value === true;
  if (["number", "percentage", "ratio"].includes(measurement.data_type)) { return parseMeasurementNumber(value, measurement).value; }
  return String(value).trim() || undefined;
}
function previousValueLabel(value: PreviousMeasurement, measurement: CatalogMeasurement) {
  const rendered = typeof value.value === "boolean" ? (value.value ? "Sí" : "No") : String(value.value);
  return `${rendered}${measurement.unit ? ` ${measurement.unit}` : ""}`;
}
function MeasurementField({ measurement, value, previous, onChange, disabled }: { disabled?: boolean; measurement: CatalogMeasurement; value: string | boolean | undefined; previous?: PreviousMeasurement; onChange: (value: string | boolean) => void }) {
  const id = `measurement-${measurement.code}`;
  const numeric = ["number", "percentage", "ratio"].includes(measurement.data_type);
  const parsed = numeric ? parseMeasurementNumber(value, measurement) : {};
  return <label htmlFor={id} className="consultation-panel block min-w-0 rounded-xl border border-[#e1e8e3] bg-white px-2.5 py-2">
    <span className="block text-sm font-semibold text-[#173d36]">{measurement.display_name || measurement.name}</span>
    {measurement.description && <span id={`${id}-description`} className="sr-only">{measurement.description}</span>}
    {measurement.code === "height" && <span className="mt-0.5 block text-xs leading-tight text-[#60766a]">Al guardar mediciones se actualiza también la estatura de la ficha. Dejar este campo vacío la retira de la ficha.</span>}
    {previous && <span className="mt-1 block text-xs font-medium text-[#52705f]">Anterior: {previousValueLabel(previous, measurement)}</span>}
    <span className="mt-1.5 flex min-w-0 items-center gap-2">
      {measurement.data_type === "boolean" ? <input disabled={disabled} id={id} type="checkbox" checked={value === true} onChange={(event) => onChange(event.target.checked)} className="h-5 w-5 accent-[#315e4f]" />
        : measurement.data_type === "choice" ? <select disabled={disabled} id={id} value={typeof value === "string" ? value : ""} onChange={(event) => onChange(event.target.value)} className="nuth-input min-w-0 flex-1 !py-1.5"><option value="">Sin registrar</option>{measurement.choice_options.map((option) => <option key={option} value={option}>{option}</option>)}</select>
          : <input disabled={disabled} id={id} inputMode={numeric ? "decimal" : "text"} value={typeof value === "string" ? value : ""} onChange={(event) => onChange(event.target.value)} className="nuth-input min-w-0 flex-1 !py-1.5" placeholder="—" aria-invalid={Boolean(parsed.error)} title={measurement.description || undefined} aria-describedby={[measurement.description && `${id}-description`, measurement.unit && `${id}-unit`, parsed.error && `${id}-error`].filter(Boolean).join(" ") || undefined} onBlur={() => { if (numeric && !parsed.error && typeof value === "string") { const normalized = parsed.value === undefined ? "" : String(parsed.value); if (normalized !== value) onChange(normalized); } }} />}
      {measurement.unit && <span id={`${id}-unit`} className="shrink-0 text-sm font-semibold text-[#52705f]">{measurement.unit}</span>}
    </span>
    {parsed.error && <span id={`${id}-error`} role="alert" className="mt-2 block text-xs text-[#963f32]">{parsed.error}</span>}
  </label>;
}
const pediatricOnlyCodes = new Set(["recumbent_length_cm", "birth_weight_kg", "birth_length_cm"]);

function measurementProfileBadge(measurement: CatalogMeasurement) {
  if (measurement.subcategory === "prenatal") return { tone: "prenatal", label: "Consulta prenatal" };
  if (pediatricOnlyCodes.has(measurement.code)) return { tone: "pediatric", label: "Consulta pediátrica" };
  return null;
}

function MeasurementProfileTags({ measurement }: { measurement: CatalogMeasurement }) {
  const exclusive = measurementProfileBadge(measurement);
  const profiles = (Object.keys(measurementProfiles) as MeasurementProfile[]).filter(profile => {
    if (profile === "prenatal") return prenatalWorkspaceCodes.has(measurement.code);
    if (profile === "pediatric") {
      return [0, 2].some(age => profileMeasurementCodes(profile, age).includes(measurement.code));
    }
    return profileMeasurementCodes(profile, null).includes(measurement.code);
  });
  if (!profiles.length) return null;
  return <span className="mt-1 flex flex-wrap gap-1">
    {profiles.map(profile => {
      const badge = exclusive?.tone === profile ? exclusive : null;
      return <span key={profile} className={badge ? badge.tone + "-catalog-badge" : "measurement-profile-tag"}>
        {badge?.label ?? measurementProfiles[profile].label}
      </span>;
    })}
  </span>;
}

function CatalogRow({ measurement, selected, onAdd, onRemove }: { measurement: CatalogMeasurement; selected: boolean; onAdd: () => void; onRemove?: () => void }) {
  const badge = measurementProfileBadge(measurement);
  return <div className={`flex min-w-0 items-center justify-between gap-3 rounded-xl border p-3 ${badge ? badge.tone + "-catalog-tile" : "border-[#e0e8e2] bg-white"}`}>
    <div className="min-w-0"><p className={`text-sm font-semibold ${badge ? "" : "text-[#173d36]"}`}>{measurement.display_name || measurement.name}</p>
      <p className={`mt-1 text-xs ${badge ? "" : "text-[#718176]"}`}>{catalogLabel(measurement)}{measurement.unit ? ` · ${measurement.unit}` : ""}</p>
      <MeasurementProfileTags measurement={measurement} />
    </div>
    {selected ? onRemove ? <button type="button" className="shrink-0 rounded-lg px-2.5 py-2 text-xs font-semibold hover:underline" onClick={onRemove}>Quitar del espacio</button> : <span className="shrink-0 px-2.5 py-2 text-xs font-semibold">Ya está en tu espacio</span>
      : <button type="button" className="nuth-button shrink-0 !px-3 !py-2 !text-xs" onClick={onAdd}><Plus size={14} /> Agregar al espacio</button>}
  </div>;
}

function equationSexLabel(value: Patient["equation_sex"]) {
  if (value === "female") return "Femenino";
  if (value === "male") return "Masculino";
  return "Sin registrar";
}

type PrenatalContext = {
  clinicalDate: string;
  answers: Readonly<Record<string, unknown>>;
  prenatalFields: PrenatalOptionalField[] | null;
  beforeSave: () => Promise<boolean>;
  openInterview: () => void;
};
export function ConsultationMeasurements({ consultation, patient, onPendingChange, onPatientChange, prenatal, suggestedProfile = null }: {
  consultation: Consultation; patient: Patient; onPendingChange?: (pending: boolean) => void;
  onPatientChange?: (patient: Patient) => void; prenatal?: PrenatalContext; suggestedProfile?: MeasurementProfile | null;
}) {
  const [patientWorkspace, setPatientWorkspace] = useState<{ profile: MeasurementProfile; measurement_ids: string[] } | null>(null);
  const profile = patientWorkspace?.profile ?? suggestedProfile;
  const [legacyPrenatalIds, setLegacyPrenatalIds] = useState<string[] | null>(null);
  const [chartRevision, setChartRevision] = useState(0);
  const [catalog, setCatalog] = useState<CatalogMeasurement[]>([]);
  const [calculationCatalog, setCalculationCatalog] = useState<CalculationCatalogItem[]>([]);
  const [references, setReferences] = useState<InterpretationReference[]>([]);
  const [savedCalculations, setSavedCalculations] = useState<SavedCalculationResult[]>([]);
  const [pregnant, setPregnant] = useState<boolean | null>(null);
  const [pregnancyFromInterview, setPregnancyFromInterview] = useState<boolean | null>(null);
  const [edited, setEdited] = useState(false);
  const [hasSavedResults, setHasSavedResults] = useState(false);
  const [workspace, setWorkspace] = useState<string[]>([]);
  const [followup, setFollowup] = useState<string[]>([]);
  const [hasFollowup, setHasFollowup] = useState(false);
  const [previousValues, setPreviousValues] = useState<Record<string, PreviousMeasurement>>({});
  const [values, setValues] = useState<RawValues>({});
  const [heightTouched, setHeightTouched] = useState(false);
  const [query, setQuery] = useState("");
  const [editorOpen, setEditorOpen] = useState(false);
  const [selectedView, setView] = useState<MeasurementsView>("register");
  const view = profile === "pediatric" && (selectedView === "results" || selectedView === "charts") ? "register" : selectedView;
  const [methodPreset, setMethodPreset] = useState<MeasurementMethodPreset | null>(null);
  const [draftMethodCode, setDraftMethodCode] = useState("");
  const [draftProfile, setDraftProfile] = useState<MeasurementProfile | null>(null);
  const [excludedRecommendations, setExcludedRecommendations] = useState<string[]>([]);
  const [catalogQuery, setCatalogQuery] = useState("");
  const [draftWorkspace, setDraftWorkspace] = useState<string[]>([]);
  const [followupEditorOpen, setFollowupEditorOpen] = useState(false);
  const [draftFollowup, setDraftFollowup] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [savingWorkspace, setSavingWorkspace] = useState(false);
  const [savingFollowup, setSavingFollowup] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [bioPending, setBioPending] = useState(false);
  const [prenatalPending, setPrenatalPending] = useState(false);
  const [prenatalSelection, setPrenatalSelection] = useState(consultation.prenatal_workspace_ids ?? null);
  const [savedPrenatal, setSavedPrenatal] = useState(false);
  const checkSavedPrenatal = Boolean(prenatal && prenatal.prenatalFields === null && consultation.prenatal_workspace_ids == null);
  useEffect(() => { onPendingChange?.(edited || saving || savingWorkspace || savingFollowup || loading || bioPending || prenatalPending); }, [edited, saving, savingWorkspace, savingFollowup, loading, bioPending, prenatalPending, onPendingChange]);
  const load = useCallback(async () => {
    setLoading(true); setError("");
    try {
      const [loaded, loadedCalculations, interpretationData, savedPrenatalRecord] = await Promise.all([
        loadConsultationMeasurements(consultation), loadCalculationCatalog(), loadInterpretationData(consultation.id),
        checkSavedPrenatal ? hasSavedPrenatalMeasurements(consultation.id).catch(() => false) : false,
      ]);
      setReferences(interpretationData.references);
      setSavedCalculations(interpretationData.saved);
      setHasSavedResults(interpretationData.saved.length > 0);
      setPregnant(interpretationData.pregnant);
      setPregnancyFromInterview(interpretationData.pregnancyFromInterview);
      setSavedPrenatal(savedPrenatalRecord);
      setEdited(false);
      setHeightTouched(false);
      setCatalog(loaded.catalog.filter(item => item.category !== "laboratory" && item.category !== "bioimpedance"));
      setCalculationCatalog(loadedCalculations);
      const prenatalIds = new Set(loaded.catalog.filter(item => item.subcategory === "prenatal").map(item => item.id));
      setPatientWorkspace(loaded.patientWorkspace ?? null);
      setLegacyPrenatalIds(loaded.previousPrenatalWorkspace ?? null);
      const activeProfile = loaded.patientWorkspace?.profile ?? suggestedProfile;
      const ageAtConsultation = calculateAge(patient.birth_date, new Date(consultation.consultation_date));
      const suggested = activeProfile && activeProfile !== "prenatal"
        ? profileMeasurementCodes(activeProfile, ageAtConsultation).flatMap(code => loaded.catalog.find(item => item.code === code)?.id ?? [])
        : loaded.workspaceIds;
      const selected = loaded.patientWorkspace?.measurement_ids ?? (
        loaded.hasFollowup && activeProfile && activeProfile !== "prenatal"
          ? loaded.workspaceIds.filter(id => loaded.followupIds.includes(id) || id === "height")
          : suggested
      );
      const available = new Set(loaded.catalog.map(item => item.id));
      setWorkspace([...new Set(selected)].filter(id => available.has(id) && !prenatalIds.has(id)));
      setFollowup(loaded.followupIds.filter(id => !prenatalIds.has(id)));
      setHasFollowup(loaded.hasFollowup);
      setPreviousValues(loaded.previousValues);
      setValues(Object.fromEntries(loaded.values.map(item => [item.measurement_type_id, displayValue(item.value)])));
    }
    catch (cause) { setError(cause instanceof Error ? cause.message : "No pudimos cargar las mediciones."); }
    finally { setLoading(false); }
  }, [consultation, checkSavedPrenatal, patient.birth_date, suggestedProfile]);
  useEffect(() => { const timer = window.setTimeout(() => void load(), 0); return () => window.clearTimeout(timer); }, [load]);
  const byId = useMemo(() => new Map(catalog.map((item) => [item.id, item])), [catalog]);
  const byCode = new Map(catalog.map(item => [item.code, item.id]));
  const idsForCodes = (codes: string[]) => codes.flatMap(code => byCode.get(code) ?? []);
  const prenatalCatalog = prenatal ? catalog.filter(item => item.subcategory === "prenatal" && prenatalWorkspaceCodes.has(item.code)) : [];
  const isPrenatalSelection = (ids: string[]) => ids.some(id => byId.get(id)?.subcategory === "prenatal");
  const hasPrenatalPreset = Boolean(prenatal && (prenatal.prenatalFields !== null || savedPrenatal || profile === "prenatal"));
  const prenatalDefault = [...prenatalCommonWorkspaceCodes, ...prenatalCoreWorkspaceCodes, "physical_activity_level", ...prenatalOptionalWorkspaceCodes.previous_weight,
    ...(prenatal?.prenatalFields ?? defaultPrenatalOptionalFields).flatMap(field => prenatalOptionalWorkspaceCodes[field])];
  const inheritedPrenatalIds = patientWorkspace?.profile === "prenatal" ? patientWorkspace.measurement_ids : profile === "prenatal" ? legacyPrenatalIds : null;
  const prenatalExtraIds = (inheritedPrenatalIds ?? []).filter(id => !prenatalWorkspaceCodes.has(byId.get(id)?.code ?? ""));
  const activePrenatalIds = prenatalSelection !== null
    ? [...new Set([...prenatalSelection, ...prenatalExtraIds])]
    : inheritedPrenatalIds ?? (hasPrenatalPreset ? idsForCodes(prenatalDefault) : []);
  const showPrenatal = Boolean(prenatal && isPrenatalSelection(activePrenatalIds));
  const prenatalRequiredIds = idsForCodes(prenatalCommonWorkspaceCodes);
  const draftIsPrenatal = isPrenatalSelection(draftWorkspace);
  const draftIds = draftWorkspace;
  const supplementary = activePrenatalIds.flatMap(id => {
    const item = byId.get(id);
    return item && !prenatalWorkspaceCodes.has(item.code) ? [item] : [];
  });
  const filteredCatalog = catalog.filter(item => [item.display_name, item.name, item.clinical_name, ...item.synonyms].join(" ")
    .normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase()
    .includes(catalogQuery.trim().normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase()));
  const ageAtVisit = calculateAge(patient.birth_date, new Date(consultation.consultation_date));
  const methods = methodPreset ? measurementPresetMethods(calculationCatalog, methodPreset) : [];
  const chosenMethod = methods.find(item => item.code === draftMethodCode) ?? methods[0];
  const methodPresetsAllowed = !draftIsPrenatal && draftProfile !== "pediatric" && pregnant !== true;
  const recommendedCodes = methodPreset ? chosenMethod ? measurementPresetCodes(calculationCatalog, chosenMethod.code) : [] : draftProfile === "prenatal" ? prenatalDefault
    : draftProfile === "pediatric" ? recommendedPediatricCodes()
    : draftProfile ? profileMeasurementCodes(draftProfile, ageAtVisit) : [];
  const recommendedIds = [...new Set(idsForCodes(recommendedCodes))];
  const selectedRecommendationIds = recommendedIds.filter(id => !excludedRecommendations.includes(id));
  const normalizedQuery = query.trim().toLocaleLowerCase();
  const results = useMemo(() => !normalizedQuery ? [] : catalog.filter((item) => item.subcategory !== "prenatal" &&
    [item.name, item.display_name, item.clinical_name, ...item.synonyms].join(" ").toLocaleLowerCase().includes(normalizedQuery)).slice(0, 12), [catalog, normalizedQuery]);
  const workspaceMeasurements = workspace.map((id) => byId.get(id)).filter((item): item is CatalogMeasurement => Boolean(item));
  const visibleWorkspaceMeasurements = workspace.filter((id) => profile !== null || !hasFollowup || followup.includes(id) || byId.get(id)?.code === "height").map((id) => byId.get(id)).filter((item): item is CatalogMeasurement => Boolean(item));
  const heightMeasurement = catalog.find((item) => item.code === "height");
  const profileIndicators = profile && profile !== "prenatal" && pregnant !== true ? profileResults(profile, code => {
    const item = catalog.find(entry => entry.code === code);
    return item && workspace.includes(item.id) ? parseMeasurementNumber(values[item.id], item).value : undefined;
  }) : [];
  const capturedHeight = heightMeasurement ? parseMeasurementNumber(values[heightMeasurement.id], heightMeasurement).value : undefined;
  const previewPatient = useMemo(() => heightTouched ? { ...patient, height_cm: capturedHeight !== undefined && capturedHeight >= 20 && capturedHeight <= 300 ? capturedHeight : null } : patient, [patient, heightTouched, capturedHeight]);
  const age = calculateAge(patient.birth_date, new Date(consultation.consultation_date));
  const calculationEvaluations = useMemo(() => profile === "pediatric" ? [] : evaluateCalculationCatalog({ catalog: calculationCatalog, measurementCatalog: catalog, values, workspaceIds: workspace, consultation, patient: previewPatient }), [profile, calculationCatalog, catalog, values, workspace, consultation, previewPatient]);
  const hasCalculatedResultsToPersist = profile !== "pediatric" && profile !== "prenatal" && calculationEvaluations.some((evaluation) => evaluation.state === "calculated" && !savedCalculations.some((saved) => saved.calculation_code === evaluation.item.code));
  const visibleEvaluations = !edited && hasSavedResults ? restoreSavedCalculations(calculationEvaluations, savedCalculations) : calculationEvaluations;
  const currentContext = interpretationContext(previewPatient, consultation, calculationEvaluations.find((e) => e.item.code === "bmi")?.rawResult, pregnant);
  const savedByCalculationCode = new Map(savedCalculations.map((saved) => [saved.calculation_code, saved]));
  const interpretations = Object.fromEntries(visibleEvaluations.filter((e) => e.state === "calculated" && e.rawResult !== undefined).map((e) => { const saved = !edited ? savedByCalculationCode.get(e.item.code) : undefined; const context = extendInterpretationContext(currentContext, e.dependencyResults); return [e.item.code, saved ? saved.interpretation_snapshot : interpretResult(e.item.code, e.rawResult!, e.item.definition.unit, context, references, consultation.id)]; }));
  const setValue = (id: string, value: string | boolean) => { setValues((current) => ({ ...current, [id]: value })); if (byId.get(id)?.code === "height") setHeightTouched(true); setEdited(true); setNotice(""); };
  const persistWorkspace = async (next: string[], closeEditor = false, selectedProfile = profile) => {
    setSavingWorkspace(true); setError("");
    try {
      const saved = selectedProfile ? [...new Set(next)] : await saveMeasurementWorkspace(next);
      if (selectedProfile) {
        await savePatientMeasurementWorkspace(patient.id, selectedProfile, saved);
        setPatientWorkspace({ profile: selectedProfile, measurement_ids: saved });
      } setWorkspace(saved); setDraftWorkspace(saved); if (closeEditor) setEditorOpen(false); setNotice("Espacio de trabajo actualizado."); return true; }
    catch (cause) { setError(cause instanceof Error ? cause.message : "No pudimos guardar tu espacio de trabajo."); return false; }
    finally { setSavingWorkspace(false); }
  };
  const addToWorkspace = (id: string) => { if (!workspace.includes(id)) void persistWorkspace([...workspace, id]); };
  const addDraftFields = (ids: string[]) => setDraftWorkspace(current => {
    const next = [...new Set([...current, ...ids])];
    return isPrenatalSelection(next) ? [...new Set([...next, ...prenatalRequiredIds])] : next;
  });
  const saveEditedWorkspace = async () => {
    const nextIsPrenatal = draftIsPrenatal;
    if (!showPrenatal && !nextIsPrenatal) { await persistWorkspace(draftWorkspace, true, draftProfile); return; }
    if (showPrenatal !== nextIsPrenatal && (edited || saving || bioPending || prenatalPending)) {
      setError("Guarda las mediciones pendientes antes de cambiar de espacio.");
      return;
    }
    setSavingWorkspace(true);
    setError("");
    try {
      const ids = nextIsPrenatal ? [...new Set([...draftIds.filter(id => prenatalWorkspaceCodes.has(byId.get(id)?.code ?? "")), ...prenatalRequiredIds])] : [];
      const selection = await savePrenatalWorkspace(consultation.id, ids);
      setPrenatalSelection(selection);
      if (nextIsPrenatal || draftProfile) {
        const selectedProfile = nextIsPrenatal ? "prenatal" : draftProfile!;
        const fullSelection = [...new Set([...draftIds, ...selection])];
        await savePatientMeasurementWorkspace(patient.id, selectedProfile, fullSelection);
        setPatientWorkspace({ profile: selectedProfile, measurement_ids: fullSelection });
      }
      setEditorOpen(false);
      setNotice("Espacio de trabajo actualizado.");
      if (!nextIsPrenatal) await load();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "No pudimos guardar tu espacio de trabajo.");
    } finally { setSavingWorkspace(false); }
  };
  const saveValues = async () => {
    if (saving) return;
    if (!edited && hasSavedResults && !hasCalculatedResultsToPersist) { setNotice("Los resultados guardados conservan su interpretación original. No hay cambios pendientes."); return; }
    const invalid = catalog.find((item) => ["number", "percentage", "ratio"].includes(item.data_type) && parseMeasurementNumber(values[item.id], item).error);
    if (invalid) { setError(`Revisa ${invalid.display_name || invalid.name}: ${parseMeasurementNumber(values[invalid.id], invalid).error}`); document.getElementById(`measurement-${invalid.code}`)?.focus(); return; }
    if (heightTouched && capturedHeight !== undefined && (capturedHeight < 20 || capturedHeight > 300)) {
      setError("La estatura debe estar entre 20 y 300 cm.");
      document.getElementById("measurement-height")?.focus();
      return;
    }
    setSaving(true); setError("");
    try {
      const payload = Object.fromEntries(catalog.flatMap((measurement) => {
        const value = toPayloadValue(measurement, values[measurement.id]);
        return value === undefined ? [] : [[measurement.id, value]];
      }));
      const saved = await saveConsultationMeasurements(consultation, payload);
      const savedValues = Object.fromEntries(saved.map((item) => [item.measurement_type_id, displayValue(item.value)]));
      setValues(savedValues);
      let calculationPatient = patient;
      if (heightTouched) {
        try {
          calculationPatient = await updatePatient(patient.id, { height_cm: capturedHeight ?? null });
        } catch {
          throw new Error("Las mediciones se guardaron, pero no pudimos actualizar la estatura de la ficha. Vuelve a guardar para completar el cambio.");
        }
        onPatientChange?.(calculationPatient);
      }
      if (profile !== "pediatric" && profile !== "prenatal") {
        const savedEvaluations = evaluateCalculationCatalog({ catalog: calculationCatalog, measurementCatalog: catalog, values: savedValues, workspaceIds: workspace, consultation, patient: calculationPatient, savedMeasurements: saved });
        const persisted = await saveConsultationCalculationResults(consultation.id, calculationResultPayload(savedEvaluations, calculationPatient, consultation), pregnant);
        setSavedCalculations(persisted as SavedCalculationResult[]);
        setHasSavedResults(true);
      }
      const proposedFollowup = saved.map((item) => item.measurement_type_id).filter((id) => workspace.includes(id));
      if (profile && !patientWorkspace) {
        await savePatientMeasurementWorkspace(patient.id, profile, workspace);
        setPatientWorkspace({ profile, measurement_ids: workspace });
      }
      if (!profile && !hasFollowup && proposedFollowup.length) {
        const savedFollowup = await savePatientMeasurementFollowup(patient.id, proposedFollowup);
        setFollowup(savedFollowup); setHasFollowup(true);
        setNotice("Mediciones y cálculos guardados. El seguimiento de este paciente se creó con las mediciones registradas hoy.");
      } else if (profile === "pediatric") setNotice(saved.length ? "Mediciones guardadas." : "No hay mediciones registradas en esta consulta.");
      else setNotice(hasCalculatedResultsToPersist && !edited ? "Resultados calculados guardados." : saved.length ? "Mediciones y cálculos guardados." : "No hay mediciones registradas en esta consulta.");
      setHeightTouched(false);
      setEdited(false);
    }
    catch (cause) { setError(cause instanceof Error ? cause.message : "No pudimos guardar las mediciones."); }
    finally { setChartRevision(current => current + 1); setSaving(false); }
  };
  const openEditor = () => { setError(""); setDraftWorkspace(showPrenatal ? activePrenatalIds : workspace); setDraftProfile(profile); setMethodPreset(null); setDraftMethodCode(""); setExcludedRecommendations([]); setCatalogQuery(""); setEditorOpen(true); };
  const addCalculationMissing = async (ids: string[]) => {
    const added = await persistWorkspace([...new Set([...workspace, ...ids])]);
    if (added) setNotice(hasFollowup ? "Las mediciones se agregaron a tu espacio. Para usarlas habitualmente con este paciente, edita su seguimiento." : "Las mediciones faltantes se agregaron a tu espacio de trabajo.");
  };
  const openFollowupEditor = () => { setDraftFollowup(hasFollowup ? followup : [...workspace]); setFollowupEditorOpen(true); };
  const persistFollowup = async () => {
    setSavingFollowup(true); setError("");
    try { const available = draftFollowup.filter((id) => workspace.includes(id)); const dormant = followup.filter((id) => !workspace.includes(id)); const saved = await savePatientMeasurementFollowup(patient.id, [...available, ...dormant]); setFollowup(saved); setHasFollowup(true); setFollowupEditorOpen(false); setNotice("Seguimiento del paciente actualizado."); }
    catch (cause) { setError(cause instanceof Error ? cause.message : "No pudimos guardar el seguimiento de este paciente."); }
    finally { setSavingFollowup(false); }
  };
  const move = (id: string, direction: -1 | 1) => setDraftWorkspace(current => {
    const adjacent = draftIds[draftIds.indexOf(id) + direction];
    if (adjacent === undefined) return current;
    const next = [...current];
    const index = current.indexOf(id);
    const target = current.indexOf(adjacent);
    [next[index], next[target]] = [next[target], next[index]];
    return next;
  });
  const renderCatalogRow = (item: CatalogMeasurement) => {
    const locked = draftIsPrenatal && prenatalRequiredIds.includes(item.id);
    return <CatalogRow key={item.id} measurement={item} selected={draftIds.includes(item.id)}
      onAdd={() => addDraftFields([item.id])}
      onRemove={locked ? undefined : () => setDraftWorkspace(current => current.filter(id => id !== item.id))} />;
  };
  if (loading) return <LoadingState label="Cargando mediciones…" />;
  if (error && !catalog.length) return <ErrorState message={error} onRetry={() => void load()} />;
  const viewNavigation = <nav aria-label="Vistas de mediciones" className="mt-2 flex flex-wrap gap-1 border-b border-[#d6e2d9]">
    {measurementsViews.filter(([id]) => profile !== "pediatric" || id === "register" || id === "history").map(([id, label]) =>
      <button key={id} type="button" aria-pressed={view === id}
        className="measurement-view-link rounded-t-lg px-3 py-1.5 text-sm font-medium" onClick={() => setView(id)}>
        {profile === "pediatric" && id === "register" ? "Registro y gráficas" : label}
      </button>)}
  </nav>;
  return <section className="min-w-0" aria-label="Mediciones de la consulta">
    {showPrenatal && prenatal ? <>{viewNavigation}<PrenatalMeasurements view={view} consultation={consultation} patient={patient}
      clinicalDate={prenatal.clinicalDate} answers={prenatal.answers} beforeSave={prenatal.beforeSave} openInterview={prenatal.openInterview}
      workspaceCodes={activePrenatalIds.flatMap(id => byId.get(id)?.code ?? [])} onEditWorkspace={openEditor}
      onSaved={profile === "prenatal" && !patientWorkspace ? async () => {
        await savePatientMeasurementWorkspace(patient.id, "prenatal", activePrenatalIds);
        setPatientWorkspace({ profile: "prenatal", measurement_ids: activePrenatalIds });
      } : undefined}
      workspaceSaving={savingWorkspace} onPendingChange={setPrenatalPending} />
      {view === "register" && supplementary.length > 0 && <section className="mt-5 rounded-xl border p-4" aria-label="Mediciones adicionales">
        <h3 className="font-semibold">Mediciones adicionales</h3>
        <div className="my-3 grid gap-3 sm:grid-cols-2">{supplementary.map(item =>
          <MeasurementField key={item.id} disabled={saving} measurement={item} value={values[item.id]}
            previous={previousValues[item.id]} onChange={value => setValue(item.id, value)} />)}</div>
        <button type="button" className="nuth-button-secondary mt-3" disabled={saving || !edited} onClick={async () => {
          const invalid = supplementary.find(item => ["number", "percentage", "ratio"].includes(item.data_type) && parseMeasurementNumber(values[item.id], item).error);
          if (invalid) { setError(`Revisa ${invalid.display_name}.`); return; }
          setSaving(true); setError("");
          try {
            await savePrenatalSupplementaryMeasurements(consultation.id, Object.fromEntries(supplementary.map(item =>
              [item.id, toPayloadValue(item, values[item.id]) ?? null])));
            setEdited(false); setNotice("Mediciones adicionales guardadas.");
          } catch (cause) { setError(cause instanceof Error ? cause.message : "No pudimos guardar las mediciones adicionales."); }
          finally { setSaving(false); }
        }}>Guardar mediciones adicionales</button>
      </section>}
    </> : <>
    <div className="consultation-section-banner flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between"><div><p className="nuth-eyebrow">Captura directa</p><h2 className="mt-1 text-2xl font-semibold text-[#173d36]">Mediciones</h2><p className="mt-2 max-w-2xl text-sm leading-6 text-[#718176]">Registra sólo lo que mediste hoy. Los campos vacíos no crean registros.</p></div><button type="button" className="nuth-button self-start sm:self-auto" disabled={saving} onClick={() => void saveValues()}>{saving ? <LoaderCircle className="animate-spin" size={16} /> : <Save size={16} />} {hasCalculatedResultsToPersist && !edited ? "Guardar resultados calculados" : "Guardar mediciones"}</button></div>
    <div className="mt-5 flex flex-col gap-3 sm:flex-row"><div className="consultation-search-field flex min-w-0 flex-1 items-center gap-2 rounded-xl border border-[#d6e2d9] bg-white px-3"><Search size={17} className="shrink-0 text-[#60766a]" /><input id="measurement-search" value={query} onChange={(event) => { setQuery(event.target.value); setView("register"); }} placeholder="Buscar una medición…" className="min-w-0 flex-1 bg-transparent py-3 text-sm outline-none" aria-label="Buscar una medición" /></div><button type="button" className="nuth-button-secondary shrink-0" onClick={profile ? openEditor : openFollowupEditor}><Settings2 size={16} /> Editar seguimiento</button><button type="button" className="nuth-button-secondary shrink-0" onClick={openEditor}><Settings2 size={16} /> Editar espacio</button></div>
    {viewNavigation}
    <div hidden={view !== "register"}>
    {normalizedQuery && <div className="mt-3 space-y-2 rounded-2xl border border-[#dfe5e1] bg-[#f8fbf8] p-3">{results.length ? results.map((item) => <CatalogRow key={item.id} measurement={item} selected={workspace.includes(item.id)} onAdd={() => addToWorkspace(item.id)} />) : <p className="p-2 text-sm text-[#718176]">No encontramos una medición disponible. Los laboratorios se registrarán en su propio módulo.</p>}</div>}

    <section className="consultation-panel-detail mt-6 rounded-2xl border border-[#dfe8e1] bg-[#f8fbf8] p-4" aria-label="Datos del expediente"><h3 className="text-base font-semibold text-[#173d36]">Datos del expediente</h3><p className="mt-1 text-sm leading-6 text-[#718176]">La estatura se conserva en la ficha del paciente y se utiliza en los cálculos de esta consulta. Puedes registrarla o corregirla desde el campo {heightMeasurement?.display_name || "Estatura"} del espacio de trabajo.</p><dl className="mt-3 grid min-w-0 gap-3 sm:grid-cols-2 xl:grid-cols-4"><div><dt className="text-xs font-semibold text-[#60766a]">Peso inicial</dt><dd className="mt-1 text-sm font-semibold text-[#173d36]">{patient.weight_kg != null ? `${patient.weight_kg} kg` : "Sin registrar"}</dd></div><div><dt className="text-xs font-semibold text-[#60766a]">Estatura actual en la ficha</dt><dd className="mt-1 text-sm font-semibold text-[#173d36]">{patient.height_cm != null ? `${patient.height_cm} cm` : "Sin registrar"}</dd></div><div><dt className="text-xs font-semibold text-[#60766a]">Edad en esta consulta</dt><dd className="mt-1 text-sm font-semibold text-[#173d36]">{age != null ? `${age} años` : "Sin registrar"}</dd></div><div><dt className="text-xs font-semibold text-[#60766a]">Sexo para ecuaciones</dt><dd className="mt-1 text-sm font-semibold text-[#173d36]">{equationSexLabel(patient.equation_sex)}</dd></div></dl></section>
    {profile && <p className="mt-4 text-sm font-semibold">Perfil de mediciones · {measurementProfiles[profile].label}</p>}
    <section className="mt-6"><div className="flex flex-wrap items-end justify-between gap-2"><div><h3 className="text-base font-semibold text-[#173d36]">{profile || hasFollowup ? "Seguimiento de este paciente" : "Espacio de trabajo"}</h3><p className="mt-1 text-sm text-[#718176]">{profile ? "Puedes ajustar los campos y su orden para las próximas consultas de este paciente." : hasFollowup ? "Estos campos se preparan para este paciente según su seguimiento habitual." : "Aún no hay seguimiento personalizado; se muestran tus mediciones habituales."}</p></div></div>{visibleWorkspaceMeasurements.length ? <MeasurementGrid measurements={visibleWorkspaceMeasurements} disabled={savingWorkspace} onMove={(from, to) => { const next = reorderMeasurements(workspace, catalog, from, to); if (next !== workspace) void persistWorkspace(next); }} renderField={(item) => <MeasurementField disabled={saving} measurement={item} value={item.code === "height" && values[item.id] === undefined && patient.height_cm != null ? String(patient.height_cm) : values[item.id]} previous={previousValues[item.id]} onChange={(value) => setValue(item.id, value)} />} /> : <p className="mt-3 rounded-xl border border-dashed border-[#cbd9ce] p-4 text-sm text-[#718176]">No hay mediciones activas para este paciente. Edita su seguimiento o agrega una medición al espacio.</p>}</section>
    <div className="mt-5 text-sm text-[#60766a]">{pregnancyFromInterview !== null ? <p>Situación de gestación: {pregnancyFromInterview ? "Embarazo" : "Sin gestación"} · de la entrevista.</p> : <label className="flex flex-wrap items-center gap-2">Situación de gestación en esta consulta<select disabled={saving} aria-label="Situación de gestación" className="nuth-input !w-auto max-w-full" value={pregnant === null ? "" : pregnant ? "yes" : "no"} onChange={(e) => { setPregnant(e.target.value === "" ? null : e.target.value === "yes"); setEdited(true); }}><option value="">Sin registrar</option><option value="no">Sin gestación / no aplica</option><option value="yes">Embarazo</option></select><span className="text-xs">Se necesita para comprobar si las referencias son aplicables.</span></label>}</div>
    {profile !== "pediatric" && profile !== "prenatal" && <BioimpedanceCapture consultation={consultation} onPendingChange={setBioPending} />}
    </div>
    {view === "results" && <section aria-label="Resultados de mediciones">
    {profileIndicators.length > 0 && <section className="mt-5 rounded-xl border p-4" aria-label="Indicadores del perfil">
      <h3 className="font-semibold">Indicadores del perfil</h3>
      <dl className="mt-2 grid gap-3 sm:grid-cols-2">{profileIndicators.map(indicator => <div key={indicator.label}>
        <dt className="text-sm font-semibold">{indicator.label}</dt>
        <dd className="text-sm">{indicator.result === undefined ? `Datos necesarios: ${indicator.needs}` : `${indicator.result.toLocaleString("es-MX", { maximumFractionDigits: 2 })} ${indicator.unit}`}</dd>
      </div>)}</dl>
    </section>}
    {profile !== "pediatric" && profile !== "prenatal" && <CalculationCatalog evaluations={visibleEvaluations} interpretations={interpretations} adding={savingWorkspace} onAddMissing={(ids) => void addCalculationMissing(ids)} />}
    </section>}
    </>}
    {(view === "history" || (!showPrenatal && (view === "charts" || (profile === "pediatric" && view === "register")))) && <MeasurementProfileHistory
      patientId={patient.id} profile={profile} view={view === "history" ? "history" : "charts"} revision={chartRevision} />}
    {notice && <p role="status" className="mt-4 rounded-xl bg-[#eaf3ec] px-4 py-3 text-sm text-[#315e4f]">{notice}</p>}
    {!editorOpen && error && <p role="alert" className="mt-4 rounded-xl bg-[#fbe9e5] px-4 py-3 text-sm text-[#963f32]">{error}</p>}
    {editorOpen && (
      <div className="fixed inset-0 z-50 flex items-end bg-[#173d36]/35 p-0 sm:items-center sm:justify-center sm:p-6"
        role="dialog" aria-modal="true" aria-label="Editar espacio de trabajo">
        <div className="max-h-[92dvh] w-full overflow-y-auto rounded-t-[28px] bg-white p-5 shadow-2xl sm:max-w-4xl sm:rounded-[28px] sm:p-7">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h3 className="mt-1 text-xl font-semibold text-[#173d36]">Editar espacio de trabajo</h3>
              <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-2 text-sm" aria-label="Prioridad de las mediciones">
                {Object.entries(measurementPriorityLabels).map(([level, label]) => <li key={level} className="inline-flex items-center gap-2">
                  <span className="measurement-priority-dot" data-priority={level} aria-hidden="true" />{label}
                </li>)}
              </ul>
            </div>
            <button type="button" className="rounded-lg p-2 text-[#60766a] hover:bg-[#edf5ef]" aria-label="Cerrar editor"
              disabled={savingWorkspace} onClick={() => { setEditorOpen(false); setError(""); }}><X size={18} /></button>
          </div>
          <div className="measurement-recommendation-panel mt-4 rounded-xl border p-3">
            <label className="grid gap-2 text-sm font-semibold">
              Agregar mediciones recomendadas
              <select className="nuth-input" value={methodPreset ?? draftProfile ?? ""} onChange={event => {
                const next = event.target.value;
                if (next === "body-fat" || next === "somatochart") setMethodPreset(next);
                else { setMethodPreset(null); setDraftProfile((next || null) as MeasurementProfile | null); }
                setDraftMethodCode(""); setExcludedRecommendations([]);
              }}>
                <option value="">Elige un perfil o un cálculo</option>
                <optgroup label="Perfiles de mediciones">{Object.entries(measurementProfiles).map(([key, item]) => <option key={key} value={key}>{item.label}</option>)}</optgroup>
                {methodPresetsAllowed && <optgroup label="Mediciones para cálculos">
                  <option value="body-fat">Porcentaje de grasa</option>
                  <option value="somatochart">Somatocarta · coordenadas</option>
                </optgroup>}
              </select>
            </label>
            {methodPreset && methods.length > 1 && <label className="mt-3 grid gap-2 text-sm font-semibold">
              Método de cálculo
              <select className="nuth-input" value={chosenMethod?.code ?? ""} onChange={event => { setDraftMethodCode(event.target.value); setExcludedRecommendations([]); }}>
                {methods.map(item => <option key={item.code} value={item.code}>{item.definition.methodName}</option>)}
              </select>
            </label>}
            {methodPreset && methods.length === 0 && <p className="mt-2 text-sm">Este cálculo todavía no tiene un método disponible en el catálogo.</p>}
            {recommendedIds.length > 0 && <>
              {draftProfile === "pediatric" && ageAtVisit === null && <p className="mt-2 text-sm">Elige las mediciones que correspondan a la edad del paciente.</p>}
              <ul className="my-3 flex flex-wrap gap-2" aria-label="Mediciones elegidas para agregar">
                {selectedRecommendationIds.map(id => {
                  const item = byId.get(id);
                  if (!item) return null;
                  const label = item.display_name || item.name;
                  const badge = measurementProfileBadge(item);
                  const priority = methodPreset ? "priority" : draftProfile ? measurementPriority(draftProfile, item.code, ageAtVisit) : "nonroutine";
                  return <li key={id} className={`flex items-center gap-1 rounded-full border py-1 pl-3 pr-1 text-sm ${badge ? badge.tone + "-catalog-tile" : ""}`}>
                    <span className="measurement-priority-dot" data-priority={priority} role="img" aria-label={measurementPriorityLabels[priority]} title={measurementPriorityLabels[priority]} />
                    <span>{label}</span>
                    <button type="button" className="rounded-full p-1 hover:bg-black/10" aria-label={`Quitar ${label} de las recomendaciones`}
                      onClick={() => setExcludedRecommendations(current => [...current, id])}><X size={14} aria-hidden="true" /></button>
                  </li>;
                })}
              </ul>
              <div className="flex flex-wrap items-center gap-2">
                <button type="button" className="nuth-button-secondary" disabled={!selectedRecommendationIds.length} onClick={() => addDraftFields(selectedRecommendationIds)}>
                  {methodPreset ? "Agregar mediciones del método" : `Agregar recomendadas de ${draftProfile ? measurementProfiles[draftProfile].label : ""}`}
                </button>
                {excludedRecommendations.length > 0 && <button type="button" className="nuth-button-secondary" onClick={() => setExcludedRecommendations([])}>Restaurar recomendaciones</button>}
              </div>
            </>}
          </div>
          <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]">
            <section aria-label="Tus mediciones">
              <h4 className="text-sm font-semibold text-[#173d36]">Tus mediciones</h4>
              <div className="mt-3 space-y-2">
                {draftIds.map((id, index) => {
                  const item = byId.get(id);
                  if (!item) return null;
                  const badge = measurementProfileBadge(item);
                  return <div key={id} className={`flex items-center gap-2 rounded-xl border p-2.5 ${badge ? badge.tone + "-catalog-tile" : "border-[#dfe5e1]"}`}>
                    <span className={`min-w-0 flex-1 text-sm font-medium ${badge ? "" : "text-[#173d36]"}`}>
                      {item.display_name || item.name}
                      {badge && <small className={badge.tone + "-catalog-badge mt-0.5 block w-fit"}>{badge.label}</small>}
                    </span>
                    <button type="button" aria-label={`Subir ${item.display_name}`} disabled={index === 0}
                      onClick={() => move(id, -1)} className="rounded-lg p-1.5 disabled:opacity-30"><ArrowUp size={15} /></button>
                    <button type="button" aria-label={`Bajar ${item.display_name}`} disabled={index === draftIds.length - 1}
                      onClick={() => move(id, 1)} className="rounded-lg p-1.5 disabled:opacity-30"><ArrowDown size={15} /></button>
                    {!(draftIsPrenatal && prenatalRequiredIds.includes(id)) && <button type="button" aria-label={`Quitar ${item.display_name}`}
                      onClick={() => setDraftWorkspace(current => current.filter(value => value !== id))}
                      className="rounded-lg p-1.5 hover:underline"><X size={15} /></button>}
                  </div>;
                })}
                {!draftIds.length && <p className="rounded-xl bg-[#f8fbf8] p-3 text-sm text-[#718176]">Agrega mediciones desde el catálogo.</p>}
              </div>
            </section>
            <section aria-label="Catálogo disponible">
              <h4 className="text-sm font-semibold text-[#173d36]">Catálogo disponible</h4>
              <div className="mt-3 space-y-4">
                <label className="grid gap-1 text-sm font-semibold">
                  Buscar en el catálogo
                  <input className="nuth-input" value={catalogQuery} onChange={event => setCatalogQuery(event.target.value)} placeholder="Ej. tricipital, cintura o prensión" />
                </label>
                {!filteredCatalog.length && <p className="text-sm">No encontramos mediciones con esa búsqueda.</p>}
                {prenatalCatalog.some(item => filteredCatalog.includes(item)) && <details
                  key={catalogQuery.trim() ? "gestacion-resultados" : "gestacion-categoria"}
                  open={catalogQuery.trim() ? true : undefined} className="measurement-catalog-category rounded-xl border p-3">
                  <summary className="cursor-pointer text-sm font-semibold">Datos de gestación</summary>
                  {!catalogQuery.trim() && <button type="button" className="nuth-button-secondary mt-3 !px-3 !py-2 !text-xs"
                    onClick={() => addDraftFields(idsForCodes([...prenatalCoreWorkspaceCodes, "physical_activity_level", ...prenatalOptionalWorkspaceCodes.previous_weight]))}>
                    Agregar datos prenatales básicos
                  </button>}
                  <div className="mt-3 space-y-2">{prenatalCatalog.filter(item => filteredCatalog.includes(item)).map(renderCatalogRow)}</div>
                </details>}
                {categoryGroups.map(group => {
                  const sections = catalogSectionsForGroup(filteredCatalog, group);
                  if (!sections.length) return null;
                  return <details key={group.title + (catalogQuery.trim() ? "-resultados" : "-categoria")}
                    open={catalogQuery.trim() ? true : undefined} className="measurement-catalog-category rounded-xl border p-3">
                    <summary className="cursor-pointer text-sm font-semibold">{group.title}</summary>
                    {sections.map(section => <div key={section.title} className="mt-3">
                      <p className="text-xs font-semibold text-[#60766a]">{section.title}</p>
                      <div className="mt-2 space-y-2">{section.measurements.map(renderCatalogRow)}</div>
                    </div>)}
                  </details>;
                })}
              </div>
            </section>
          </div>
          {error && <p role="alert" className="mt-4 rounded-xl bg-[#fbe9e5] px-4 py-3 text-sm text-[#963f32]">{error}</p>}
          <div className="mt-7 flex justify-end gap-3 border-t border-[#e5ece7] pt-5">
            <button type="button" className="nuth-button-secondary" disabled={savingWorkspace} onClick={() => { setEditorOpen(false); setError(""); }}>Cancelar</button>
            <button type="button" className="nuth-button" disabled={savingWorkspace} onClick={() => void saveEditedWorkspace()}>
              {savingWorkspace && <LoaderCircle className="animate-spin" size={16} />} Guardar cambios
            </button>
          </div>
        </div>
      </div>
    )}
    {followupEditorOpen && (
      <div className="fixed inset-0 z-50 flex items-end bg-[#173d36]/35 p-0 sm:items-center sm:justify-center sm:p-6" role="dialog" aria-modal="true" aria-label="Editar seguimiento del paciente">
        <div className="flex max-h-[92dvh] min-h-0 w-full flex-col overflow-hidden rounded-t-[28px] bg-white shadow-2xl sm:max-h-[calc(100dvh-3rem)] sm:max-w-xl sm:rounded-[28px]">
          <header className="flex shrink-0 items-start justify-between gap-4 border-b border-[#e5ece7] p-5 sm:px-7">
            <div>
              <p className="nuth-eyebrow">Configuración del paciente</p>
              <h3 className="mt-1 text-xl font-semibold text-[#173d36]">Editar seguimiento</h3>
            </div>
            <button type="button" className="shrink-0 rounded-lg p-2 text-[#60766a] hover:bg-[#edf5ef]" aria-label="Cerrar seguimiento" onClick={() => setFollowupEditorOpen(false)}><X size={18} /></button>
          </header>
          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 py-4 sm:px-7" role="region" aria-label="Mediciones disponibles para seguimiento" tabIndex={0}>
            <p className="text-sm leading-6 text-[#718176]">Elige qué mediciones de tu espacio habitual deseas seguir con {patient.full_name}. El orden seguirá tu espacio de trabajo.</p>
            <fieldset className="mt-5 space-y-2">
              <legend className="mb-2 text-sm font-semibold text-[#173d36]">Mediciones disponibles</legend>
              {workspaceMeasurements.length ? workspaceMeasurements.map((item) => (
                <label key={item.id} className="flex cursor-pointer items-center gap-3 rounded-xl border border-[#dfe5e1] p-3">
                  <input type="checkbox" checked={draftFollowup.includes(item.id)} onChange={(event) => setDraftFollowup((current) => event.target.checked ? [...current, item.id] : current.filter((id) => id !== item.id))} className="h-4 w-4 accent-[#315e4f]" />
                  <span className="min-w-0 flex-1 text-sm font-medium text-[#173d36]">{item.display_name || item.name}</span>
                  {item.unit && <span className="text-xs font-semibold text-[#52705f]">{item.unit}</span>}
                </label>
              )) : <p className="rounded-xl bg-[#f8fbf8] p-3 text-sm text-[#718176]">Primero agrega mediciones a tu espacio de trabajo.</p>}
            </fieldset>
          </div>
          <footer className="flex shrink-0 flex-wrap justify-end gap-3 border-t border-[#e5ece7] p-5 sm:px-7">
            <button type="button" className="nuth-button-secondary" disabled={savingFollowup} onClick={() => setFollowupEditorOpen(false)}>Cancelar</button>
            <button type="button" className="nuth-button" disabled={savingFollowup} onClick={() => void persistFollowup()}>{savingFollowup && <LoaderCircle className="animate-spin" size={16} />} Guardar seguimiento</button>
          </footer>
        </div>
      </div>
    )}
  </section>;
}
