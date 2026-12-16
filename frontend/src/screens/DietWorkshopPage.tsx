import { foodTargetsFor } from "@/src/features/supplements/targets";
import { useNuthrickTheme } from "@/src/features/theme/theme";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  CalendarRange,
  Check,
  ClipboardPenLine,
  LoaderCircle,
  LockKeyhole,
  Moon,
  Sun,
  Plus,
  Save,
  UserPlus,
} from "lucide-react";
import { Link, useLocation, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { ErrorState, LoadingState } from "@/src/components/ui/Status";
import { DietEnergyStep } from "@/src/components/diet/DietEnergyStep";
import { DietMacrosStep } from "@/src/components/diet/DietMacrosStep";
import { DietEquivalentsStep } from "@/src/components/diet/DietEquivalentsStep";
import { DietMealDistributionStep } from "@/src/components/diet/DietMealDistributionStep";
import { DietMenuStep } from "@/src/components/diet/DietMenuStep";
import { DietPlanReviewStep } from "@/src/components/diet/DietPlanReviewStep";
import { DietLibrary } from "@/src/components/diet/DietLibrary";
import { TextDietAI } from "@/src/components/diet/TextDietAI";
import { TextDietReviewStep } from "@/src/components/diet/TextDietReview";
import "@/src/components/diet/DietWorkshopDay.css";
import { PlanOrganization, canDeleteDraft } from "@/src/components/diet/PlanOrganization";
import { applyDietLibrary, createDietLibraryEditingDraft, restoreDietLibrary, saveFreeDietLibrary } from "@/src/services/dietLibrary";
import { libraryKind, type DietLibraryItem } from "@/src/features/diet-library/model";
import { withPatientSubstitutions } from "@/src/features/diet-review/preparation";
import type { FoodItem } from "@/src/types/domain";
import type { EnergyReferenceContext } from "@/src/features/diet-energy/model";
import { reconcileExchangePrescription } from "@/src/features/exchanges/model";
import { createMealDistribution, reconcileMealDistribution } from "@/src/features/meal-distribution/model";
import { reconcileDietMenu } from "@/src/features/menu/model";
import { reconcileMacroDistribution } from "@/src/features/macros/model";
import { changedDietPlanPatch, encodePersistedValue } from "@/src/features/diet-workshop/autosave";
import { workshopStage } from "@/src/features/diet-workshop/stage";
import { calculateAge, consultationLabel, formatPatientDate } from "@/src/features/patients/patientUtils";
import {
  createDietPlan,
  deleteDietDraft,
  getDietPlan,
  listDietPlans,
  listDietPlanVersions,
  loadDietReferenceData,
  publishDietPlanVersion,
  updateDietPlan,
  type DietReferenceData,
} from "@/src/services/dietPlans";
import { getPatient, listConsultations, listPatients } from "@/src/services/patients";
import type { Consultation, DietMenu, ExchangePrescription, MacroDistribution, MealDistribution, NutritionPlan, NutritionPlanVersion, Patient, PlanEnergyCalculation } from "@/src/types/domain";

const steps = [
  { id: "energy", label: "Objetivo energético", shortLabel: "Energía" },
  { id: "macros", label: "Macronutrientes", shortLabel: "Macros", ready: false },
  { id: "equivalents", label: "Equivalentes", shortLabel: "Equivalentes", ready: false },
  { id: "meals", label: "Tiempos de comida", shortLabel: "Tiempos", ready: false },
  { id: "menu", label: "Menú", shortLabel: "Menú", ready: false },
  { id: "review", label: "Revisión", shortLabel: "Revisión" },
] as const;

function consultationStatus(consultation: Consultation) {
  if (consultation.status === "draft") return "Borrador";
  if (consultation.status === "completed") return "Completada";
  return "Cancelada";
}

function planStatus(plan: NutritionPlan) {
  if (plan.status === "draft") return "Borrador";
  if (plan.status === "active") return "Activo";
  return "Archivado";
}

const exchangeTargetsFor = foodTargetsFor;

function ConsultationChoice({
  consultation,
  selected,
  onSelect,
}: {
  consultation: Consultation;
  selected: boolean;
  onSelect: () => void;
}) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      onClick={onSelect}
      className={`flex w-full items-start gap-3 rounded-2xl border p-4 text-left transition ${selected ? "border-[#719381] bg-[#edf5ef]" : "border-[#dfe6e1] bg-white hover:border-[#aabdb2]"}`}
    >
      <span className={`mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full border ${selected ? "border-[#3d705d] bg-[#3d705d] text-white" : "border-[#bdcac2] text-transparent"}`}>
        <Check size={12} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block font-semibold text-[#24463b]">{consultationLabel(consultation)}</span>
        <span className="mt-1 block text-sm text-[#64756d]">{formatPatientDate(consultation.consultation_date)}</span>
      </span>
      <span className="rounded-full bg-white px-2.5 py-1 text-[11px] font-semibold text-[#607269]">{consultationStatus(consultation)}</span>
    </button>
  );
}

