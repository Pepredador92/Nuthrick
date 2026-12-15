import { useEffect, useState } from 'react';
import { ClipboardList, UserRound } from 'lucide-react';
import { Link, Navigate } from 'react-router-dom';
import { LoadingState } from '@/src/components/ui/Status';
import { Brand } from '@/src/components/ui/Brand';
import { useAccess } from '@/src/features/admin/AccessProvider';
import { useAuth } from '@/src/features/auth/AuthProvider';
import { isSimulation } from '@/src/features/simulator/state';
import { openMetaRegistrationConfirmation } from '@/src/features/marketing/metaRegistration';
import './registration-trial-welcome.css';
import { activateRegistrationTrial, type RegistrationTrial } from './registrationTrial';

export function RegistrationTrialWelcome() {
  const { user, profile, loading, refreshProfile } = useAuth();
  const { refresh: refreshAccess } = useAccess();
  const [result, setResult] = useState<{ owner: string; access: RegistrationTrial }>();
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
        if (current) setResult({ owner, access });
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

  return <RegistrationTrialWelcomeView error={error} onRetry={() => {
    setError('');
    setAttempt(value => value + 1);
  }} />;
}

export function RegistrationTrialWelcomeView({ error = '', onRetry }: {
  error?: string;
  onRetry?: () => void;
}) {
  return <main className="min-h-screen bg-[var(--background)] px-5 py-10">
    <section className="trial-welcome-card mx-auto max-w-2xl rounded-3xl border p-6 sm:p-10">
      <Brand />
      {error ? <div className="mt-8" role="alert">
        <p>{error}</p><button className="nuth-button mt-4" type="button" onClick={onRetry}>Reintentar</button>
      </div> : <>
        <h1 className="trial-welcome-title mt-8">Bienvenido a <em>Nuthrick</em></h1>
        <p className="mt-4 text-sm leading-6">
          <strong>Tu espacio está listo, sin mensualidad.</strong>
          <span className="block">Todas las herramientas de consulta están disponibles para hasta 10 pacientes activos. Puedes archivar expedientes para liberar espacio o activar Expansión cuando necesites atender a más.</span>
          <span className="block">La inteligencia artificial funciona con créditos que puedes recargar por separado.</span>
        </p>
        <p className="my-7 text-base leading-7 sm:my-9">Ya eres parte de quienes acompañan a sus pacientes de la forma correcta.</p>
        <h2 className="text-lg font-semibold">Te recomendamos empezar por personalizar tu consulta o configurar tu perfil profesional.</h2>
        <p className="mt-2 text-base">¿Qué quieres hacer primero?</p>
        <div className="mt-4 flex flex-wrap gap-3">
          <Link className="nuth-button" to="/app/consultation-templates/initial" state={{ fromWelcome: true }}><ClipboardList size={18} aria-hidden="true" /> Configurar mi consulta</Link>
          <Link className="nuth-button-secondary" to="/app/profile" state={{ fromWelcome: true }}><UserRound size={18} aria-hidden="true" /> Configurar mi perfil profesional</Link>
        </div>
        <Link className="mt-4 inline-block text-sm underline" to="/app" state={{ fromWelcome: true }}>Hacerlo después y entrar al sistema</Link>
      </>}
    </section>
  </main>;
}
