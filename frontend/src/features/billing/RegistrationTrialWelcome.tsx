import { useEffect, useState } from 'react';
import { ClipboardList, UserRound } from 'lucide-react';
import { Link, Navigate } from 'react-router-dom';
import { LoadingState } from '@/src/components/ui/Status';
import { useAccess } from '@/src/features/admin/AccessProvider';
import { useAuth } from '@/src/features/auth/AuthProvider';
import { isSimulation } from '@/src/features/simulator/state';
import { openMetaRegistrationConfirmation } from '@/src/features/marketing/metaRegistration';
import '../onboarding/ConsultationSetup.css';
import { getWelcomeReward } from '../onboarding/WelcomeReward';
import { activateRegistrationTrial, type RegistrationTrial } from './registrationTrial';

export function RegistrationTrialWelcome() {
  const { user, profile, loading, refreshProfile } = useAuth();
  const { refresh: refreshAccess } = useAccess();
  const [result, setResult] = useState<{ owner: string; access: RegistrationTrial; reward: Awaited<ReturnType<typeof getWelcomeReward>> }>();
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  const owner = user?.id;
  useEffect(() => {
    if (!owner || loading || isSimulation()) return;
    let current = true;
    async function activate() {
      try {
        const access = await activateRegistrationTrial();
        if (!current || !owner) return;
        if (access.state === 'activated' && openMetaRegistrationConfirmation()) return;
        if (access.state !== 'ineligible') {
          await Promise.all([refreshProfile(), refreshAccess()]);
        }
        const reward = access.access === 'free' ? await getWelcomeReward().catch(() => null) : null;
        if (current) setResult({ owner, access, reward });
      } catch {
        if (current) setError('No pudimos activar tu acceso gratuito. Intenta nuevamente.');
      }
    }
    void activate();
    return () => { current = false; };
  }, [owner, loading, refreshProfile, refreshAccess, attempt]);

  if (loading) return <LoadingState label="Verificando tu cuenta…" />;
  if (!user) return <Navigate to="/register" replace />;
  if (isSimulation() || result?.access.state === 'ineligible' && result.owner === owner) {
    return <Navigate to={profile?.onboarding_completed ? '/app' : '/onboarding'} replace />;
  }
  const access = result?.owner === owner ? result?.access : undefined;
  if (access?.state === 'expired') return <Navigate to="/app/my-plan" replace />;
  if (!error && access?.access !== 'free') return <LoadingState label="Activando tu espacio profesional…" />;

  return <RegistrationTrialWelcomeView error={error} reward={result?.owner === owner ? result?.reward : null} onRetry={() => {
    setError('');
    setAttempt(value => value + 1);
  }} />;
}

export function RegistrationTrialWelcomeView({ error = '', reward, onRetry }: {
  error?: string;
  reward?: Awaited<ReturnType<typeof getWelcomeReward>>;
  onRetry?: () => void;
}) {
  const state = { fromWelcome: true };
  return <main className="consultation-welcome registration-forest">
    <div className="consultation-welcome-layout">
      <div className="consultation-welcome-art" aria-hidden="true">
        <img src="/images/consultation-welcome-forest.webp" alt="" width="1080" height="1440" />
      </div>
      <img className="consultation-welcome-logo" src="/brand/logotipo-ivory.svg" alt="Nuthrick" width="164" height="40" />
      <section className="consultation-welcome-copy">
        <h1>Bienvenido a Nuthrick</h1>
        {error ? <div role="alert">
          <p>{error}</p>
          <button className="consultation-welcome-primary mt-4" type="button" onClick={onRetry}>Reintentar</button>
        </div> : <>
          <p>Todas tus herramientas de consulta están listas. Usa Nuthrick gratis con hasta 10 pacientes activos y amplía tu capacidad cuando crezca tu consultorio.</p>
          {reward && <p>
            <strong>{reward.welcome_available ? 'Ya tienes 5 créditos de IA disponibles.' : 'Recibiste 5 créditos de IA al registrarte.'}</strong>
            {!reward.extra_granted && ' Desbloquea otros 5 al completar tu perfil y registrar a tu primer paciente.'}
          </p>}
          <div className="consultation-welcome-actions">
            <Link className="consultation-welcome-primary" to="/app/consultation-templates/initial" state={state}><ClipboardList size={18} aria-hidden="true" /> Configurar mi consulta</Link>
            <Link className="registration-forest-profile" to="/app/profile" state={state}><UserRound size={18} aria-hidden="true" /> Configurar mi perfil profesional</Link>
          </div>
          <Link className="consultation-welcome-later inline-flex items-center mt-3" to="/app" state={state}>Entrar al sistema</Link>
        </>}
      </section>
    </div>
  </main>;
}
