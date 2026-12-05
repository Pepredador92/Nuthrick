const pressure = ['systolic_blood_pressure', 'diastolic_blood_pressure'];
const arm = ['relaxed_arm_circumference', 'triceps_skinfold', 'calf_circumference'];
const functionFields = ['grip_right_kg', 'grip_left_kg', 'walk_distance_m', 'walk_seconds', 'chair_rise_seconds'];
const skinfolds = ['triceps_skinfold', 'subscapular_skinfold', 'biceps_skinfold', 'iliac_crest_skinfold', 'supraespinale_skinfold', 'abdominal_skinfold', 'thigh_skinfold', 'calf_skinfold'];

export const measurementProfiles = {
  prenatal: { label: 'Prenatal', codes: [] },
  weight: { label: 'Control de peso', codes: ['usual_weight', 'waist_circumference', 'hip_circumference', ...pressure] },
  sport: { label: 'Deportiva', codes: ['relaxed_arm_circumference', 'flexed_arm_circumference', 'mid_thigh_circumference', 'calf_circumference', ...skinfolds, 'humerus_breadth', 'femur_breadth'] },
  glp1: { label: 'Tratamiento con GLP-1', codes: ['usual_weight', 'waist_circumference', ...pressure, 'grip_right_kg', 'grip_left_kg'] },
  chronic: { label: 'Enfermedades crónicas', codes: ['usual_weight', 'dry_weight', ...pressure, 'edema_present', 'ascites_present'] },
  geriatric: { label: 'Geriátrica', codes: ['usual_weight', ...arm, ...functionFields, ...pressure] },
  pediatric: { label: 'Pediátrica', codes: ['recumbent_length_cm', 'head_circumference', 'birth_weight_kg', 'birth_length_cm'] },
  oncology: { label: 'Oncológica', codes: ['usual_weight', ...arm, 'dry_weight', 'grip_right_kg', 'grip_left_kg', 'edema_present', 'ascites_present'] },
  neurological: { label: 'Neurológica', codes: ['usual_weight', ...arm, ...functionFields, 'knee_height_cm', 'ulna_length_cm'] },
};

export type MeasurementProfile = keyof typeof measurementProfiles;

export function resolveMeasurementProfile(key: string | undefined, name: string): MeasurementProfile | null {
  const catalog = key?.match(/^system_catalog_(\w+)_(initial|follow_up)$/)?.[1];
  if (catalog && Object.hasOwn(measurementProfiles, catalog)) return catalog as MeasurementProfile;
  const label = name.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();
  const patterns: [MeasurementProfile, RegExp][] = [
    ['prenatal', /\b(prenatal|gestacional|embarazo)\b/], ['glp1', /\bglp[ -]?1\b/],
    ['sport', /\bdeportiv[ao]\b/], ['chronic', /\bcronic[ao]s?\b/], ['geriatric', /\bgeriatrica\b/],
    ['pediatric', /\bpediatrica\b/], ['oncology', /\boncologica\b/], ['neurological', /\bneurologica\b/],
    ['weight', /\b(sobrepeso|obesidad|control de peso)\b/],
  ];
  return patterns.find(([, pattern]) => pattern.test(label))?.[0] ?? null;
}

export function profileMeasurementCodes(profile: MeasurementProfile, age: number | null) {
  const codes = measurementProfiles[profile].codes;
  if (profile !== 'pediatric') return ['weight', 'height', ...codes];
  // Recumbent length and standing height are distinct measurement series.
  if (age === null) return ['weight'];
  return age < 2 ? ['weight', ...codes] : ['weight', 'height'];
}

