import type {TextDiet} from '../../../supabase/functions/_shared/text-diet';
export type CareModality = "online" | "in_person" | "hybrid";
export type MediaCategory = "avatar" | "logo" | "services";
export type LinkType =
  "whatsapp" | "tiktok" | "facebook" | "instagram" | "youtube" | "custom";
export type ContactType = "phone" | "email";
export type EducationType =
  | "degree"
  | "course"
  | "training"
  | "diploma"
  | "masters"
  | "doctorate"
  | "specialty";

export interface ProfessionalProfile {
  id: string;
  storage_key: string;
  full_name: string;
  professional_title: string | null;
  language: string;
  country: string | null;
  timezone: string;
  public_slug: string | null;
  avatar_path: string | null;
  biography: string | null;
  specialties: string[];
  care_modalities: CareModality[];
  spoken_languages: string[];
  approximate_fee: number | null;
  currency: string;
  license_number: string | null;
  custom_conditions: string[];
  onboarding_completed: boolean;
  is_public: boolean;
  created_at: string;
  updated_at: string;
}

export interface ProfessionalBusiness {
  id: string;
  professional_id: string;
  logo_path: string | null;
  establishment_name: string | null;
  address: string | null;
  establishment_type: string | null;
  institution: string | null;
  legal_name: string | null;
  inactive_message: string | null;
}

export interface ProfessionalContact {
  id: string;
  professional_id: string;
  contact_type: ContactType;
  label: string | null;
  country_code: string | null;
  contact_value: string;
  is_whatsapp: boolean;
  display_order: number;
}

export interface ProfessionalLocation {
  id: string;
  professional_id: string;
  name: string;
  address: string;
  map_url: string | null;
  display_order: number;
  is_active: boolean;
}

export interface EducationRecord {
  id: string;
  professional_id: string;
  degree: string;
  education_type: EducationType;
  institution: string;
  graduation_year: number;
  display_order: number;
}

export interface ProfessionalLink {
  id: string;
  professional_id: string;
  link_type: LinkType;
  title: string;
  url: string;
  display_order: number;
  is_active: boolean;
}

export interface ServiceImage {
  id: string;
  professional_id: string;
  storage_path: string;
  alt_text: string | null;
  display_order: number;
}

export interface CatalogOption {
  id: string;
  slug: string;
  name: string;
}

export interface AvailabilitySettings {
  professional_id: string;
  default_duration_minutes: number;
  timezone: string;
  booking_horizon_days: number;
}

export interface AvailabilitySlot {
  id: string;
  professional_id: string;
  weekday: number;
  start_time: string;
  end_time: string;
}

export interface ProfileWorkspace {
  profile: ProfessionalProfile;
  business: ProfessionalBusiness | null;
  contacts: ProfessionalContact[];
  locations: ProfessionalLocation[];
  education: EducationRecord[];
  links: ProfessionalLink[];
  images: ServiceImage[];
  conditions: CatalogOption[];
  customConditionLabels: string[];
  populations: CatalogOption[];
  selectedConditionIds: string[];
  selectedPopulationIds: string[];
  availability: AvailabilitySettings | null;
  slots: AvailabilitySlot[];
}

export type PatientStatus = "active" | "inactive" | "archived";
export type PatientGender =
  "female" | "male" | "non_binary" | "prefer_not_to_say" | "other";

export interface Patient {
  id: string;
  professional_id: string;
  full_name: string;
  email: string | null;
  country_code: string | null;
  timezone: string;
  phone: string | null;
  weight_kg: number | null;
  height_cm: number | null;
  gender: PatientGender | null;
  equation_sex?: "male" | "female" | null;
  birth_date: string | null;
  portal_access_enabled: boolean;
  status: PatientStatus;
  last_activity_at: string | null;
  created_at: string;
  updated_at: string;
  archived_at: string | null;
  deleted_at: string | null;
  tags?: PatientTag[];
}