function SourcePicker({
  patient,
  consultations,
  selectedId,
  busy,
  error,
  onSelect,
  onCreate,
}: {
  patient: Patient;
  consultations: Consultation[];
  selectedId: string | null;
  busy: boolean;
  error?: string;
  onSelect: (id: string | null) => void;
  onCreate: (consultationId: string | null) => void;
}) {
  return (
    <div className="mx-auto max-w-4xl">
      <Link to={`/app/patients/${patient.id}`} className="inline-flex items-center gap-2 text-sm font-semibold text-[#3d705d]">
        <ArrowLeft size={16} /> Volver a la ficha
      </Link>
      <header className="mt-5 rounded-[28px] bg-[#173d36] p-6 text-white sm:p-8">
        <p className="text-xs font-bold uppercase tracking-[.16em] text-[#efbd6b]">Taller de dietas</p>
        <h1 className="mt-2 text-3xl font-semibold">Elige la fuente del plan</h1>
        <p className="mt-3 text-sm leading-6 text-white/70">Paciente seleccionado: <strong className="text-white">{patient.full_name}</strong></p>
      </header>
      <section className="mt-5 rounded-[24px] border border-[#dfe6e1] bg-white p-5 sm:p-7">
        <h2 className="text-xl font-semibold text-[#173d36]">¿Qué consulta quieres utilizar como fuente?</h2>
        <p className="mt-2 text-sm leading-6 text-[#718078]">El Taller sólo leerá los datos guardados en esa consulta. No modificará el expediente.</p>
        {error && <p role="alert" className="mt-4 rounded-xl bg-[#fbe9e5] px-4 py-3 text-sm text-[#963f32]">{error}</p>}
        {consultations.length ? (
          <div className="mt-5 space-y-3" role="radiogroup" aria-label="Consulta fuente">
            {consultations.map((consultation) => (
              <ConsultationChoice key={consultation.id} consultation={consultation} selected={selectedId === consultation.id} onSelect={() => onSelect(consultation.id)} />
            ))}
          </div>
        ) : (
          <div className="mt-5 rounded-2xl border border-dashed border-[#cdd9d1] bg-[#fbfcfa] p-6 text-center">
            <CalendarRange className="mx-auto text-[#789087]" size={22} />
            <p className="mt-3 font-semibold text-[#355c4e]">Este paciente todavía no tiene consultas.</p>
            <p className="mt-1 text-sm text-[#74817d]">Puedes comenzar un plan sin consulta y asignar una fuente después.</p>
          </div>
        )}
        <div className="mt-6 flex flex-col-reverse gap-3 border-t border-[#e8ede9] pt-5 sm:flex-row sm:justify-end">
          <button type="button" disabled={busy} className="nuth-button-secondary justify-center" onClick={() => onCreate(null)}>
            Crear plan sin consulta
          </button>
          {consultations.length > 0 && (
            <button type="button" disabled={busy || !selectedId} className="nuth-button justify-center" onClick={() => onCreate(selectedId)}>
              {busy ? <LoaderCircle size={16} className="animate-spin" /> : <ClipboardPenLine size={16} />}
              Abrir taller
            </button>
          )}
        </div>
      </section>
    </div>
  );
}

function PlanContextHeader({
  plan,
  patient,
  consultation,
  onChangeContext,
  onSaveAndExit,
  compact = false,
  appearanceControl,
}: {
  plan: NutritionPlan;
  patient: Patient | null;
  consultation: Consultation | null;
  onChangeContext: () => void;
  onSaveAndExit: () => void;
  compact?: boolean;
  appearanceControl?: React.ReactNode;
}) {
  if (compact) return (
    <header className="energy-context">
      <div className="energy-context-copy">
        <p>Taller de dietas</p>
        <h2>{patient?.full_name || "Sin asignar"}</h2>
        <p className="energy-context-meta"><span>Consulta fuente</span>: {consultation ? formatPatientDate(consultation.consultation_date) : "Sin asignar"} · {planStatus(plan)}</p>
      </div>
      <div className="energy-context-actions">
        {appearanceControl}
        <button type="button" onClick={onChangeContext}>{patient ? <CalendarRange size={15} /> : <UserPlus size={15} />}{patient ? "Cambiar consulta" : "Asignar paciente"}</button>
      </div>
    </header>
  );
  return (
    <header className="sticky top-20 z-10 rounded-[22px] border border-[#d7e1da] bg-white/95 p-4 shadow-[0_12px_35px_rgba(23,61,54,.08)] backdrop-blur sm:p-5">
      <div className="flex flex-col gap-4 xl:flex-row xl:items-center xl:justify-between">
        <div className="min-w-0">
          <p className="nuth-eyebrow">Taller de dietas</p>
          <div className="mt-3 grid gap-3 sm:grid-cols-3 sm:gap-6">
            <div className="min-w-0">
              <p className="text-[10px] font-bold uppercase tracking-wide text-[#8a9690]">Paciente</p>
              <p className="mt-1 truncate text-sm font-semibold text-[#23473b]">{patient?.full_name || "Sin asignar"}</p>
            </div>
            <div className="min-w-0">
              <p className="text-[10px] font-bold uppercase tracking-wide text-[#8a9690]">Consulta fuente</p>
              <p className="mt-1 truncate text-sm font-semibold text-[#23473b]">{consultation ? formatPatientDate(consultation.consultation_date) : "Sin asignar"}</p>
            </div>
            <div className="min-w-0">
              <p className="text-[10px] font-bold uppercase tracking-wide text-[#8a9690]">Plan</p>
              <p className="mt-1 truncate text-sm font-semibold text-[#23473b]">{plan.title} · {planStatus(plan)}</p>
            </div>
          </div>
        </div>
        <div className="flex shrink-0 flex-wrap gap-2">
          <button type="button" className="nuth-button-secondary !px-3 !py-2.5 !text-xs" onClick={onChangeContext}>
            {patient ? <CalendarRange size={15} /> : <UserPlus size={15} />}
            {patient ? "Cambiar consulta" : "Asignar paciente"}
          </button>
          <button type="button" className="nuth-button !px-3 !py-2.5 !text-xs" onClick={onSaveAndExit}>
            <Save size={15} />
            Guardar y salir
          </button>
        </div>
      </div>
    </header>
  );
}

type WorkshopStep = (typeof steps)[number]["id"];

function WorkshopNavigation({ activeStep, onSelect }: { activeStep: WorkshopStep; onSelect: (step: WorkshopStep) => void }) {
  const activeIndex = steps.findIndex((step) => step.id === activeStep);
  return (
    <nav className="mt-5 overflow-x-auto rounded-2xl border border-[#dfe6e1] bg-white p-1.5" aria-label="Secciones del Taller de dietas">
      <select className="workshop-step-picker" aria-label="Ir a un paso del Taller" value={activeStep}
        onChange={event => onSelect(event.target.value as WorkshopStep)}>
        {steps.map((step, index) => <option key={step.id} value={step.id}>{index + 1} de {steps.length} · {step.shortLabel}</option>)}
      </select>
      <ol className="flex min-w-max gap-1">
        {steps.map((step, index) => {
          // Review is deliberately available even with pending work: it is the
          // place that explains what still needs clinical confirmation.
          const ready = true;
          const current = activeStep === step.id;
          const completed = ready && index < activeIndex;
          return (
          <li key={step.id}>
            <button
              type="button"
              disabled={!ready}
              aria-label={step.label}
              aria-current={current ? "step" : undefined}
              onClick={() => onSelect(step.id)}
              className={`flex items-center gap-2 rounded-xl px-3 py-2.5 text-sm font-semibold transition sm:px-4 ${current && ready ? "bg-[#173d36] text-white shadow-sm" : completed ? "bg-[#eaf3ec] text-[#315e4f]" : ready ? "text-[#537266] hover:bg-[#f4f8f5]" : "cursor-not-allowed text-[#98a39e]"}`}
            >
              <span className={`grid h-5 w-5 place-items-center rounded-full text-[10px] ${current && ready ? "bg-white/20 text-white" : completed ? "bg-[#3d705d] text-white" : ready ? "bg-[#e8f0eb] text-[#477363]" : "bg-[#e9eeea] text-[#89958f]"}`}>{completed ? <Check size={12} /> : index + 1}</span>
              {step.shortLabel}
              {!ready && <LockKeyhole size={12} aria-label="Próximamente" />}
            </button>
          </li>
          );
        })}
      </ol>
    </nav>
  );
}

