import { landingActionKinds, type RegistrationKind } from '../../../../supabase/functions/_shared/site-analytics';

type Activity = { kind: RegistrationKind; clicks: number; sessions: number };
type PlanActivity = { id: string; name: string; clicks: number; sessions: number; monthly: number; annual: number; confirmed: number };
type Day = { day: string; landing: number; starts?: number; plans: number; registered?: number; landingSessions?: number; startClicks?: number };
export type LandingEntryMetrics = {
  interests?: Record<string, number>; adoption?: Record<string, number>; purchases?: Record<string, number>;
  since: string | null;
  landingSessions: number;
  measuredSessions: number;
  registrationSessions: number;
  activatedSessions: number;
  firstConsultationSessions: number;
  channels: Activity[];
  daily: { day: string; landing: number; starts: number; activated: number }[];
};

type SessionEvent = {
  kind: RegistrationKind; at: string; plan: string | null; confirmed: boolean;
  surface: 'landing' | 'plans' | 'chat' | 'demo' | null; interval: 'monthly' | 'annual' | null;
};
type Journey = { id: string; latest: string; reached: number; registeredAt?: string | null; events: SessionEvent[] };
export type RegistrationTrialMetrics = {
  launched_at: string; landing_sessions: number; start_clicks: number; start_sessions: number;
  registration_sessions: number; verified: number; trials: number; consultations_started: number;
  consultations_completed: number; active: number; plan_clicks: number; paid: number;
  demo_started_sessions?: number; demo_completed_sessions?: number; demo_registration_sessions?: number;
  demo_steps?: { case_id: string; step: number; kind: RegistrationKind; clicks: number; sessions: number }[];
  campaigns: { campaign: Record<string, string>; registrations: number; consultations: number }[];
};
export type RegistrationStats = {
  days: number; since: string | null; landingVisits: number; confirmed: number; trials: number;
  sessionPage: number; totalJourneys: number; newProfessionalsToday?: number;
  funnel: { step: number; sessions: number }[]; clicks: Activity[]; plans: PlanActivity[]; daily: Day[]; recent: Journey[];
  trial?: RegistrationTrialMetrics;
  landing?: LandingEntryMetrics;
};

export const stages = [
  'Entró al landing', 'Exploró planes o registro', 'Eligió un plan', 'Confirmó su acceso',
  'Completó su perfil', 'Pulsó Continuar a Stripe', 'Preparó el checkout de Stripe', 'Activó su suscripción',
];
export const eventLabels: Record<RegistrationKind, string> = {
  landing: 'Entró al landing', start_free: 'Inicio de registro (evento histórico)', register_link: 'Enlace al registro (histórico)',
  landing_google_click: 'Continuar con Google', landing_email_click: 'Registrarte con correo', landing_plans_click: 'Consultó acceso y costos',
  preview_started: 'Comenzó la demostración', preview_step: 'Avanzó en la demostración', preview_completed: 'Terminó la demostración',
  plans_view: 'Consultó acceso y costos', plan_click: 'Clic en una oferta comercial', registration_open: 'Comenzó el flujo de cuenta anterior',
  account_google: 'Autenticación con Google', account_email: 'Crear cuenta con correo', account_ready: 'Acceso confirmado',
  profile_submit: 'Continuar con el perfil', profile_ready: 'Perfil completado', checkout_submit: 'Continuar a Stripe',
  checkout_ready: 'Checkout de Stripe preparado',
};
const clickKinds: RegistrationKind[] = [
  'start_free', 'register_link', 'plan_click', 'account_google', 'account_email', 'profile_submit', 'checkout_submit',
];
export const lines = [
  { key: 'landingSessions', label: 'Sesiones en el landing', color: 'var(--journey-landing)', printColor: '#13766c' },
  { key: 'starts', label: 'Sesiones con inicio de registro (histórico)', color: 'var(--journey-start)', printColor: '#7954a3' },
  { key: 'registered', label: 'Accesos gratuitos activados', color: 'var(--journey-plan)', printColor: '#9f5020' },
] as const;
const landingLineLabels = ['Sesiones en el landing', 'Iniciaron por Google o correo', 'Acceso gratuito activado'];

