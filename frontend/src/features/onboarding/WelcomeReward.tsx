import { Check, Gift } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { supabase } from '@/src/lib/supabase';
import { isSimulation } from '@/src/features/simulator/state';
import './WelcomeReward.css';

type WelcomeReward = {
  profile_completed: boolean;
  patient_registered: boolean;
  extra_granted: boolean;
  welcome_available: boolean;
};

export async function getWelcomeReward(): Promise<WelcomeReward | null> {
  if (isSimulation()) return null;
  const { data, error } = await supabase.rpc('my_welcome_reward');
  return !error && typeof data?.extra_granted === 'boolean' ? data : null;
}

export function WelcomeRewardCard({ owner }: { owner?: string }) {
  const [reward, setReward] = useState<WelcomeReward | null>(null);
  useEffect(() => {
    if (!owner) return;
    let current = true;
    void getWelcomeReward().then((result) => {
      if (current) setReward(result);
    }).catch(() => {});
    return () => { current = false; };
  }, [owner]);

  if (!owner || !reward || reward.extra_granted) return null;
  const steps = [
    { done: reward.profile_completed, label: 'Completar mi perfil', to: '/app/profile', hint: 'Nombre, título profesional y presentación.' },
    { done: reward.patient_registered, label: 'Registrar a mi primer paciente', to: '/app/patients' },
  ];
  const completed = steps.filter(step => step.done).length;
  return <section className="welcome-reward" aria-labelledby="welcome-reward-title">
    <Gift size={26} aria-hidden="true" className="welcome-reward-icon" />
    <div className="welcome-reward-body">
      <h2 id="welcome-reward-title">Desbloquea 5 créditos de IA más</h2>
      <p>Recibiste 5 créditos al registrarte. Completa estos dos pasos para recibir otros 5.</p>
      <label className="welcome-reward-progress">
        <span>Avance del bono <strong>{completed * 50}%</strong></span>
        <progress value={completed} max={2} aria-label="Avance del bono" />
      </label>
      <ul>
        {steps.map(step => <li key={step.to}>
          {step.done
            ? <span><Check size={16} aria-label="Completado" /> {step.label}</span>
            : <Link to={step.to}>{step.label} <span aria-hidden="true">→</span></Link>}
          {!step.done && step.hint && <small>{step.hint}</small>}
        </li>)}
      </ul>
      <small>Cada bono vence 90 días después de acreditarse.</small>
    </div>
  </section>;
}