export interface PatientTag {
  id: string;
  professional_id: string;
  name: string;
  color: string;
  created_at: string;
}
export interface PatientMeasurement {
  id: string;
  professional_id: string;
  patient_id: string;
  consultation_id: string | null;
  measured_at: string;
  weight_kg: number;
  height_cm: number;
  bmi: number;
  ideal_weight_kg: number | null;
  ideal_weight_method: string | null;
  notes: string | null;
  created_at: string;
}
export interface Consultation {
  prenatal_workspace_ids?: string[] | null;
  id: string;
  professional_id: string;
  patient_id: string;
  agenda_entry_id?: string | null;
  consultation_type: "initial" | "follow_up";
  sequence_number: number;
  display_name?: string | null;
  /** Presentation order among current follow-ups; never replaces the stored identifier. */
  display_sequence_number?: number | null;
  consultation_date: string;
  status: "draft" | "completed" | "cancelled";
  summary: string | null;
  completed_at: string | null;
  deleted_at?: string | null;
  draft_discard_protected?: boolean;
  created_at: string;
  updated_at: string;
}
export type ConsultationQuestionType =
  | "short_text"
  | "long_text"
  | "boolean"
  | "select"
  | "multi_select"
  | "number"
  | "date"
  | "time"
  | "repeatable_group";
export type ConsultationResponseArea =
  "patient_reported" | "professional_assessment";
export interface ConsultationTemplate {
  id: string;
  professional_id: string | null;
  template_key: string;
  name: string;
  description: string | null;
  estimated_duration_minutes: number | null;
  display_order: number;
  consultation_type: "initial" | "follow_up";
  version: number;
  source_template_id: string | null;
  is_system: boolean;
  is_default: boolean;
  is_active: boolean;
  prenatal_optional_measurements?: import("@/src/features/consultations/prenatalMeasurements").PrenatalOptionalField[] | null;
  created_at: string;
  updated_at: string;
}
export interface ConsultationTemplateSection {
  id: string;
  template_id: string;
  section_key: string;
  title: string;
  description: string | null;
  display_order: number;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}
