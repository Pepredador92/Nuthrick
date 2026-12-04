import { supabase } from '@/src/lib/supabase';
import { registrationTrialAttribution } from '@/src/services/siteAnalytics';

export const registrationTrialPath = '/app/bienvenida';

export type RegistrationTrial = {
  state: 'activated' | 'existing' | 'expired' | 'ineligible';
  starts_at?: string;
  ends_at?: string;
};

export async function activateRegistrationTrial(): Promise<RegistrationTrial> {
  const { data, error } = await supabase.rpc('activate_registration_trial', registrationTrialAttribution());
  if (error || !data) throw new Error('No pudimos confirmar tu prueba. Intenta nuevamente.');
  return data as RegistrationTrial;
}
