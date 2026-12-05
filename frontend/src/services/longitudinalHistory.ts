import { bodyCompositionSeries } from "@/src/features/evolution/bodyComposition";
import { measurementProfiles, type MeasurementProfile } from "@/src/features/consultations/measurementProfiles";
import { withMeasurementProfileSeries } from "@/src/features/evolution/measurementProfileSeries";
import { supabase } from "@/src/lib/supabase";
import {
  buildLongitudinalHistory,
  type HistoricalCalculation,
  type HistoricalDeviceSession,
  type LongitudinalHistory,
} from "@/src/features/evolution/longitudinal";
import { buildPrenatalEvolution } from "@/src/features/evolution/prenatalEvolution";
import type { CatalogMeasurement, ConsultationMeasurement } from "@/src/services/consultationMeasurements";
import type { Consultation, Patient, PatientMeasurement } from "@/src/types/domain";
import type { LaboratoryReport, LaboratoryResult } from "@/src/services/laboratories";
import { loadPrenatalMeasurements } from "@/src/services/prenatalMeasurements";

/**
 * Reads the existing clinical records in bounded queries. Each table already
 * applies its RLS owner policy, so this service never receives another
 * professional's patient history and does not write a denormalized copy.
 */
export async function loadLongitudinalHistory(
  patientId: string,
  prenatalPatient?: Pick<Patient, "birth_date" | "height_cm">,
  completedPrenatalOnly = false,
): Promise<LongitudinalHistory> {
  const [
    consultationsResult,
    catalogResult,
    measurementsResult,
    legacyMeasurementsResult,
    calculationsResult,
    sessionsResult,
    reportsResult,
    laboratoryResultsResult,
    profileResult,
  ] = await Promise.all([
    supabase.from("consultations").select("*").eq("patient_id", patientId),
    supabase
      .from("measurement_types")
      .select("id,code,name,display_name,clinical_name,category,subcategory,unit,data_type,min_value,max_value,decimal_places,description,synonyms,display_order,source_kind,choice_options")
      .order("display_order"),
    supabase
      .from("consultation_measurements")
      .select("id,consultation_id,measurement_type_id,value,unit,data_type,measured_at,device_session_id,source_metadata")
      .eq("patient_id", patientId),
    supabase.from("patient_measurements").select("*").eq("patient_id", patientId),
    supabase
      .from("consultation_calculation_results")
      .select("id,consultation_id,calculation_code,result_key,method_name,method_version,raw_result,displayed_result,unit,definition_snapshot,result_values,interpretation_snapshot,input_snapshot")
      .eq("patient_id", patientId),
    supabase
      .from("consultation_device_sessions")
      .select("id,consultation_id,professional_device_id,capture_source,device_snapshot")
      .eq("patient_id", patientId),
    supabase.from("laboratory_reports").select("*").eq("patient_id", patientId),
    supabase.from("laboratory_results").select("*").eq("patient_id", patientId),
    supabase.from("patient_measurement_workspaces").select("profile").eq("patient_id", patientId).maybeSingle(),
  ]);

  const results = [
    consultationsResult,
    catalogResult,
    measurementsResult,
    legacyMeasurementsResult,
    calculationsResult,
    sessionsResult,
    reportsResult,
    laboratoryResultsResult,
  ];
  if (results.some((result) => result.error)) {
    throw new Error("No pudimos cargar el historial comparativo de este paciente.");
  }

  const base = buildLongitudinalHistory({
    consultations: (consultationsResult.data ?? []) as Consultation[],
    catalog: (catalogResult.data ?? []) as CatalogMeasurement[],
    measurements: (measurementsResult.data ?? []) as ConsultationMeasurement[],
    legacyMeasurements: (legacyMeasurementsResult.data ?? []) as PatientMeasurement[],
    calculations: (calculationsResult.data ?? []) as HistoricalCalculation[],
    deviceSessions: (sessionsResult.data ?? []) as HistoricalDeviceSession[],
    laboratoryReports: (reportsResult.data ?? []) as LaboratoryReport[],
    laboratoryResults: (laboratoryResultsResult.data ?? []) as LaboratoryResult[],
  });
  const profile = profileResult.data?.profile;
  if (profile !== "pediatric" && profile !== "prenatal") base.series.push(...bodyCompositionSeries(base.series));
  const history = typeof profile === "string" && Object.hasOwn(measurementProfiles, profile)
    ? withMeasurementProfileSeries(base, profile as MeasurementProfile)
    : base;
  if (!prenatalPatient) return history;
  const visits = history.consultations.filter(visit => !visit.deleted_at && visit.status !== "cancelled");
  const latest = visits.at(-1);
  if (!latest) return history;
  // The existing RPC returns the patient's saved visits and editable weights for each pregnancy.
  const data = await loadPrenatalMeasurements(latest.id);
  const completed = new Set(visits.filter(visit => visit.status === "completed").map(visit => visit.id));
  const records = completedPrenatalOnly ? data.records.filter(record => completed.has(record.consultation_id)) : data.records;
  const evolution = buildPrenatalEvolution({ ...data, records }, prenatalPatient);
  const pregnancy = records[0]?.pregnancy_id;
  const sourceIds = records.filter(record => record.pregnancy_id === pregnancy).map(record => record.consultation_id);
  if (!evolution) return history;
  const relevantIds = new Set(history.series.flatMap(series => series.points.map(point => point.consultation_id)));
  const latestRelevant = visits.findLast(visit => relevantIds.has(visit.id) || visit.id === evolution.consultationId);
  return { ...history, prenatal: { evolution, sourceIds, current: latestRelevant?.id === evolution.consultationId } };
}