export interface ConsultationTemplateQuestion {
  id: string;
  section_id: string;
  question_key: string;
  label: string;
  help_text: string | null;
  question_type: ConsultationQuestionType;
  response_area: ConsultationResponseArea;
  is_required: boolean;
  display_order: number;
  is_active: boolean;
  configuration: Record<string, unknown>;
  visibility_condition: Record<string, unknown> | null;
  created_at: string;
  updated_at: string;
}
export interface ConsultationSnapshot {
  clinical_records?: { recall?: import('@/src/services/clinicalCopilot').SavedRecallRecord };
  working_drafts?: Record<string, unknown>;
  id: string;
  professional_id: string;
  consultation_id: string;
  patient_id: string;
  template_id: string | null;
  template_name: string;
  template_version: number;
  revision: number;
  structure: ConsultationSnapshotStructure;
  created_at: string;
}
export interface ConsultationSnapshotStructure {
  consultation_type: "initial" | "follow_up";
  sections: Array<{
    section_key: string;
    title: string;
    description?: string | null;
    questions: Array<{
      question_key: string;
      label: string;
      help_text?: string | null;
      question_type: ConsultationQuestionType;
      response_area: ConsultationResponseArea;
      is_required: boolean;
      configuration: Record<string, unknown>;
      visibility_condition?: Record<string, unknown> | null;
    }>;
  }>;
}
export interface ConsultationAnswer {
  id: string;
  professional_id: string;
  consultation_id: string;
  patient_id: string;
  revision: number;
  question_key: string;
  section_key: string;
  response_area: ConsultationResponseArea;
  value: unknown;
  created_at: string;
  updated_at: string;
}
export interface ConsultationNote {
  id: string;
  professional_id: string;
  consultation_id: string;
  patient_id: string;
  note: string;
  created_at: string;
  updated_at: string;
}
export interface PatientProgressPhoto {
  id: string;
  professional_id: string;
  patient_id: string;
  storage_path: string;
  captured_at: string;
  caption: string | null;
  created_at: string;
  signedUrl?: string;
}
export interface PatientNote {
  id: string;
  professional_id: string;
  patient_id: string;
  consultation_id: string | null;
  content: string;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
}
export interface QuestionnaireSubmission {
  id: string;
  professional_id: string;
  patient_id: string;
  consultation_id: string | null;
  questionnaire_type: "initial" | "follow_up";
  version: number;
  status: "draft" | "completed";
  submitted_at: string | null;
  created_at: string;
  updated_at: string;
}
export interface QuestionnaireResponse {
  id: string;
  professional_id: string;
  submission_id: string;
  section_key: string;
  question_key: string;
  value: unknown;
  created_at: string;
  updated_at: string;
}
export interface NutritionPlan {
  deleted_at?: string | null;
  last_workshop_step?: "energy" | "macros" | "equivalents" | "meals" | "menu" | "review";
  text_diet?: TextDiet | null;
  patient_name?: string | null;
  published_version_number?: number | null;
  has_published_versions?: boolean;
  id: string;
  professional_id: string;
  patient_id: string | null;
  consultation_id: string | null;
  title: string;
  assigned_at: string;
  review_date: string | null;
  plan_type: string | null;
  category: string | null;
  target_calories: number | null;
  energy_calculation: PlanEnergyCalculation | null;
  macro_distribution: MacroDistribution | null;
  exchange_prescription: ExchangePrescription | null;
  meal_distribution: MealDistribution | null;
  diet_menu: DietMenu | null;
  /** Monotonic server-side revision for optimistic draft saves and publishing. */
  draft_revision?: number;
  /** The immutable version currently presented as the plan's latest publication. */
  current_version_id?: string | null;
  status: "draft" | "active" | "archived";
  created_at: string;
  updated_at: string;
}

export type NutritionPlanVersionSnapshot = {
  text_diet?: TextDiet | null;
  snapshot_schema_version: 1;
  plan: {
    id: string;
    title: string;
    assigned_at: string;
    patient_id: string;
    consultation_id: string | null;
  };
  patient: { id: string; full_name: string };
  professional: { id: string; full_name: string; professional_title: string | null };
  consultation: { id: string; date: string } | null;
  prescription: {
    target_calories: number;
    energy_calculation: PlanEnergyCalculation | null;
    macro_distribution: MacroDistribution | null;
    exchange_prescription: ExchangePrescription | null;
    meal_distribution: MealDistribution | null;
  };
  calendar: MenuWeekPlan["days"];
  source_versions: { validation_rules_version: string; diet_menu_schema_version: number | null };
};

export interface NutritionPlanVersion {
  id: string;
  plan_id: string;
  professional_id: string;
  patient_id: string;
  consultation_id: string | null;
  version_number: number;
  draft_revision: number;
  snapshot_schema_version: number;
  validation_rules_version: string;
  content_hash: string;
  idempotency_key: string;
  snapshot: NutritionPlanVersionSnapshot;
  published_at: string;
  published_by: string;
}

export type PlanEnergyValueSource = "consultation" | "patient" | "plan_override" | "manual";

export type PlanEnergyValue<T> = {
  value: T | null;
  source: PlanEnergyValueSource;
  source_label: string;
  original_value?: T | null;
  original_source?: PlanEnergyValueSource;
  original_source_label?: string;
};