export function profileResults(profile: MeasurementProfile, value: (code: string) => number | undefined) {
  const results: { label: string; unit: string; result: number | undefined; needs: string }[] = [];
  const weight = value('weight');
  const usual = value('usual_weight');
  if (['weight', 'glp1', 'chronic', 'geriatric', 'oncology', 'neurological'].includes(profile)) {
    results.push({ label: 'Cambio respecto al peso habitual', unit: '%', result: weight !== undefined && usual && usual > 0 ? (weight - usual) / usual * 100 : undefined, needs: 'Peso actual y peso habitual' });
  }
  if (['geriatric', 'oncology', 'neurological'].includes(profile)) {
    const arm = value('relaxed_arm_circumference');
    const triceps = value('triceps_skinfold');
    const circumference = arm !== undefined && triceps !== undefined ? arm - Math.PI * triceps / 10 : undefined;
    const validCircumference = circumference !== undefined && circumference > 0 ? circumference : undefined;
    results.push(
      { label: 'Circunferencia muscular estimada del brazo', unit: 'cm', result: validCircumference, needs: 'Brazo relajado y pliegue tricipital compatibles' },
      { label: 'Área muscular estimada del brazo', unit: 'cm²', result: validCircumference === undefined ? undefined : validCircumference ** 2 / (4 * Math.PI), needs: 'Brazo relajado y pliegue tricipital compatibles' },
    );
  }
  if (['geriatric', 'neurological'].includes(profile)) {
    const distance = value('walk_distance_m');
    const seconds = value('walk_seconds');
    results.push({ label: 'Velocidad de marcha', unit: 'm/s', result: distance !== undefined && seconds && seconds > 0 ? distance / seconds : undefined, needs: 'Distancia y tiempo de la misma prueba' });
  }
  if (profile === 'sport') {
    const values = skinfolds.map(value);
    results.push({ label: 'Suma de ocho pliegues', unit: 'mm', result: values.every((item): item is number => item !== undefined) ? values.reduce((sum, item) => sum + item, 0) : undefined, needs: 'Los ocho pliegues del perfil deportivo' });
  }
  return results;
}

export const measurementPriorityLabels = {
  priority: 'Prioritaria',
  complementary: 'Complementaria o según indicación',
  nonroutine: 'No rutinaria',
} as const;

export type MeasurementPriority = keyof typeof measurementPriorityLabels;

const priorityCodes: Record<Exclude<MeasurementProfile, 'pediatric'>, readonly string[]> = {
  prenatal: [...pressure, 'prenatal_weeks', 'prenatal_days', 'prenatal_type', 'prenatal_weight_kg', 'prenatal_weight_source', 'prenatal_previous_weight'],
  weight: [...pressure, 'waist_circumference'],
  sport: ['relaxed_arm_circumference', 'flexed_arm_circumference', 'mid_thigh_circumference', 'calf_circumference', ...skinfolds],
  glp1: [...pressure, 'waist_circumference', 'grip_right_kg', 'grip_left_kg'],
  chronic: pressure,
  geriatric: [...pressure, 'relaxed_arm_circumference', 'calf_circumference', 'grip_right_kg', 'grip_left_kg'],
  oncology: ['relaxed_arm_circumference', 'calf_circumference', 'grip_right_kg', 'grip_left_kg'],
  neurological: ['relaxed_arm_circumference', 'calf_circumference', 'grip_right_kg', 'grip_left_kg'],
};

export function recommendedPediatricCodes() {
  return ['weight', 'height', ...measurementProfiles.pediatric.codes, 'relaxed_arm_circumference', 'waist_circumference', 'triceps_skinfold', 'subscapular_skinfold'];
}

export function measurementPriority(profile: MeasurementProfile, code: string, age: number | null): MeasurementPriority {
  if (code === 'weight' || code === 'usual_weight') return 'priority';
  if (profile !== 'pediatric') {
    if (code === 'height' || priorityCodes[profile].includes(code)) return 'priority';
    const codes: readonly string[] = measurementProfiles[profile].codes;
    return codes.includes(code)
      || (profile === 'prenatal' && ['physical_activity_level', 'presence_of_edema', 'relaxed_arm_circumference'].includes(code))
      ? 'complementary' : 'nonroutine';
  }
  if (age === null) return 'complementary';
  if (code === 'height') return age >= 2 ? 'priority' : 'nonroutine';
  if (code === 'recumbent_length_cm') return age < 2 ? 'priority' : 'nonroutine';
  if (code === 'head_circumference') return age < 2 ? 'priority' : age < 6 ? 'complementary' : 'nonroutine';
  if (code === 'birth_weight_kg' || code === 'birth_length_cm') return age < 2 ? 'priority' : 'complementary';
  if (code === 'waist_circumference') return age >= 6 ? 'complementary' : 'nonroutine';
  return ['relaxed_arm_circumference', 'triceps_skinfold', 'subscapular_skinfold'].includes(code) ? 'complementary' : 'nonroutine';
}
