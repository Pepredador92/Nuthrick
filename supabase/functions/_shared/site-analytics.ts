/** Public categories only: never persist a patient link, query, or profile slug. */
export function publicVisitPath(value: unknown): string | null {
  if (typeof value !== 'string' || value.length > 2048 || !value.startsWith('/') || value.startsWith('//')) return null;
  const path = value.split(/[?#]/, 1)[0].replace(/\/$/, '') || '/';
  if (['/', '/planes', '/privacy', '/terms', '/refunds'].includes(path)) return path;
  if (/^\/p\/[a-z0-9-]+$/i.test(path)) return '/perfil-publico';
  if (/^\/p\/[a-z0-9-]+\/agendar$/i.test(path)) return '/reservar-cita';
  return null;
}
export function publicReferrer(value: unknown): string {
  if (typeof value !== 'string') return '';
  try {
    const url = new URL(value);
    return /^https?:$/.test(url.protocol) && !url.username && !url.password && /^[a-z0-9.-]+$/i.test(url.hostname) ? url.origin.slice(0, 200) : '';
  } catch { return ''; }
}

export function publicProfileSlug(value: unknown): string | null {
  return typeof value === 'string' && value.length >= 3 && value.length <= 80 &&
      /^[a-z0-9]+(?:-[a-z0-9]+)*$/i.test(value) ? value.toLowerCase() : null;
}

export const landingActionKinds = ['landing_google_click', 'landing_email_click', 'landing_plans_click'] as const;
export type LandingActionKind = typeof landingActionKinds[number];

export const registrationKinds = [
  ...landingActionKinds,
  'landing', 'start_free', 'register_link', 'plans_view', 'plan_click', 'registration_open',
  'preview_started', 'preview_step', 'preview_completed',
  'account_google', 'account_email', 'account_ready', 'profile_submit', 'profile_ready', 'checkout_submit', 'checkout_ready',
] as const;
export type RegistrationKind = typeof registrationKinds[number];
export const demoCases = ['control-de-peso', 'nutricion-deportiva', 'prenatal', 'enfermedad-cronica'] as const;
export type DemoCase = typeof demoCases[number];
export type RegistrationEvent = {
  demoCase?: DemoCase;
  demoStep?: number;
  id: string;
  kind: RegistrationKind;
  planId?: string;
  interval?: 'monthly' | 'annual';
  surface?: 'landing' | 'plans' | 'chat' | 'demo';
  checkoutId?: string;
};

const registrationUuid = /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;

export function registrationEvent(value: unknown): RegistrationEvent | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  const { id, kind, planId, interval, surface, checkoutId, demoCase, demoStep } = value as Record<string, unknown>;
  const hasDemo = demoCase !== undefined || demoStep !== undefined;
  const validStep = kind === 'preview_started' ? demoStep === 1
    : kind === 'preview_step' ? demoStep === 2 || demoStep === 3
    : (kind === 'preview_completed' || kind === 'register_link') && demoStep === 4;
  if ((kind === 'preview_step' && !hasDemo)
    || (hasDemo && (!demoCases.includes(demoCase as DemoCase) || !validStep || surface !== 'demo'
      || planId !== undefined || interval !== undefined))
    || typeof id !== 'string' || !registrationUuid.test(id)
    || !registrationKinds.includes(kind as RegistrationKind)
    || (planId !== undefined && (typeof planId !== 'string' || !registrationUuid.test(planId)))
    || (checkoutId !== undefined && (typeof checkoutId !== 'string' || !registrationUuid.test(checkoutId)))
    || (interval !== undefined && interval !== 'monthly' && interval !== 'annual')
    || (surface !== undefined && surface !== 'landing' && surface !== 'plans' && surface !== 'chat' && surface !== 'demo')
    || ((kind === 'preview_started' || kind === 'preview_completed') && (surface !== 'demo' || planId !== undefined || interval !== undefined))
    || (landingActionKinds.includes(kind as LandingActionKind)
      && (surface !== 'landing' || planId !== undefined || interval !== undefined || hasDemo))
    || (kind === 'plan_click' && (!planId || !interval))
    || (kind === 'checkout_ready' ? !checkoutId : checkoutId !== undefined)) return null;
  return {
    ...(hasDemo ? { demoCase: demoCase as DemoCase, demoStep: demoStep as number } : {}),
    id, kind: kind as RegistrationKind,
    ...(typeof planId === 'string' ? { planId } : {}),
    ...(interval ? { interval } : {}),
    ...(surface ? { surface } : {}),
    ...(typeof checkoutId === 'string' ? { checkoutId } : {}),
  };
}

export function registrationRequiresAccount(kind: RegistrationKind) {
  return kind === 'account_ready' || kind === 'profile_ready' || kind === 'checkout_ready';
}