export type PlanEnergyCalculation = {
  version: 1;
  mode: "predictive" | "manual" | "measured";
  method_code: string;
  inputs: {
    weight_kg: PlanEnergyValue<number>;
    height_cm: PlanEnergyValue<number>;
    age_years: PlanEnergyValue<number>;
    equation_sex: PlanEnergyValue<"male" | "female">;
  };
  activity: {
    method_code: "CLINICAL_ACTIVITY_FACTOR" | "PAL_FAO_WHO_UNU";
    level_code: string | null;
    factor: number | null;
    pal: number | null;
  };
  eta: { enabled: boolean; rate: number | null };
  measured: { kcal_per_day: number | null; measured_at: string | null; equipment: string | null };
  prescribed_target_kcal: number | null;
  results: {
    basal_kcal: number | null;
    total_kcal: number | null;
    formula_version: string | null;
    variant: string | null;
    activity_kcal: number | null;
    eta_kcal: number | null;
    eta_integrated: boolean;
    warnings: Array<{ code: string; message: string; input?: string }>;
    errors: Array<{ code: string; message: string; input?: string }>;
  };
  calculated_at: string;
};

export type MacroCode = "CARBOHYDRATE" | "PROTEIN" | "FAT";
export type MacroInputMode = "percentage" | "grams" | "grams_per_kg";
export type MacroReferenceWeightSource = "energy_calculation" | "manual" | "unavailable";

/**
 * Snapshot persisted with the plan. `input_value` is the only authoritative
 * macro value; every other field is derived without intermediate rounding.
 */
export type PlanMacro = {
  code: MacroCode;
  input_mode: MacroInputMode;
  input_value: number | null;
  percentage: number | null;
  kcal: number | null;
  grams: number | null;
  grams_per_kg: number | null;
};

export type MacroDistribution = {
  supplements?: import("../../../supabase/functions/_shared/supplements").SupplementItem[];
  supplement_tags?: string[];
  version: 1;
  target_energy_kcal: number;
  reference_weight_kg: number | null;
  reference_weight_source: MacroReferenceWeightSource;
  reference_weight_override_kg: number | null;
  macros: Record<MacroCode, PlanMacro>;
  totals: {
    percentage: number;
    kcal: number;
    difference_kcal: number;
  };
  complete: boolean;
  updated_at: string;
};

export type ExchangeGroupCode =
  | "VEGETABLES" | "FRUITS" | "CEREALS_NO_FAT" | "CEREALS_WITH_FAT" | "LEGUMES"
  | "AOA_VERY_LOW_FAT" | "AOA_LOW_FAT" | "AOA_MODERATE_FAT" | "AOA_HIGH_FAT"
  | "MILK_SKIM" | "MILK_SEMI_SKIM" | "MILK_WHOLE" | "MILK_WITH_SUGAR"
  | "FATS_NO_PROTEIN" | "FATS_WITH_PROTEIN" | "SUGARS_NO_FAT" | "SUGARS_WITH_FAT";

export type ExchangeTargetSnapshot = {
  energy_kcal: number;
  carbohydrate_g: number;
  protein_g: number;
  fat_g: number;
};

export type ExchangeDerivedTotals = ExchangeTargetSnapshot;
export type ExchangeStatus = "not_started" | "editing" | "ready";

export type ExchangePrescription = {
  schema_version: 1;
  exchange_system_code: string;
  catalog_version: string;
  target_snapshot: ExchangeTargetSnapshot;
  confirmed_target_snapshot: ExchangeTargetSnapshot | null;
  groups: Array<{ group_code: ExchangeGroupCode; portions: number }>;
  derived_totals: ExchangeDerivedTotals;
  differences: ExchangeDerivedTotals;
  status: ExchangeStatus;
  confirmed_at: string | null;
  suggestion_source?: "automatic";
  suggestion_algorithm?: string;
  suggestion_applied_at?: string;
  updated_at: string;
};

export type MealType = "BREAKFAST" | "SNACK" | "MAIN_MEAL" | "DINNER" | "CUSTOM";
export type MealDistributionStatus = "not_started" | "editing" | "ready";

export type MealTime = {
  id: string;
  meal_type: MealType;
  display_name: string;
  time: string | null;
  display_order: number;
};

export type MealDistributionEntry = {
  group_code: ExchangeGroupCode;
  meal_time_id: string;
  portions: number;
};