function ContextEditor({
  currentPatient,
  patients,
  consultations,
  selectedPatientId,
  selectedConsultationId,
  busy,
  onPatient,
  onConsultation,
  onCancel,
  onSave,
}: {
  currentPatient: Patient | null;
  patients: Patient[];
  consultations: Consultation[];
  selectedPatientId: string;
  selectedConsultationId: string;
  busy: boolean;
  onPatient: (id: string) => void;
  onConsultation: (id: string) => void;
  onCancel: () => void;
  onSave: () => void;
}) {
  return (
    <section className="mt-4 rounded-[22px] border border-[#d7e1da] bg-[#f9fbf8] p-5" aria-label={currentPatient ? "Cambiar consulta fuente" : "Asignar paciente al plan"}>
      <div className="grid gap-4 md:grid-cols-2">
        <label className="text-sm font-semibold text-[#315e4f]">
          Paciente
          <select className="nuth-input mt-2" value={selectedPatientId} disabled={Boolean(currentPatient) || busy} onChange={(event) => onPatient(event.target.value)}>
            {!selectedPatientId && <option value="">Selecciona un paciente</option>}
            {patients.map((patient) => <option key={patient.id} value={patient.id}>{patient.full_name}</option>)}
          </select>
        </label>
        <label className="text-sm font-semibold text-[#315e4f]">
          Consulta fuente
          <select className="nuth-input mt-2" value={selectedConsultationId} disabled={!selectedPatientId || busy} onChange={(event) => onConsultation(event.target.value)}>
            <option value="">Sin consulta</option>
            {consultations.map((consultation) => <option key={consultation.id} value={consultation.id}>{consultationLabel(consultation)} · {formatPatientDate(consultation.consultation_date)}</option>)}
          </select>
        </label>
      </div>
      <div className="mt-4 flex justify-end gap-2">
        <button type="button" className="nuth-button-secondary" disabled={busy} onClick={onCancel}>Cancelar</button>
        <button type="button" className="nuth-button" disabled={busy || !selectedPatientId} onClick={onSave}>{busy && <LoaderCircle size={16} className="animate-spin" />}Guardar contexto</button>
      </div>
    </section>
  );
}

function WorkshopLanding({ busy, onCreate }: { busy: boolean; onCreate: () => void }) {
  return (
    <div className="w-full min-w-0">
      <header className="rounded-[28px] bg-[#173d36] p-6 text-white sm:p-8">
        <p className="text-xs font-bold uppercase tracking-[.16em] text-[#efbd6b]">Espacio clínico</p>
        <div className="mt-2 flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="text-3xl font-semibold">Taller de dietas</h1>
            <p className="mt-3 max-w-2xl text-sm leading-6 text-white/70">Prepara planes libres o continúa los borradores vinculados a tus pacientes.</p>
          </div>
          <button type="button" className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#efbd6b] px-4 py-3 text-sm font-semibold text-[#173d36]" disabled={busy} onClick={onCreate}>
            {busy ? <LoaderCircle size={16} className="animate-spin" /> : <Plus size={16} />} Nuevo plan libre
          </button>
        </div>
      </header>
    </div>
  );
}

