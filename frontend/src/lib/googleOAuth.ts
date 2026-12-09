import { createClient } from '@supabase/supabase-js';
import { productOriginAllowed } from '../../../supabase/functions/_shared/site';
import { authRedirectUrl, SITE_ORIGIN } from './site';
import { hasSupabaseConfig, supabase } from './supabase';

const storageKey = 'nuthrick-google-oauth';
let oauthClient: ReturnType<typeof createClient> | undefined;
let pendingReturn: Promise<void> | undefined;

function googleAuth() {
  oauthClient ??= createClient(
    import.meta.env.VITE_SUPABASE_URL,
    import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
    {
      auth: {
        flowType: 'pkce',
        storageKey,
        autoRefreshToken: false,
        detectSessionInUrl: false,
        // Persist the verifier across navigation in this tab. The main client
        // owns session storage and still accepts email links opened elsewhere.
        storage: {
          getItem: key => key === storageKey ? null : sessionStorage.getItem(key),
          setItem: (key, value) => { if (key !== storageKey) sessionStorage.setItem(key, value); },
          removeItem: key => { if (key !== storageKey) sessionStorage.removeItem(key); },
        },
      },
    },
  );
  return oauthClient.auth;
}

export async function signInWithGoogle() {
  if (!hasSupabaseConfig) throw new Error('El acceso con Google no está disponible.');
  const origin = window.location.origin;
  const redirectTo = productOriginAllowed(origin, SITE_ORIGIN)
    ? new URL('/auth/callback', origin).toString()
    : authRedirectUrl('/auth/callback');
  if (new URL(redirectTo).origin !== origin) {
    window.location.assign(new URL('/login', SITE_ORIGIN));
    return;
  }
  const { error } = await googleAuth().signInWithOAuth({ provider: 'google', options: { redirectTo } });
  if (error) throw error;
}

export function finishGoogleOAuth() {
  if (!hasSupabaseConfig || window.location.pathname !== '/auth/callback') return;
  if (pendingReturn) return pendingReturn;

  const url = new URL(window.location.href);
  const code = url.searchParams.get('code');
  if (!code) return;

  pendingReturn = (async () => {
    try {
      const { data, error } = await googleAuth().exchangeCodeForSession(code);
      if (error) throw error;
      const result = await supabase.auth.setSession({
        access_token: data.session.access_token,
        refresh_token: data.session.refresh_token,
      });
      if (result.error) throw result.error;
    } finally {
      url.searchParams.delete('code');
      url.searchParams.delete('sb_flow_id');
      window.history.replaceState(window.history.state, '', url);
    }
  })();
  return pendingReturn;
}