export function landingChartDays(landing: LandingEntryMetrics, traffic: Day[]): Day[] {
  const days = new Map<string, Day>();
  for (const day of traffic) {
    if (day.landingSessions != null) days.set(day.day, {
      day: day.day, landing: day.landing, landingSessions: day.landingSessions, plans: 0,
    });
  }
  for (const day of landing.daily) {
    days.set(day.day, {
      day: day.day, landing: day.landing, landingSessions: days.get(day.day)?.landingSessions ?? day.landing,
      starts: day.starts, registered: day.activated, plans: 0,
    });
  }
  return [...days.values()].sort((left, right) => left.day.localeCompare(right.day));
}

export const dailyLines = (daily: Day[], current = false) =>
  lines.map((series, index) => current ? { ...series, label: landingLineLabels[index] } : series).filter(series => current || series.key !== 'registered' || daily.some(day => day.registered != null)).map(series =>
    series.key === 'landingSessions' && !daily.some(day => day.landingSessions != null)
      ? { ...series, key: 'landing' as const, label: 'Visitas al landing' } : series);

export const dailyTableLines = (daily: Day[], current = false) => [
  ...dailyLines(daily, current),
  ...(current ? [] : [{ key: 'plans' as const, label: 'Interés en ofertas comerciales anteriores' }]),
];

export const number = (value: number) => value.toLocaleString('es-MX');
export const percentage = (fraction: number) => fraction.toLocaleString('es-MX', { style: 'percent', maximumFractionDigits: 1 });
const localDate = new Intl.DateTimeFormat('es-MX', { day: 'numeric', month: 'short', timeZone: 'America/Mexico_City' });
export const localInstant = new Intl.DateTimeFormat('es-MX', { dateStyle: 'short', timeStyle: 'short', timeZone: 'America/Mexico_City' });
export const dayLabel = (day: string) => localDate.format(new Date(`${day}T12:00:00Z`));

const reportDate = new Intl.DateTimeFormat('es-MX', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'America/Mexico_City' });
const fileDate = new Intl.DateTimeFormat('sv-SE', { dateStyle: 'short', timeZone: 'America/Mexico_City' });

export const reportTitle = 'Adquisición y registro';
export const landingUnmeasuredNote = 'Aún no hay clics de registro medidos para el landing actual. La gráfica muestra las sesiones disponibles.';
export const landingConversionNote = 'El recorrido vincula clics, altas de acceso gratuito y primeras consultas por sesión. Una sesión que usa Google y correo cuenta una vez al iniciar el registro.';

export function landingChannels(landing: LandingEntryMetrics) {
  return landingActionKinds.map(kind => {
    const channel = landing.channels.find(row => row.kind === kind);
    return { kind, label: eventLabels[kind], clicks: channel?.clicks ?? 0, sessions: channel?.sessions ?? 0 };
  });
}

export function landingFunnel(landing: LandingEntryMetrics) {
  return [
    { label: 'Llegaron al landing', count: landing.since ? landing.measuredSessions : landing.landingSessions },
    { label: 'Iniciaron por Google o correo', count: landing.registrationSessions },
    { label: 'Activaron el acceso gratuito', count: landing.activatedSessions },
    { label: 'Completaron su primera consulta', count: landing.firstConsultationSessions },
  ];
}
export const funnelNote = 'Cada sesión cuenta una vez por etapa. Los porcentajes de salida comparan un paso con el anterior.';

export function trackingNote(since: string | null) {
  return since ? `El seguimiento de clics y registro comenzó el ${reportDate.format(new Date(since))}.`
    : 'Los datos de clics y registro aparecerán con las primeras interacciones.';
}

export function funnelMetrics(rows: RegistrationStats['funnel']) {
  const entry = rows[0]?.sessions ?? 0;
  return rows.map(({ step, sessions }, index) => {
    const previous = rows[index - 1]?.sessions ?? 0;
    return {
      step, label: stages[step], sessions, share: entry ? sessions / entry : null,
      dropoff: previous > 0 ? { count: previous - sessions, share: (previous - sessions) / previous } : null,
    };
  });
}

