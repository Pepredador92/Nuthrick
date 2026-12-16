import { publicProfileSlug, publicReferrer, publicVisitPath, registrationEvent, type RegistrationEvent } from '../../../supabase/functions/_shared/site-analytics';
import { isSimulation } from '@/src/features/simulator/state';
const sessionKey = 'nuthrick:analytics-session';
const sessionCookie = 'nuthrick_analytics_session';
let memorySession: string | undefined;
function validSession(value: string | null | undefined): value is string {
  return Boolean(value && /^[a-f0-9]{32}$/.test(value));
}

function cookieSession() {
  try {
    const prefix = `${sessionCookie}=`;
    const value = document.cookie.split(';').map((part) => part.trim())
      .find((part) => part.startsWith(prefix))?.slice(prefix.length);
    return validSession(value) ? value : undefined;
  } catch {
    return undefined;
  }
}

function saveSessionCookie(value: string) {
  try {
    document.cookie = `${sessionCookie}=${value}; Path=/; SameSite=Lax${location.protocol === 'https:' ? '; Secure' : ''}`;
    return cookieSession() === value;
  } catch {
    return false;
  }
}

function sessionId() {
  // A first-party session cookie survives reloads and is shared by tabs, so
  // the database can deduplicate repeated views from the same browser session.
  const cookie = cookieSession();
  if (cookie) return cookie;

  let stored: string | null = null;
  try { stored = localStorage.getItem(sessionKey); } catch { /* Fall through to tab storage. */ }
  if (!validSession(stored)) {
    try { stored = sessionStorage.getItem(sessionKey); } catch { /* Fall through to memory. */ }
  }

  const value = validSession(stored) ? stored : memorySession ?? crypto.randomUUID().replace(/-/g, '');
  if (saveSessionCookie(value)) return value;

  // Keep the same behavior when first-party cookies are disabled.
  try { localStorage.setItem(sessionKey, value); } catch { /* Fall through to tab storage. */ }
  try { sessionStorage.setItem(sessionKey, value); } catch { /* Fall through to memory. */ }
  memorySession = value;
  return value;
}

const campaignKey = 'nuthrick:registration-campaign';

function rememberRegistrationCampaign(path: string) {
  try {
    const query = new URL(path, window.location.origin).searchParams;
    const campaign = Object.fromEntries(Object.entries({
      source: query.get('utm_source'),
      campaign: query.get('utm_id') || query.get('utm_campaign'),
      ad: query.get('ad_id') || query.get('utm_content'),
      creative: query.get('creative_id'),
    }).filter(([, value]) => typeof value === 'string' && /^[a-zA-Z0-9_-]{1,72}$/.test(value)));
    if (Object.keys(campaign).length && !sessionStorage.getItem(campaignKey)) {
      sessionStorage.setItem(campaignKey, JSON.stringify(campaign));
    }
  } catch { /* Missing attribution never blocks registration. */ }
}

export function registrationTrialAttribution() {
  try {
    return {
      p_session_id: typeof globalThis.crypto?.randomUUID === 'function' ? sessionId() : null,
      p_campaign: JSON.parse(sessionStorage.getItem(campaignKey) ?? '{}') as Record<string, string>,
    };
  } catch {
    return { p_session_id: null, p_campaign: {} };
  }
}

export function trackSiteVisit(path: string) {
  if (isSimulation() || !globalThis.crypto?.randomUUID) return;
  const category = publicVisitPath(path);
  // A profile visit is tracked after the published page has loaded.
  if (!category || category === '/perfil-publico') return;
  if (category === '/') rememberRegistrationCampaign(path);
  sendAnalytics({
    path: category, referrer: publicReferrer(document.referrer),
    ...(category === '/' ? { landingEvent: { id: crypto.randomUUID(), kind: 'landing' } } : {}),
  });
}

export async function trackPublicProfileVisit(profileSlug: string) {
  const slug = publicProfileSlug(profileSlug);
  if (!slug || isSimulation()) return;
  try {
    const { supabase } = await import('@/src/lib/supabase');
    const { data: { session }, error } = await supabase.auth.getSession();
    if (!error) sendAnalytics({
      path: '/perfil-publico', profileSlug: slug, referrer: publicReferrer(document.referrer),
    }, session?.access_token);
  } catch { /* Analytics never interrupts the public profile. */ }
}

export function trackRegistration(event: Omit<RegistrationEvent, 'id' | 'kind'> & {
  kind: Exclude<RegistrationEvent['kind'], 'landing'>;
}, accessToken?: string) {
  if (typeof window === 'undefined' || isSimulation() || !globalThis.crypto?.randomUUID) return;
  if (event.kind === 'preview_started') rememberRegistrationCampaign(window.location.pathname + window.location.search);
  const registration = registrationEvent({ ...event, id: crypto.randomUUID() });
  if (registration) sendAnalytics({ registration }, accessToken);
}

function sendAnalytics(body: Record<string, unknown>, accessToken?: string) {
  try {
    void fetch(`${import.meta.env.VITE_SUPABASE_URL}/functions/v1/site-analytics`, {
      method: 'POST', keepalive: true, referrerPolicy: 'no-referrer',
      headers: {
        'Content-Type': 'application/json', apikey: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
        ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
      },
      body: JSON.stringify({ ...body, sessionId: sessionId() }),
    }).catch(() => undefined);
  } catch { /* Keep telemetry independent of registration and checkout. */ }
}

// Separate from registration, attribution and Meta. Only public section codes are accepted.
export async function trackLandingInterest(key: 'weight' | 'energy' | 'prenatal' | 'diabetes' | 'video' |
  'interviews' | 'review' | 'evaluation' | 'link' | 'workshop' | 'practice' | 'costs') {
  if (typeof window === 'undefined' || isSimulation() || !globalThis.crypto?.randomUUID) return;
  try {
    const { supabase, hasSupabaseConfig } = await import('@/src/lib/supabase');
    if (!hasSupabaseConfig) return;
    const args = { p_session: sessionId(), p_interest: key };
    const result = await supabase.rpc('record_landing_interest', args);
    // A quick interaction can reach the database before the initial visit.
    if (!result.error && result.data === false) {
      await new Promise(resolve => setTimeout(resolve, 1800));
      await supabase.rpc('record_landing_interest', args);
    }
  } catch { /* Optional analytics must never interrupt navigation. */ }
}
