"use client";

import { useState } from 'react';
import { LoaderCircle } from 'lucide-react';
import { authRedirectUrl } from '@/src/lib/site';
import { hasSupabaseConfig, supabase } from '@/src/lib/supabase';
import { isSimulation } from '@/src/features/simulator/state';
import { signIntoSimulation } from '@/src/features/simulator/api';
import { registrationTrialPath } from '@/src/features/billing/registrationTrial';
import { rememberPrivateReturn } from '@/src/features/auth/privateReturn';
import { trackRegistration } from '@/src/services/siteAnalytics';
import { TrackedRegistrationLink } from './TrackedRegistrationLink';

type RegistrationEvent = Parameters<typeof trackRegistration>[0];

export function GoogleRegistrationButton({
  event,
  className = '',
  'data-cta': dataCta,
}: {
  event: RegistrationEvent;
  className?: string;
  'data-cta'?: string;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const continueWithGoogle = async () => {
    if (busy) return;
    setError('');
    trackRegistration(event);

    if (isSimulation()) {
      setBusy(true);
      try {
        await signIntoSimulation();
        window.location.assign('/onboarding');
      } catch (caught) {
        setError(caught instanceof Error ? caught.message : 'No pudimos simular el acceso.');
        setBusy(false);
      }
      return;
    }

    if (!hasSupabaseConfig) {
      setError('Conecta el nuevo proyecto de Supabase para habilitar el acceso.');
      return;
    }

    setBusy(true);
    trackRegistration({ kind: 'registration_open' });
    trackRegistration({ kind: 'account_google' });
    rememberPrivateReturn(registrationTrialPath);
    try {
      const { error: authError } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: { redirectTo: authRedirectUrl('/auth/callback') },
      });
      if (authError) throw authError;
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'No pudimos iniciar con Google. Intenta nuevamente.');
      setBusy(false);
    }
  };

  return <div className="landing-google-action">
    <button type="button" className={`landing-google-auth ${className}`.trim()} data-cta={dataCta}
      onClick={() => { void continueWithGoogle(); }} disabled={busy} aria-busy={busy}>
      <span className="landing-google-mark" aria-hidden="true">G</span>
      <span>Continuar con Google</span>
      {busy && <LoaderCircle className="landing-google-spinner" size={16} aria-label="Conectando con Google" />}
    </button>
    <TrackedRegistrationLink className="landing-email-signup-link" href="/register" event={event}>Registrarte con correo</TrackedRegistrationLink>
    {error && <p className="landing-google-error" role="alert">{error}</p>}
  </div>;
}
