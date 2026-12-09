import { summarizeMetaAds, type MetaAdsReport } from '../../src/features/admin/metaAdsReport';
import { aiOperationsFixture } from './ai-operations-fixture';
import type { Catalog, ProfessionalDetail } from "../../src/features/admin/api";
export const useAuth = () => ({
  user: { id: "local-admin" },
  loading: false,
  signOut: async () => {},
});
const entries = [
  ["patients", "Pacientes", "Clínica"],
  ["consultations", "Consultas", "Clínica"],
  ["consultation_design", "Diseño de consulta", "Clínica"],
  ["diet_workshop", "Taller de dietas", "Taller"],
  ["diet_library", "Biblioteca de dietas", "Taller"],
  ["public_profile", "Perfil público", "Paciente"],
  ["patient_superlink", "Superlink y mensajes", "Paciente"],
  ["exports", "Exportaciones", "Paciente"],
  ["exports.tex", "LaTeX para el profesional", "Paciente"],
  ["exports.advanced", "Exportaciones avanzadas", "Paciente"],
  ["diet_library.full", "Biblioteca completa", "Taller"],
  ["agenda", "Agenda", "Agenda"],
  ["ai.recall_24h", "Recordatorio de 24 horas", "IA"],
  ["ai.pes", "Diagnóstico PES", "IA"],
  ["ai.diet_draft", "Borrador de dieta", "IA"],
  ["ai.credit_purchase", "Recarga de créditos (preparación)", "IA"],
  ["patients.limit", "Máximo de pacientes", "Límites"],
  ["consultations.monthly_limit", "Consultas por mes", "Límites"],
  ["ai.monthly_credits", "Créditos IA mensuales configurados", "Límites"],
];
const values = Object.fromEntries(
  entries.map(([key, , group]) => [
    key,
    group === "Límites"
      ? key === "ai.monthly_credits"
        ? 0
        : ("unlimited" as const)
      : group !== "IA",
  ]),
);
const catalog: Catalog = {
  entitlements: entries.map(([key, label, category], display_order) => ({
    key,
    label,
    category,
    display_order,
    value_type: category === "Límites" ? "limit" : "boolean",
  })),
  plans: [
    {
      id: "beta",
      code: "beta",
      name: "Nuthrick Beta",
      description: "Piloto SaaS con cero créditos IA incluidos.",
      active: true,
      display_order: 1,
      monthly_price: null,
      annual_price: null,
      currency: "MXN",
      values,
    },
    {
      id: "full",
      code: "full_access",
      name: "Nuthrick Full Access",
      description: "Acceso administrativo sin vencimiento.",
      active: true,
      display_order: 0,
      monthly_price: null,
      annual_price: null,
      currency: "MXN",
      values,
    },
  ],
};
catalog.plans.forEach((plan) => {
  plan.internal_only = true;
});
catalog.plans.unshift(
  ...(["Esencial", "Profesional"] as const).map((name, i) => ({
    ...catalog.plans[0],
    id: name.toLowerCase(),
    code: name.toLowerCase(),
    name,
    internal_only: false,
    credits_provisional: true,
    description: i
      ? "Para una consulta activa, con pacientes ilimitados y Taller IA."
      : "Para comenzar con herramientas clínicas y 30 pacientes activos.",
    monthly_price: i ? 499 : 349,
    annual_price: i ? 4990 : 3490,
    values: {
      ...Object.fromEntries(
        entries.map(([key, , group]) => [
          key,
          group === "Límites" ? "unlimited" : true,
        ]),
      ),
      "patients.limit": i ? ("unlimited" as const) : 30,
      "ai.monthly_credits": i ? 50 : 10,
      "ai.diet_draft": !!i,
      "exports.tex": !!i,
      "exports.advanced": !!i,
      "diet_library.full": !!i,
    },
  })),
);
const p: ProfessionalDetail = {
  id: "pilot",
  name: "José Pérez · Demo",
  email: "jose.piloto@example.test",
  created_at: "2026-09-23T12:00:00Z",
  last_activity: "2026-09-23T15:30:00Z",
  credits: 300,
  access: {
    plan_id: "beta",
    plan_name: "Nuthrick Beta",
    allowed: true,
    status: "trial",
    starts_at: "2026-09-23T12:00:00Z",
    ends_at: "2027-01-01T06:00:00Z",
    values,
    sources: Object.fromEntries(entries.map(([key]) => [key, "plan"])),
  },
  base_access: null,
  ai: {
    available: 300,
    included: 0,
    purchased: 300,
    consumed: 0,
    usage: [],
    ledger: [
      {
        type: "ADMIN_ADJUSTMENT",
        included_delta: 0,
        purchased_delta: 300,
        created_at: "2026-09-23T13:00:00Z",
      },
    ],
  },
  overrides: [],
  grants: [],
  audit: [
    {
      id: 1,
      action: "adjust_credits",
      actor: "Administrador",
      reason: "300 créditos de cortesía para el piloto",
      created_at: "2026-09-23T13:00:00Z",
    },
  ],
};
const fixtureDay = new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Mexico_City', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
function landingMetricsFixture(days: number) {
  if (new URLSearchParams(location.search).has('sinClics')) {
    return {
      since: null, landingSessions: 180, measuredSessions: 0, registrationSessions: 0,
      activatedSessions: 0, firstConsultationSessions: 0, channels: [], daily: [],
    };
  }
  const activity = [
    [8, 2, 0], [13, 3, 1], [11, 2, 1], [20, 6, 2], [17, 4, 1], [23, 7, 3], [14, 5, 2],
  ];
  const today = new Date(fixtureDay + 'T12:00:00Z');
  const daily = activity.slice(-days).map(([landing, starts, activated], index, entries) => {
    const date = new Date(today);
    date.setUTCDate(date.getUTCDate() + index - entries.length + 1);
    return { day: date.toISOString().slice(0, 10), landing, starts, activated };
  });
  const measuredSessions = daily.reduce((sum, day) => sum + day.landing, 0);
  const registrationSessions = daily.reduce((sum, day) => sum + day.starts, 0);
  const activatedSessions = daily.reduce((sum, day) => sum + day.activated, 0);
  return {
    since: daily[0].day + 'T16:00:00Z', daily, measuredSessions, registrationSessions, activatedSessions,
    landingSessions: measuredSessions + (days > 7 ? 28 : 0), firstConsultationSessions: 5,
    channels: [
      { kind: 'landing_google_click', clicks: 24, sessions: 20 },
      { kind: 'landing_email_click', clicks: 12, sessions: 11 },
      { kind: 'landing_plans_click', clicks: 17, sessions: 14 },
    ],
  };
}