export function clickMetrics(clicks: RegistrationStats['clicks']) {
  return clickKinds.map(kind => {
    const row = clicks.find(item => item.kind === kind);
    return { kind, label: eventLabels[kind], clicks: row?.clicks ?? 0, sessions: row?.sessions ?? 0 };
  });
}

export function registrationExportPeriod(stats: RegistrationStats, generatedAt: Date) {
  const first = stats.daily[0]?.day;
  const last = stats.daily.at(-1)?.day;
  const formatDay = (day: string) => reportDate.format(new Date(`${day}T12:00:00Z`));
  return {
    label: first && last ? `${formatDay(first)} al ${formatDay(last)} (${stats.days} días)` : `Últimos ${stats.days} días`,
    filename: `nuthrick_recorrido_registro_${stats.days}d_${last ?? fileDate.format(generatedAt)}`,
  };
}

export function registrationTrialRows(trial: RegistrationTrialMetrics) {
  return [
    ['Sesiones en el landing', number(trial.landing_sessions)],
    ['Clics de inicio de registro (histórico)', number(trial.start_clicks)],
    ['Sesiones con inicio de registro (histórico)', number(trial.start_sessions)],
    ...(trial.demo_started_sessions === undefined ? [] : [
      ['Sesiones que comenzaron la demostración', number(trial.demo_started_sessions)] as const,
      ['Sesiones que terminaron la demostración', number(trial.demo_completed_sessions ?? 0)] as const,
      ['Sesiones que eligieron registrarse al terminar la demostración', number(trial.demo_registration_sessions ?? 0)] as const,
    ]),
    ...(trial.demo_steps ?? []).map(row => {
      const names: Record<string, string> = {
        'control-de-peso': 'Ana', 'nutricion-deportiva': 'Diego', prenatal: 'Lucía', 'enfermedad-cronica': 'Rafael',
      };
      const label = row.kind === 'register_link' ? 'Clic en crear cuenta' : 'Etapa ' + row.step;
      return [names[row.case_id] + ' · ' + label, number(row.sessions) + ' sesiones · ' + number(row.clicks) + ' clics'] as const;
    }),
    ['Sesiones que abrieron el registro', number(trial.registration_sessions)],
    ['Cuentas verificadas', number(trial.verified)],
    ['Pruebas del modelo anterior activadas (histórico)', number(trial.trials)],
    ['Primera consulta iniciada', number(trial.consultations_started)],
    ['Primera consulta completada', number(trial.consultations_completed)],
    ['Cuentas con acceso temporal del modelo anterior', number(trial.active)],
    ['Clics de selección de membresía (histórico)', number(trial.plan_clicks)],
    ['Cuentas del modelo anterior que contrataron', number(trial.paid)],
  ] as const;
}

const interests = {
  video: 'Reprodujeron el video', weight: 'Caso de peso', energy: 'Caso de cansancio',
  prenatal: 'Caso de embarazo', diabetes: 'Caso de diabetes', interviews: 'Vieron entrevistas',
  review: 'Vieron revisión clínica', evaluation: 'Vieron evaluación', link: 'Vieron Super Link',
  workshop: 'Vieron Taller de dietas', practice: 'Vieron organización', costs: 'Vieron acceso y costos',
};
const adoption = {
  accounts: 'Registros gratuitos', profiles: 'Completaron su perfil', patients: 'Registraron un paciente',
  consultations: 'Completaron una consulta', ai: 'Utilizaron IA',
};
const purchases = { topups: 'Primera recarga acreditada', expansions: 'Primera Expansión pagada' };

export function landingActivityTables(landing: LandingEntryMetrics) {
  return [
    { title: 'Contenido explorado', unit: 'Sesiones', labels: interests, data: landing.interests },
    { title: 'Altas del periodo y su avance', unit: 'Cuentas', labels: adoption, data: landing.adoption },
    { title: 'Primeras compras en vivo · todas las cuentas', unit: 'Cuentas', labels: purchases, data: landing.purchases },
  ].flatMap(({ title, unit, labels, data }) => data ? [{
    title, headings: ['Actividad', unit], widths: [.76, .24],
    rows: Object.entries(labels).map(([key, label]) => [label, number(data[key] ?? 0)]),
  }] : []);
}