export type MealNutritionTotal = ExchangeDerivedTotals & {
  meal_time_id: string;
};

export type MealExchangeSnapshot = {
  exchange_system_code: string;
  catalog_version: string;
  groups: Array<{ group_code: ExchangeGroupCode; portions: number }>;
};

export type MealDistribution = {
  schema_version: 1;
  source_exchange_snapshot: MealExchangeSnapshot | null;
  meal_times: MealTime[];
  distribution: MealDistributionEntry[];
  derived_meal_totals: MealNutritionTotal[];
  status: MealDistributionStatus;
  confirmed_at: string | null;
  updated_at: string;
  suggestion_metadata?: {
    source: "automatic";
    algorithm: string;
    generated_at: string;
    base: "zero" | "current";
  };
};

export type FoodUnitCode =
  | "g" | "ml" | "piece" | "half" | "cup" | "tablespoon" | "teaspoon"
  | "slice" | "tortilla" | "glass" | "serving" | "unit";

export type FoodAttributeValue = "contains" | "free" | "unknown";

export type FoodPortionPresentation = {
  amount: number;
  unit: FoodUnitCode;
  display: string;
};

export type FoodItem = {
  id: string;
  owner_id: string | null;
  stable_code: string | null;
  catalog_code: string | null;
  name: string;
  normalized_name: string;
  aliases: string[];
  brand: string | null;
  category: string | null;
  exchange_system_code: string;
  exchange_catalog_version: string;
  group_code: ExchangeGroupCode;
  portion_amount: number;
  portion_unit: FoodUnitCode;
  portion_description: string;
  portion_fraction?: { numerator: number; denominator: number; original: string } | null;
  alternate_portions: FoodPortionPresentation[];
  edible_grams: number | null;
  energy_kcal: number | null;
  carbohydrate_g: number | null;
  protein_g: number | null;
  fat_g: number | null;
  fiber_g: number | null;
  sodium_mg: number | null;
  attributes: Partial<Record<"gluten" | "lactose" | "milk" | "egg" | "peanut" | "tree_nuts" | "soy" | "fish" | "crustaceans" | "other", FoodAttributeValue>>;
  source: string;
  source_version: string;
  source_reference: string | null;
  is_custom: boolean;
  use_count: number;
  active: boolean;
  created_at: string;
  updated_at: string;
};

export type Recipe = {
  id: string;
  owner_id: string | null;
  stable_code: string | null;
  name: string;
  normalized_name: string;
  description: string | null;
  meal_types: MealType[];
  servings: number;
  instructions: string | null;
  image_path: string | null;
  tags: string[];
  substitution_notes: string | null;
  source: string;
  source_version: string;
  source_reference: string | null;
  is_custom: boolean;
  active: boolean;
  created_at: string;
  updated_at: string;
  items: RecipeItem[];
};

export type FoodSnapshot = Pick<FoodItem,
  "id" | "name" | "group_code" | "portion_amount" | "portion_unit" |
  "portion_description" | "exchange_system_code" | "exchange_catalog_version" |
  "source" | "source_version" | "is_custom" | "attributes"
>;

export type RecipeItem = {
  id: string;
  owner_id: string | null;
  recipe_id: string;
  food_item_id: string | null;
  amount: number;
  unit: FoodUnitCode;
  display_order: number;
  food_snapshot: FoodSnapshot;
  exchange_contribution: Array<{ group_code: ExchangeGroupCode; portions: number }>;
  created_at: string;
};

export type DietMenuEntry = {
  id: string;
  type: "food" | "recipe";
  source_id: string;
  name_snapshot: string;
  quantity: number;
  unit: FoodUnitCode | "recipe_serving";
  culinary_role?: "main" | "side" | "fruit" | "drink" | "other";
  food_snapshot?: FoodSnapshot;
  recipe_snapshot?: {
    recipe_id: string;
    name: string;
    servings: number;
    instructions: string | null;
    tags?: string[];
    substitution_notes?: string | null;
    source_reference?: string | null;
    source?: string;
    items: Array<Pick<RecipeItem, "amount" | "unit" | "food_snapshot" | "exchange_contribution">>;
  };
  exchange_contributions: Array<{ group_code: ExchangeGroupCode; portions: number }>;
};