type MetaRequest = { p_action?: string; p_page?: number; p_report_id?: string; p_report?: MetaAdsReport };

function metaHistoryFixture(args?: MetaRequest) {
  const key = 'nuthrick:visual-fixture:meta-history';
  type FixtureReport = { id: string; importedAt: string; report: MetaAdsReport };
  const db: { reports: FixtureReport[]; activeId: string | null } = JSON.parse(
    localStorage.getItem(key) ?? '{"reports":[],"activeId":null}',
  );
  if (args?.p_action === 'get') return db.reports.find(row => row.id === args.p_report_id)?.report ?? null;
  if (args?.p_action === 'save' && args.p_report) {
    const report = args.p_report;
    let row = db.reports.find(item => JSON.stringify(item.report) === JSON.stringify(report));
    if (!row) {
      row = { id: crypto.randomUUID(), importedAt: new Date().toISOString(), report };
      db.reports.unshift(row);
    }
    db.activeId = row.id;
    localStorage.setItem(key, JSON.stringify(db));
  } else if (args?.p_action === 'clear') {
    db.activeId = null;
    localStorage.setItem(key, JSON.stringify(db));
  }
  const offset = ((args?.p_page ?? 1) - 1) * 10;
  return { activeId: db.activeId, active: db.reports.find(row => row.id === db.activeId)?.report ?? null, total: db.reports.length,
    history: db.reports.slice(offset, offset + 10).map(({ id, importedAt, report }) => {
      const totals = summarizeMetaAds(report);
      return { id, importedAt, start: report.start, end: report.end, impressions: totals.impressions, clicks: totals.linkClicks, spent: totals.spent };
    }) };
}