export function DietWorkshopPage() {
  const { dietPlanId } = useParams();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const location = useLocation();
  const requestedPatientId = searchParams.get("patientId");
  const requestedConsultationId = searchParams.get("consultationId");
  const libraryEditId = searchParams.get("libraryEdit");
  const libraryEditRevision = Number(searchParams.get("libraryRevision"));
  const creatingDirect = useRef(false);
  const [plan, setPlan] = useState<NutritionPlan | null>(null);
  const [patient, setPatient] = useState<Patient | null>(null);
  const [consultation, setConsultation] = useState<Consultation | null>(null);
  const [consultations, setConsultations] = useState<Consultation[]>([]);
  const [plans, setPlans] = useState<NutritionPlan[]>([]);
  const [versions, setVersions] = useState<NutritionPlanVersion[]>([]);
  const [patients, setPatients] = useState<Patient[]>([]);
  const [reference, setReference] = useState<DietReferenceData | null>(null);
  const [title, setTitle] = useState("Plan nutricional");
  const [savedTitle, setSavedTitle] = useState("Plan nutricional");
  const [selectedConsultationId, setSelectedConsultationId] = useState<string | null>(null);
  const [contextEditor, setContextEditor] = useState(false);
  const [contextPatientId, setContextPatientId] = useState("");
  const [contextConsultationId, setContextConsultationId] = useState("");
  const [loading, setLoading] = useState(true);
  const [referenceLoading, setReferenceLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const pendingEnergyCalculation = useRef<PlanEnergyCalculation | null>(null);
  const pendingMacroDistribution = useRef<MacroDistribution | null>(null);
  const pendingExchangePrescription = useRef<ExchangePrescription | null>(null);
  const pendingMealDistribution = useRef<MealDistribution | null>(null);
  const pendingDietMenu = useRef<DietMenu | null>(null);
  const planRef = useRef<NutritionPlan | null>(null);
  const planSaveQueue = useRef<Promise<unknown>>(Promise.resolve());
  const publishIdempotencyKey = useRef<string | null>(null);
  const publishTextRequest = useRef<string | null>(null);
  const [appearance, setAppearance] = useNuthrickTheme();
  const [activeStep, setActiveStep] = useState<WorkshopStep>("energy");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [libraryEpoch, setLibraryEpoch] = useState(0);
  const [exitDestination, setExitDestination] = useState<string | null>(null);
  const [exitBusy, setExitBusy] = useState(false);
  const [exitError, setExitError] = useState("");
  const [versionsLoaded, setVersionsLoaded] = useState(false);
  const deletingDraft = useRef(false);

  useEffect(() => { planRef.current = plan; }, [plan]);

  const savePlanPatch = useCallback((patch: Parameters<typeof updateDietPlan>[1]) => {
    const run = async () => {
      const current = planRef.current;
      if (!current) throw new Error("No pudimos encontrar el plan que intentas guardar.");
      const menuSource = pendingDietMenu.current ?? current.diet_menu;
      const reconciledPatch = patch.meal_distribution && menuSource && !patch.diet_menu
        ? { ...patch, diet_menu: reconcileDietMenu(menuSource, patch.meal_distribution) }
        : patch;
      const changed = changedDietPlanPatch(current, reconciledPatch);
      if (!Object.keys(changed).length) return current;
      const updated = await updateDietPlan(current.id, changed, current.draft_revision ?? 1);
      planRef.current = updated;
      setPlan(updated);
      return updated;
    };
    const task = planSaveQueue.current.then(run, run);
    planSaveQueue.current = task.catch(() => undefined);
    return task;
  }, []);

  const clearPendingIfSaved = <T,>(pending: { current: T | null }, saved: T) => {
    if (pending.current && encodePersistedValue(pending.current) === encodePersistedValue(saved)) pending.current = null;
  };

  const loadPatientContext = useCallback(async (patientId: string, consultationId?: string | null) => {
    const [nextPatient, nextConsultations] = await Promise.all([getPatient(patientId), listConsultations(patientId)]);
    if (!nextPatient) throw new Error("No encontramos este paciente o no tienes autorización para verlo.");
    const nextConsultation = consultationId ? nextConsultations.find((item) => item.id === consultationId) : null;
    if (consultationId && !nextConsultation) throw new Error("La consulta seleccionada no pertenece a este paciente o ya no está disponible.");
    setPatient(nextPatient);
    setConsultations(nextConsultations);
    setConsultation(nextConsultation ?? null);
    setSelectedConsultationId(nextConsultation?.id ?? nextConsultations[0]?.id ?? null);
    return { patient: nextPatient, consultations: nextConsultations, consultation: nextConsultation ?? null };
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      if (dietPlanId) {
        setVersionsLoaded(false);
        setVersions([]);
        const nextPlan = await getDietPlan(dietPlanId);
        if (!nextPlan) throw new Error("No encontramos este plan o no tienes autorización para verlo.");
        setPlan(nextPlan);
        setActiveStep(workshopStage(nextPlan));
        setTitle(nextPlan.title);
        setSavedTitle(nextPlan.title);
        if (nextPlan.patient_id) await loadPatientContext(nextPlan.patient_id, nextPlan.consultation_id);
        else {
          setPatient(null);
          setConsultation(null);
          setConsultations([]);
        }
        return;
      }
      if (requestedPatientId) {
        const context = await loadPatientContext(requestedPatientId, requestedConsultationId);
        if (requestedConsultationId && context.consultation) {
          if (creatingDirect.current) return;
          creatingDirect.current = true;
          const reusable = (await listDietPlans()).find((item) => item.patient_id === requestedPatientId && item.consultation_id === requestedConsultationId && canDeleteDraft(item));
          const next = reusable ?? await createDietPlan({ patientId: requestedPatientId, consultationId: requestedConsultationId });
          navigate(`/app/diet-workshop/${next.id}`, { replace: true });
        }
        return;
      }
      setPlans(await listDietPlans());
    } catch (cause) {
      creatingDirect.current = false;
      setError(cause instanceof Error ? cause.message : "No pudimos abrir el Taller de dietas.");
    } finally {
      setLoading(false);
    }
  }, [dietPlanId, loadPatientContext, navigate, requestedConsultationId, requestedPatientId]);

  useEffect(() => {
    const timer = window.setTimeout(() => void load(), 0);
    return () => window.clearTimeout(timer);
  }, [load]);

  useEffect(() => {
    if (!plan?.consultation_id) return;
    let active = true;
    const timer = window.setTimeout(() => {
      setReferenceLoading(true);
      void loadDietReferenceData(plan.consultation_id!)
        .then((data) => { if (active) setReference(data); })
        .catch((cause) => { if (active) setError(cause instanceof Error ? cause.message : "No pudimos leer los datos de referencia."); })
        .finally(() => { if (active) setReferenceLoading(false); });
    }, 0);
    return () => { active = false; window.clearTimeout(timer); };
  }, [plan?.consultation_id]);

  useEffect(() => {
    const planId = plan?.id;
    if (!planId) return;
    let active = true;
    void listDietPlanVersions(planId)
      .then((value) => { if (active) { setVersions(value); setVersionsLoaded(true); } })
      .catch((cause) => { if (active) setError(cause instanceof Error ? cause.message : "No pudimos cargar el historial de publicaciones."); });
    return () => { active = false; };
  }, [plan?.id]);

  useEffect(() => {
    if (!plan || title.trim() === savedTitle || !title.trim()) return;
    const timer = window.setTimeout(() => {
      if (deletingDraft.current) return;
      void savePlanPatch({ title })
        .then((updated) => { setSavedTitle(updated.title); setNotice("Borrador guardado."); })
        .catch((cause) => setError(cause instanceof Error ? cause.message : "No pudimos guardar el título."))
    }, 700);
    return () => window.clearTimeout(timer);
  }, [plan, savePlanPatch, savedTitle, title]);

  useEffect(() => {
    const warn = (event: BeforeUnloadEvent) => {
      if (plan && plan.status === "draft") {
        event.preventDefault();
        event.returnValue = "";
      }
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [plan]);

  useEffect(() => {
    if (!plan) return;
    const interceptNavigation = (event: MouseEvent) => {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const anchor = (event.target as Element | null)?.closest?.("a[href]") as HTMLAnchorElement | null;
      if (!anchor || anchor.hasAttribute("download") || anchor.getAttribute("target") === "_blank") return;
      const destination = new URL(anchor.href, window.location.href);
      if (destination.origin !== window.location.origin) return;
      const current = `${location.pathname}${location.search}${location.hash}`;
      const next = `${destination.pathname}${destination.search}${destination.hash}`;
      if (next === current || (destination.pathname === location.pathname && destination.search === location.search)) return;
      event.preventDefault();
      event.stopPropagation();
      setExitDestination(next);
    };
    document.addEventListener("click", interceptNavigation, true);
    return () => document.removeEventListener("click", interceptNavigation, true);
  }, [plan, location.pathname, location.search, location.hash]);

  const create = async (patientId: string | null, consultationId: string | null) => {
    setBusy(true);
    setError("");
    try {
      const reusable = patientId && consultationId
        ? (await listDietPlans()).find((item) => item.patient_id === patientId && item.consultation_id === consultationId && canDeleteDraft(item))
        : null;
      const next = reusable ?? await createDietPlan({ patientId, consultationId });
      navigate(`/app/diet-workshop/${next.id}`);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "No pudimos crear el borrador.");
    } finally {
      setBusy(false);
    }
  };

  const saveTitle = async () => {
    if (!plan) return null;
    if (!title.trim()) {
      setError("Escribe un nombre para guardar el plan.");
      return null;
    }
    if (title.trim() === savedTitle) return plan;
    const updated = await savePlanPatch({ title });
    setSavedTitle(updated.title);
    return updated;
  };

  const openContextEditor = async () => {
    setError("");
    setContextPatientId(patient?.id ?? "");
    setContextConsultationId(consultation?.id ?? "");
    if (!patient) {
      setBusy(true);
      try {
        const result = await listPatients({ status: "active", pageSize: 100, sort: "name_asc" });
        setPatients(result.rows);
      } catch (cause) {
        setError(cause instanceof Error ? cause.message : "No pudimos cargar los pacientes.");
      } finally {
        setBusy(false);
      }
    } else setPatients([patient]);
    setContextEditor(true);
  };

  const chooseContextPatient = async (patientId: string) => {
    setContextPatientId(patientId);
    setContextConsultationId("");
    if (!patientId) return setConsultations([]);
    setBusy(true);
    try { setConsultations(await listConsultations(patientId)); }
    catch (cause) { setError(cause instanceof Error ? cause.message : "No pudimos cargar las consultas."); }
    finally { setBusy(false); }
  };

  const saveContext = async () => {
    if (!plan || !contextPatientId) return;
    setBusy(true);
    setError("");
    try {
      const available = await listConsultations(contextPatientId);
      if (contextConsultationId && !available.some((item) => item.id === contextConsultationId))
        throw new Error("La consulta seleccionada no pertenece a este paciente o ya no está disponible.");
      await savePlanPatch({ patient_id: contextPatientId, consultation_id: contextConsultationId || null });
      if (!contextConsultationId) setReference(null);
      await loadPatientContext(contextPatientId, contextConsultationId || null);
      setContextEditor(false);
      setNotice("Contexto del plan actualizado.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "No pudimos actualizar el contexto del plan.");
    } finally {
      setBusy(false);
    }
  };

  const flushPendingDraft = async () => {
    const titled = await saveTitle();
    if (!titled) throw new Error("Escribe un nombre para guardar el plan.");
    await planSaveQueue.current;
    const saved = planRef.current ?? titled;
    const pendingEnergy = pendingEnergyCalculation.current;
    const pendingMacros = pendingMacroDistribution.current;
    if (!pendingEnergy && !pendingMacros && !pendingExchangePrescription.current && !pendingMealDistribution.current && !pendingDietMenu.current) return saved;
    const nextTarget = pendingEnergy?.prescribed_target_kcal ?? saved.target_calories;
    const nextEnergyWeight = pendingEnergy?.inputs.weight_kg.value ?? saved.energy_calculation?.inputs.weight_kg.value ?? null;
    const macroToSave = pendingMacros
      ? (nextTarget ? reconcileMacroDistribution(pendingMacros, nextTarget, nextEnergyWeight) : pendingMacros)
      : pendingEnergy && saved.macro_distribution && nextTarget
        ? reconcileMacroDistribution(saved.macro_distribution, nextTarget, nextEnergyWeight)
        : undefined;
    const nextExchangeTargets = exchangeTargetsFor({ target_calories: nextTarget, macro_distribution: macroToSave ?? saved.macro_distribution });
    const exchangeToSave = pendingExchangePrescription.current
      ? (nextExchangeTargets ? reconcileExchangePrescription(pendingExchangePrescription.current, nextExchangeTargets) : pendingExchangePrescription.current)
      : saved.exchange_prescription && nextExchangeTargets ? reconcileExchangePrescription(saved.exchange_prescription, nextExchangeTargets) : undefined;
    const mealSource = pendingMealDistribution.current ?? saved.meal_distribution;
    const mealToSave = mealSource && exchangeToSave ? reconcileMealDistribution(mealSource, exchangeToSave) : mealSource ?? undefined;
    const menuSource = pendingDietMenu.current ?? saved.diet_menu;
    const menuToSave = menuSource && mealToSave ? reconcileDietMenu(menuSource, mealToSave) : menuSource ?? undefined;
    const updated = await savePlanPatch({
      ...(pendingEnergy ? { energy_calculation: pendingEnergy, target_calories: pendingEnergy.prescribed_target_kcal } : {}),
      ...(macroToSave ? { macro_distribution: macroToSave } : {}),
      ...(exchangeToSave ? { exchange_prescription: exchangeToSave } : {}),
      ...(mealToSave ? { meal_distribution: mealToSave } : {}),
      ...(menuToSave ? { diet_menu: menuToSave } : {}),
    });
    pendingEnergyCalculation.current = null;
    pendingMacroDistribution.current = null;
    pendingExchangePrescription.current = null;
    pendingMealDistribution.current = null;
    pendingDietMenu.current = null;
    return updated;
  };

  const publishVersion = async (foods: FoodItem[], textDiet?: NonNullable<NutritionPlan["text_diet"]>) => {
    setPublishing(true);
    setError("");
    try {
      let saved = await flushPendingDraft();
      if (textDiet) {
        const request = JSON.stringify({ ...textDiet, reviewed_at: null, shopping_list: textDiet.shopping_list ? { ...textDiet.shopping_list, reviewed_at: null } : undefined });
        if (request !== publishTextRequest.current) {
          publishIdempotencyKey.current = null;
          publishTextRequest.current = request;
        }
        saved = await savePlanPatch({ text_diet: textDiet });
      }
      if (saved.diet_menu && !saved.text_diet) {
        saved = await savePlanPatch({ diet_menu: withPatientSubstitutions(saved.diet_menu, foods) });
      }
      const idempotencyKey = publishIdempotencyKey.current ?? crypto.randomUUID();
      publishIdempotencyKey.current = idempotencyKey;
      const result = await publishDietPlanVersion({ planId: saved.id, expectedDraftRevision: saved.draft_revision ?? 1, idempotencyKey });
      const [updated, history] = await Promise.all([getDietPlan(saved.id), listDietPlanVersions(saved.id)]);
      if (updated) { planRef.current = updated; setPlan(updated); }
      setVersions(history);
      publishIdempotencyKey.current = null;
      setNotice(result.already_current ? `La versión vigente v${result.version_number} ya contiene este plan.` : `Versión ${result.version_number} publicada.`);
      return true;
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "No pudimos publicar la versión del plan.");
      return false;
    } finally {
      setPublishing(false);
    }
  };

  const editLibraryInWorkshop = async (item: DietLibraryItem) => {
    if (planRef.current) await flushPendingDraft();
    const created = await createDietLibraryEditingDraft(item);
    setActiveStep("energy");
    navigate(`/app/diet-workshop/${created.id}?libraryEdit=${item.id}&libraryRevision=${item.revision}`);
  };
  const saveFreeTemplate = async (draft: NonNullable<NutritionPlan["text_diet"]>) => {
    setPublishing(true);
    try {
      await flushPendingDraft();
      const saved = await savePlanPatch({ text_diet: draft });
      await saveFreeDietLibrary(saved);
    } finally { setPublishing(false); }
  };
  if (loading) return <LoadingState label="Preparando Taller de dietas…" />;
  if (error && !plan && !patient && !plans.length) return <ErrorState message={error} onRetry={() => void load()} />;
  if (!dietPlanId && requestedPatientId && patient) {
    return <SourcePicker patient={patient} consultations={consultations} selectedId={selectedConsultationId} busy={busy} error={error} onSelect={setSelectedConsultationId} onCreate={(consultationId) => void create(patient.id, consultationId)} />;
  }
  if (!dietPlanId && !requestedPatientId) return <div className="mx-auto w-full max-w-6xl space-y-5"><WorkshopLanding busy={busy} onCreate={() => void create(null, null)} /><PlanOrganization plans={plans} onChange={setPlans} onCreate={() => void create(null, null)}/><div id="diet-library"><DietLibrary onEdit={editLibraryInWorkshop}/></div></div>;
  if (!plan) return <ErrorState message={error || "No pudimos abrir este plan."} onRetry={() => void load()} />;

  const cardLayout = activeStep === "energy" || activeStep === "macros" || activeStep === "equivalents" || activeStep === "meals" || (activeStep === "menu" && !plan.text_diet) || (activeStep === "review" && !plan.text_diet);
  const exitTarget = patient ? `/app/patients/${patient.id}` : "/app/diet-workshop";
  const saveAndExit = () => { setExitError(""); setExitDestination(exitTarget); };
  const confirmExit = async (discard: boolean) => {
    if (!exitDestination || exitBusy) return;
    setExitBusy(true);
    setExitError("");
    try {
      if (discard) {
        deletingDraft.current = true;
        await planSaveQueue.current;
        const current = planRef.current ?? plan;
        await deleteDietDraft(current.id, current.draft_revision ?? 1);
      } else {
        await flushPendingDraft();
      }
      navigate(exitDestination);
    } catch (cause) {
      deletingDraft.current = false;
      setExitError(cause instanceof Error ? cause.message : "No pudimos salir del plan.");
    } finally {
      setExitBusy(false);
    }
  };
  const energyReference: EnergyReferenceContext = {
    weightKg: reference?.weight?.value ?? patient?.weight_kg ?? null,
    heightCm: reference?.height?.value ?? patient?.height_cm ?? null,
    ageYears: patient?.birth_date ? calculateAge(patient.birth_date, consultation ? new Date(consultation.consultation_date) : new Date()) : null,
    equationSex: patient?.equation_sex ?? null,
    weightSource: reference?.weight ? "consultation" : patient?.weight_kg !== null && patient?.weight_kg !== undefined ? "patient" : undefined,
    heightSource: reference?.height ? "consultation" : patient?.height_cm !== null && patient?.height_cm !== undefined ? "patient" : undefined,
  };
  const selectStep = async (step: WorkshopStep) => {
    const previousStep = activeStep;
    try {
      const current = await flushPendingDraft();
      if (step === "menu" && !current.meal_distribution) await savePlanPatch({ meal_distribution: createMealDistribution() });
      setActiveStep(step);
      await savePlanPatch({ last_workshop_step: step });
    } catch (cause) { setActiveStep(previousStep); setError((cause as Error).message); }
  };
  const energyReferenceWeightKg = plan.energy_calculation?.inputs.weight_kg.value ?? null;
  const exchangeTargets = exchangeTargetsFor(plan);
  const acceptLibraryUpdate = (updated: NutritionPlan) => {
    planRef.current = updated;
    setPlan(updated);
    setLibraryEpoch(value => value + 1);
    void selectStep(updated.text_diet ? "review" : "equivalents");
    setNotice(updated.text_diet ? updated.patient_id ? "Copia cargada. Revisa y aprueba las dietas antes de usarlas con este paciente." : "Copia cargada. Revisa y aprueba las dietas como plan libre." : "Borrador actualizado. Revisa equivalentes, tiempos, opciones y sustituciones antes de publicar.");
  };
  const applyLibrary = async (item: DietLibraryItem, token: string, targetMode: "preserve" | "reference") => {
    const saved = await flushPendingDraft();
    await planSaveQueue.current;
    acceptLibraryUpdate(await applyDietLibrary(item, planRef.current ?? saved, token, targetMode));
  };
  const restoreLibrary = async (token: string) => {
    const saved = await flushPendingDraft();
    await planSaveQueue.current;
    acceptLibraryUpdate(await restoreDietLibrary(planRef.current ?? saved, token));
  };
  const planTools = <>
          <section className="rounded-2xl border border-[#dfe6e1] bg-white px-4 py-3 sm:px-5">
            <label className="block text-sm font-semibold text-[#315e4f]" htmlFor="diet-plan-title">{plan.diet_menu?.week_plan?.days.length ? `Nombre de ${libraryKind(plan.diet_menu.week_plan.days.length).toLocaleLowerCase()}` : "Nombre del borrador"}
              <input id="diet-plan-title" className="nuth-input mt-1 !py-2" maxLength={120} required value={title} onChange={(event) => { setTitle(event.target.value); setNotice(""); }} onBlur={() => void saveTitle().catch((cause) => setError(cause instanceof Error ? cause.message : "No pudimos guardar el título."))} />
            </label>
          </section>
          {libraryEditId && <p className="text-sm text-[#52705c]">Editas una copia de trabajo. Para actualizar la base, usa Guardar en biblioteca. La publicación clínica no es necesaria.</p>}
          <DietLibrary plan={plan} capture={flushPendingDraft} suggestions={activeStep === "equivalents" || activeStep === "macros"} onApply={applyLibrary} onRestore={restoreLibrary} onEdit={editLibraryInWorkshop}
            editingSource={libraryEditId && libraryEditRevision>0 ? {id:libraryEditId,revision:libraryEditRevision} : undefined}
            onSaved={saved=>{if(libraryEditId===saved.id){const params=new URLSearchParams(searchParams);params.set('libraryRevision',String(saved.revision));navigate(`/app/diet-workshop/${plan.id}?${params}`,{replace:true});}}}/>
  </>;
  return (
    <div data-workshop-step={activeStep} data-workshop-theme={appearance} className={`min-w-0 w-full pb-16 [overflow-wrap:anywhere] ${cardLayout ? "energy-workspace" : ""}`}>
      {exitDestination && <div role="dialog" aria-modal="true" aria-labelledby="workshop-exit-title" className="fixed inset-0 z-[80] grid place-items-center bg-[#081c1f]/70 p-4">
        <div className="w-full max-w-md rounded-[24px] border border-[#b6cecb]/40 bg-[#f8fbf9] p-6 text-[#173d36] shadow-2xl">
          <p className="text-xs font-bold uppercase tracking-[.16em] text-[#52766e]">Taller de dietas</p>
          <h2 id="workshop-exit-title" className="mt-2 text-xl font-semibold">¿Qué hacemos con este plan?</h2>
          <p className="mt-2 text-sm leading-6 text-[#5d746c]">Puedes conservar el trabajo para retomarlo después.{canDeleteDraft(plan) && versionsLoaded && versions.length === 0 ? " Si no necesitas este borrador, puedes eliminarlo." : " Las versiones publicadas se conservan."}</p>
          {exitError && <p role="alert" className="mt-4 rounded-xl bg-[#fbe9e5] p-3 text-sm text-[#963f32]">{exitError}</p>}
          <div className="mt-6 grid gap-2">
            <button type="button" className="nuth-button justify-center" disabled={exitBusy} onClick={() => void confirmExit(false)}>{exitBusy ? <LoaderCircle size={16} className="animate-spin" /> : <Save size={16} />}Conservar cambios y salir</button>
            {canDeleteDraft(plan) && versionsLoaded && versions.length === 0 && <button type="button" className="nuth-button-secondary justify-center !text-[#963f32]" disabled={exitBusy} onClick={() => void confirmExit(true)}>Eliminar borrador y salir</button>}
            <button type="button" className="mt-1 rounded-xl px-3 py-2 text-sm font-semibold text-[#315e4f]" disabled={exitBusy} onClick={() => { setExitDestination(null); setExitError(""); }}>Seguir editando</button>
          </div>
        </div>
      </div>}
      <PlanContextHeader appearanceControl={<div className="workshop-appearance" role="group" aria-label="Apariencia del taller">
        <button type="button" aria-pressed={appearance === "day"} onClick={() => setAppearance("day")}><Sun size={14} />Día</button>
        <button type="button" aria-pressed={appearance === "night"} onClick={() => setAppearance("night")}><Moon size={14} />Noche</button>
      </div>} compact={cardLayout} plan={{ ...plan, title }} patient={patient} consultation={consultation} onChangeContext={() => void openContextEditor()} onSaveAndExit={saveAndExit} />
      {contextEditor && <ContextEditor currentPatient={patient} patients={patients} consultations={consultations} selectedPatientId={contextPatientId} selectedConsultationId={contextConsultationId} busy={busy} onPatient={(id) => void chooseContextPatient(id)} onConsultation={setContextConsultationId} onCancel={() => setContextEditor(false)} onSave={() => void saveContext()} />}
      <WorkshopNavigation activeStep={activeStep} onSelect={(step) => { void selectStep(step); }} />
      {notice && <p role="status" className="mt-4 rounded-xl bg-[#eaf3ec] px-4 py-3 text-sm text-[#315e4f]">{notice}</p>}
      {error && <p role="alert" className="mt-4 rounded-xl bg-[#fbe9e5] px-4 py-3 text-sm text-[#963f32]">{error}</p>}
      {activeStep === "review" && plan.current_version_id && patient && (
        <section className="mt-5 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#8dc3c3]/60 bg-[#e6f3f2] p-5 text-[#194d53]" aria-label="Compartir versión publicada">
          <div>
            <h2 className="font-semibold">La versión está publicada</h2>
            <p className="mt-1 text-sm">Para que el paciente la vea en su Super Link, revisa la vista previa y compártela.</p>
          </div>
          <Link className="nuth-button" to={`/app/patients/${patient.id}/portal?tab=share&planId=${plan.id}#portal-plan-sharing`}>
            Compartir con paciente
          </Link>
        </section>
      )}
      <div className="workshop-step-content mt-5 space-y-5" key={libraryEpoch}>
          {cardLayout ? <details className="energy-plan-tools"><summary>Nombre del plan y biblioteca</summary><div className="space-y-4">{planTools}</div></details> : planTools}
          {activeStep === "energy" && <DietEnergyStep
            key={`${plan.id}:${reference?.weight?.value ?? ""}:${reference?.height?.value ?? ""}`}
            plan={plan}
            reference={energyReference}
            referenceLoading={referenceLoading}
            onSave={async (energy) => {
              const current = planRef.current ?? plan;
              const macroSource = pendingMacroDistribution.current ?? current.macro_distribution;
              const macro = macroSource && energy.prescribed_target_kcal
                ? reconcileMacroDistribution(macroSource, energy.prescribed_target_kcal, energy.inputs.weight_kg.value)
                : undefined;
              const nextExchangeTargets = exchangeTargetsFor({ target_calories: energy.prescribed_target_kcal, macro_distribution: macro ?? current.macro_distribution });
              const exchange = current.exchange_prescription && nextExchangeTargets ? reconcileExchangePrescription(current.exchange_prescription, nextExchangeTargets) : undefined;
              const meal = current.meal_distribution && exchange ? reconcileMealDistribution(current.meal_distribution, exchange) : undefined;
              await savePlanPatch({ energy_calculation: energy, target_calories: energy.prescribed_target_kcal, ...(macro ? { macro_distribution: macro } : {}), ...(exchange ? { exchange_prescription: exchange } : {}), ...(meal ? { meal_distribution: meal } : {}) });
              clearPendingIfSaved(pendingEnergyCalculation, energy);
              if (macro) clearPendingIfSaved(pendingMacroDistribution, macro);
              if (exchange) clearPendingIfSaved(pendingExchangePrescription, exchange);
              if (meal) clearPendingIfSaved(pendingMealDistribution, meal);
            }}
            onDraftChange={(energy) => { pendingEnergyCalculation.current = energy; }}
            onSaveAndExit={saveAndExit}
            onContinue={() => { setNotice(""); void selectStep("macros"); }}
          />}
          {activeStep === "macros" && <DietMacrosStep
            plan={plan}
            targetEnergyKcal={plan.target_calories}
            energyReferenceWeightKg={energyReferenceWeightKg}
            onSave={async (distribution) => {
              const current = planRef.current ?? plan;
              const nextExchangeTargets = exchangeTargetsFor({ target_calories: current.target_calories, macro_distribution: distribution });
              const exchange = current.exchange_prescription && nextExchangeTargets ? reconcileExchangePrescription(current.exchange_prescription, nextExchangeTargets) : undefined;
              const meal = current.meal_distribution && exchange ? reconcileMealDistribution(current.meal_distribution, exchange) : undefined;
              await savePlanPatch({ macro_distribution: distribution, ...(exchange ? { exchange_prescription: exchange } : {}), ...(meal ? { meal_distribution: meal } : {}) });
              clearPendingIfSaved(pendingMacroDistribution, distribution);
              if (exchange) clearPendingIfSaved(pendingExchangePrescription, exchange);
              if (meal) clearPendingIfSaved(pendingMealDistribution, meal);
            }}
            onDraftChange={(distribution) => { pendingMacroDistribution.current = distribution; }}
            onSaveAndExit={saveAndExit}
            onGoToEnergy={() => { void selectStep("energy"); }}
            onContinue={() => { setNotice(""); void selectStep("equivalents"); }}
          />}
          {activeStep === "equivalents" && <DietEquivalentsStep
            plan={plan}
            targets={exchangeTargets}
            headerActions={<TextDietAI offerChoice key={`${plan.id}:${plan.patient_id}:${plan.consultation_id}`} plan={plan} before={flushPendingDraft} onApplied={updated => {
              pendingExchangePrescription.current = null;
              pendingMealDistribution.current = null;
              pendingDietMenu.current = null;
              planRef.current = updated;
              setPlan(updated);
              setLibraryEpoch(value => value + 1);
              setNotice(updated.patient_id ? "Dietas guardadas como borrador. Revisa y edita cada propuesta antes de aprobarla y publicarla." : "Dietas guardadas como borrador. Revisa y aprueba cada propuesta antes de guardarla en tu biblioteca.");
              void selectStep("review");
              requestAnimationFrame(() => { const heading = document.querySelector<HTMLElement>('main h1'); heading?.setAttribute('tabindex','-1'); heading?.focus(); });
            }}/>}
            onSave={async (prescription) => {
              const current = planRef.current ?? plan;
              const mealSource = pendingMealDistribution.current ?? current.meal_distribution;
              const meal = mealSource ? reconcileMealDistribution(mealSource, prescription) : undefined;
              await savePlanPatch({ exchange_prescription: prescription, ...(meal ? { meal_distribution: meal } : {}) });
              clearPendingIfSaved(pendingExchangePrescription, prescription);
              if (meal) clearPendingIfSaved(pendingMealDistribution, meal);
            }}
            onDraftChange={(prescription) => { pendingExchangePrescription.current = prescription; }}
            onSaveAndExit={saveAndExit}
            onGoToMacros={() => { void selectStep("macros"); }}
            onContinue={() => { void selectStep("meals"); }}
          />}
          {activeStep === "meals" && <DietMealDistributionStep
            plan={plan}
            onSave={async (distribution) => {
              const current = planRef.current ?? plan;
              const menuSource = pendingDietMenu.current ?? current.diet_menu;
              const menu = menuSource ? reconcileDietMenu(menuSource, distribution) : undefined;
              await savePlanPatch({ meal_distribution: distribution, ...(menu ? { diet_menu: menu } : {}) });
              clearPendingIfSaved(pendingMealDistribution, distribution);
              if (menu) clearPendingIfSaved(pendingDietMenu, menu);
            }}
            onDraftChange={(distribution) => { pendingMealDistribution.current = distribution; }}
            onGoToEquivalents={() => { void selectStep("equivalents"); }}
            onContinue={() => { void selectStep("menu"); }}
          />}
          {activeStep === "menu" && plan.text_diet && <section className="rounded-2xl bg-white p-6"><h2 className="text-xl font-semibold">Este borrador contiene dietas en texto</h2><p className="my-3">Edita los platillos y sus cantidades desde la revisión.</p><button className="nuth-button" onClick={() => { void selectStep("review"); }}>Revisar dietas</button></section>}
          {activeStep === "menu" && !plan.text_diet && <DietMenuStep
            plan={plan}
            onSave={async (menu) => {
              await savePlanPatch({ diet_menu: menu });
              clearPendingIfSaved(pendingDietMenu, menu);
            }}
            onDraftChange={(menu) => { pendingDietMenu.current = menu; }}
            onGoToMeals={() => { void selectStep("meals"); }}
            onGoToReview={() => { void selectStep("review"); }}
          />}
          {activeStep === "review" && plan.text_diet && <TextDietReviewStep key={libraryEpoch} plan={{...plan,title}} patientName={patient?.full_name||"Plan libre · sin paciente"} versions={versions} publishing={publishing}
            onPlanChange={updated=>{planRef.current=updated;setPlan(updated);}} onSave={draft=>savePlanPatch({text_diet:draft})} onPublish={(draft)=>publishVersion([],draft)} onSaveLibrary={saveFreeTemplate}/>}
          {activeStep === "review" && !plan.text_diet && <DietPlanReviewStep
            plan={{ ...plan, title }}
            patient={patient}
            consultation={consultation}
            versions={versions}
            publishing={publishing}
            onCorrect={(step) => { void selectStep(step); }}
            onPrepareSingleDay={(menu) => void savePlanPatch({ diet_menu: menu })
              .then(() => setNotice("Día único preparado para revisión."))
              .catch((cause) => setError(cause instanceof Error ? cause.message : "No pudimos preparar el calendario."))}
            onPublish={(foods) => void publishVersion(foods)}
          />}
      </div>
    </div>
  );
}