export type DietMenuMeal = {
  meal_time_id: string;
  entries: DietMenuEntry[];
};

export type DietMenuVariant = {
  id: string;
  name: string;
  display_order: number;
  meal_menus: DietMenuMeal[];
};

export type DietMenuStatus = "not_started" | "editing" | "ready";

export type PatientFoodAlternative = {
  food: FoodSnapshot;
  amount: number;
  unit: FoodUnitCode;
  equivalents: number;
  source_reference: string | null;
};

/** A complete alternative for one meal, never a whole-day variant. */
export type MealOption = {
  id: string;
  meal_time_id: string;
  name: string;
  entries: DietMenuEntry[];
  status: "draft" | "confirmed";
  confirmed_at: string | null;
  prescription_key: string | null;
  revision: number;
  /** Decision recorded in the existing menu JSON; absent on older confirmed options. */
  confirmation_kind?: "exact" | "within_tolerance" | "with_deviation";
  /** Publication-only metadata. Never changes prescribed entries or the recipe library. */
  patient_substitutions?: {
    schema_version: 1;
    source_key: string;
    ingredients: Record<string, PatientFoodAlternative[]>;
  };
};
export type WeekDayCode = "mon" | "tue" | "wed" | "thu" | "fri" | "sat" | "sun";
export type MenuDayAssignment = {
  meal_time_id: string;
  option_id: string;
  option_snapshot: MealOption;
  fixed: boolean;
};
export type MenuWeekPlan = {
  schema_version: 1;
  days: Array<{ day: WeekDayCode; assignments: MenuDayAssignment[] }>;
};

export type DietMenu = {
  schema_version: 1;
  library_estimation?: { method: string; assumptions: string[]; sources: string[] };
  meal_options?: MealOption[];
  week_plan?: MenuWeekPlan | null;
  food_preferences?: Record<string, "like" | "avoid" | "exclude">;
  source_meal_distribution_snapshot: MealDistribution | null;
  menus: DietMenuVariant[];
  active_menu_id: string;
  derived_exchange_usage: Array<{ meal_time_id: string; group_code: ExchangeGroupCode; portions: number }>;
  status: DietMenuStatus;
  confirmed_at: string | null;
  updated_at: string;
};

export interface PublicProfileContent {
  slug: string;
  name: string;
  professionalTitle?: string;
  avatarPath?: string;
  avatarUrl?: string;
  biography?: string;
  specialties: string[];
  careModalities: CareModality[];
  spokenLanguages: string[];
  approximateFee?: number;
  currency?: string;
  licenseNumber?: string;
  country?: string;
  conditions: string[];
  populations: string[];
  contacts?: Array<{
    type: ContactType;
    label?: string;
    countryCode?: string;
    value: string;
    isWhatsapp?: boolean;
  }>;
  education: Array<{
    degree: string;
    educationType?: EducationType;
    institution: string;
    graduationYear: number;
  }>;
  business?: {
    logoPath?: string;
    logoUrl?: string;
    name?: string;
    address?: string;
    type?: string;
    institution?: string;
    inactiveMessage?: string;
    locations?: Array<{ name: string; address: string; mapUrl?: string }>;
  };
  locations?: Array<{ name: string; address: string; mapUrl?: string }>;
  links: Array<{ type: LinkType; title: string; url: string }>;
  gallery: Array<{ path: string; url?: string; thumbnailUrl?: string; alt?: string }>;
  availability?: {
    settings?: {
      durationMinutes: number;
      timezone: string;
      bookingHorizonDays: number;
    };
    weeklySlots: Array<{ weekday: number; startTime: string; endTime: string }>;
  };
}