export const supabase = {
  rpc(name: string, args?: MetaRequest & { p_days?: number; p_session_page?: number }) {
    const days = args?.p_days ?? 30;
    const request = Promise.resolve({
    error: null,
    data:
      name === "admin_meta_ads_history" ? metaHistoryFixture(args)
      : name === "admin_ai_operations" ? (args?.p_action === "alerts" ? {unread:aiOperationsFixture.alerts.unread} : args?.p_action === "mark_read" ? (aiOperationsFixture.alerts.unread=0,aiOperationsFixture.alerts.items.forEach(a=>a.is_read=true),{saved:true}) : aiOperationsFixture)
            : name === "admin_registration_journey"
        ? { days, since: null, landingVisits: 82, confirmed: 4, trials: 3, sessionPage: args?.p_session_page ?? 1, totalJourneys: 24, newProfessionalsToday: 2, funnel: [], clicks: [{ kind: "start_free", clicks: 18, sessions: 15 }], plans: [], daily: [{ day: fixtureDay, landing: 16, landingSessions: 14, starts: 5, startClicks: 7, plans: 2, registered: 2 }], recent: [
          { id: "demo-01", latest: fixtureDay + "T16:00:00Z", reached: 3, registeredAt: fixtureDay + "T16:01:00Z", events: [
            { kind: "landing", at: fixtureDay + "T15:55:00Z" },
            { kind: "landing_google_click", at: fixtureDay + "T15:58:00Z", surface: "landing" },
            { kind: "registration_open", at: fixtureDay + "T15:59:00Z" },
            { kind: "account_ready", at: fixtureDay + "T16:00:00Z" },
          ] },
          { id: "demo-02", latest: fixtureDay + "T15:00:00Z", reached: 1, events: [
            { kind: "landing", at: fixtureDay + "T14:58:00Z" },
            { kind: "landing_plans_click", at: fixtureDay + "T15:00:00Z", surface: "landing" },
          ] },
        ] }
      : name === "admin_landing_entry_metrics"
        ? landingMetricsFixture(days)
      : name === "admin_registration_trial_metrics"
        ? { launched_at: '2026-12-01T12:00:00Z', landing_sessions: 75, start_clicks: 18, start_sessions: 15, registration_sessions: 8, verified: 4, trials: 3, consultations_started: 2, consultations_completed: 1, active: 3, plan_clicks: 2, paid: 0, demo_started_sessions: 12, demo_completed_sessions: 7, demo_registration_sessions: 3, campaigns: [] }
      : name === "admin_site_analytics"
        ? { total: 124, days: 30, pageviews: 124, visitors: 87, daily: [{ day: fixtureDay, pageviews: 18, visitors: 12 }] }
        : name === "admin_commercial_costs"
          ? { checked_at: "2026-10-05", features: [{ feature: "ai.pes", usd_per_credit: 0.01, pricing_version: "demo" }] }
        : name === "plan_catalog"
        ? catalog.plans.filter((plan) => !plan.internal_only)
        : name === "my_access"
          ? { is_admin: true, access: p.access }
          : ((
              {
                overview: { registered: 5, active: 2, trial: 3, suspended: 0 },
                catalog,
                professional: p,
                professionals: {
                  items: [
                    p,
                    {
                      ...p,
                      id: "maria",
                      name: "María Rodríguez · Demo",
                      email: "maria.piloto@example.test",
                      credits: 0,
                    },
                  ],
                  total: 2,
                },
                audit: p.audit,
                ai_summary: { accounts: [p], usage: [] },
                codes: [
                  {
                    id: "beta-code",
                    name: "Piloto de cinco profesionales",
                    plan_id: "beta",
                    duration_days: 90,
                    initial_ai_credits: 0,
                    max_redemptions: 5,
                    redeemed_count: 2,
                    starts_at: "2026-09-23T12:00:00Z",
                    expires_at: "2026-12-31T06:00:00Z",
                    active: true,
                  },
                ],
              } as Record<string, unknown>
            )[args?.p_action ?? ""] ?? { saved: true }),
    });
    return Object.assign(request, { abortSignal: (_signal: AbortSignal) => request });
  },
};
