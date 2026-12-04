import { useEffect, useState } from 'react';
import { ArrowRight, ClipboardList, UserRound } from 'lucide-react';
import { Link, Navigate } from 'react-router-dom';
import { LoadingState } from '@/src/components/ui/Status';
import { Brand } from '@/src/components/ui/Brand';
import { useAccess } from '@/src/features/admin/AccessProvider';
import { useAuth } from '@/src/features/auth/AuthProvider';
import { isSimulation } from '@/src/features/simulator/state';
import { dateLabel } from './api';
import { activateRegistrationTrial, type RegistrationTrial } from './registrationTrial';

export function RegistrationTrialWelcome() {
  const { user, profile, loading, refreshProfile } = useAuth();
  const { refresh: refreshAccess } = useAccess();
  const [result, setResult] = useState<{ owner: string; trial: RegistrationTrial }>();
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  const owner = user?.id;
  useEffect(() => {
    if (!owner || loading || isSimulation()) return;
    let current = true;
    async function activate() {
      try {
        const trial = await activateRegistrationTrial();
        if (!current || !owner) return;
        if (trial.state !== 'ineligible') {
          await Promise.all([refreshProfile(), refreshAccess()]);
        }
        if (current) setResult({ owner, trial });
      } catch {
        if (current) setError('No pudimos confirmar tu prueba. Intenta nuevamente.');
      }
    }
    void activate();
    return () => { current = false; };
  }, [owner, loading, refreshProfile, refreshAccess, attempt]);

  if (loading) return <LoadingState label="Verificando tu cuenta…" />;
  if (!user) return <Navigate to="/register" replace />;
  if (isSimulation() || result?.trial.state === 'ineligible' && result.owner === owner) {
    return <Navigate to={profile?.onboarding_completed ? '/app' : '/onboarding'} replace />;
  }
  const trial = result?.owner === owner ? result?.trial : undefined;
  if (trial?.state === 'expired') return <Navigate to="/app/my-plan" replace />;
  if (!error && !trial?.ends_at) return <LoadingState label="Activando tu espacio profesional…" />;

  return <main className="min-h-screen bg-[var(--background)] px-5 py-10">
    <section className="mx-auto max-w-2xl rounded-3xl border border-[var(--nuth-line)] bg-[var(--nuth-surface)] p-6 sm:p-10">
      <Brand />
      {error ? <div className="mt-8" role="alert">
        <p>{error}</p><button className="nuth-button mt-4" type="button" onClick={() => {
          setError(''); setAttempt(value => value + 1);
        }}>Reintentar</button>
      </div> : <>
        <h1 className="mt-8 text-3xl font-semibold tracking-tight sm:text-4xl">Bienvenido a Nuthrick</h1>
        <p className="mt-3 text-base leading-7">Ya eres parte de quienes acompañan a sus pacientes de la forma correcta.</p>
        <p className="mt-3 text-sm leading-6">Tu prueba de 30 días con los beneficios de Profesional está activa hasta el {dateLabel(trial?.ends_at)}.</p>
        <h2 className="mt-8 text-lg font-semibold">¿Qué quieres hacer primero?</h2>
        <div className="mt-4 flex flex-wrap gap-3">
          <Link className="nuth-button" to="/app/consultation-templates/initial" state={{ fromTrialWelcome: true }}><ClipboardList size={18} aria-hidden="true" /> Configurar mi consulta <ArrowRight size={16} aria-hidden="true" /></Link>
          <Link className="nuth-button-secondary" to="/app/profile" state={{ fromTrialWelcome: true }}><UserRound size={18} aria-hidden="true" /> Configurar mi perfil profesional</Link>
        </div>
        <Link className="mt-4 inline-block text-sm underline" to="/app" state={{ fromTrialWelcome: true }}>Hacerlo después y entrar al sistema</Link>
      </>}
    </section>
  </main>;
}
