import { CreditEstimates } from './CreditEstimates';
import { useEffect, useState, type ButtonHTMLAttributes } from 'react';
import {useAccess} from '@/src/features/admin/AccessProvider';
import {canUseFeature} from '@/src/features/admin/api';
import { LoaderCircle, Sparkles } from 'lucide-react';
import { aiMessages, getAIBalance, type AIBalance, type AIState } from '@/src/services/ai';

export function AIButton({ state = 'idle', children = 'Generar con IA', disabled, capability, ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { state?: AIState; capability?: string }) {
  const {data}=useAccess();
  const restricted=Boolean(data && capability && !canUseFeature(data.access,capability));
  return <button {...props} type="button" title={restricted?'Esta función no está incluida en tu acceso':props.title ?? 'Asistencia con inteligencia artificial'} disabled={restricted || disabled || state === 'generating' || state === 'uncertain' || state === 'insufficient'} aria-busy={state === 'generating'} className={`inline-flex items-center justify-center gap-2 rounded-xl bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white transition-colors enabled:hover:bg-blue-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-55 ${props.className ?? ''}`}>
    {state === 'generating' ? <LoaderCircle size={16} aria-hidden="true" className="shrink-0 animate-spin motion-reduce:animate-none" /> : <Sparkles size={16} aria-hidden="true" className="shrink-0" />}
    {state === 'generating' ? 'Generando…' : children}
  </button>;
}
export function AIGenerationState({ state }: { state: AIState }) {
  if (state === 'idle') return null;
  const messages = { generating: 'Generando…', ready: 'Listo', error: 'No se pudo generar.', insufficient: aiMessages.insufficient_credits, uncertain: aiMessages.provider_outcome_unknown };
  return <p role="status" aria-live="polite" className="mt-2 text-sm text-[#52675f]">{messages[state]}{state === 'insufficient' && <> <a href="/app/credits" target="_blank" rel="noopener noreferrer" className="font-semibold underline">Ver saldo y recargar</a></>}</p>;
}
export function AIUsageIndicator() {
  const [balance,setBalance] = useState<AIBalance | null>(null);
  const [failed,setFailed] = useState(false);
  useEffect(() => {
    let alive = true;
    const refresh = () => { void getAIBalance().then(value => { if (alive) { setBalance(value); setFailed(false); } }).catch(() => { if (alive) setFailed(true); }); };
    refresh(); window.addEventListener('nuthrick:ai-balance',refresh); window.addEventListener('focus',refresh);
    return () => { alive = false; window.removeEventListener('nuthrick:ai-balance',refresh); window.removeEventListener('focus',refresh); };
  },[]);
  return <div className="rounded-xl border border-[#dfe5e1] bg-white px-3 py-2 text-xs text-[#52675f]" role="status">
    <span className="font-semibold text-[#173d36]">IA</span><span className="ml-2">{failed ? 'Saldo no disponible' : balance ? `${balance.available_credits.toLocaleString('es-MX',{ maximumFractionDigits: 3 })} créditos disponibles` : 'Consultando saldo…'}</span>
    {!failed && balance && balance.reserved_credits > 0 && <p className="mt-1">{balance.reserved_credits.toLocaleString('es-MX')} en reserva</p>}
    {!failed && balance && <CreditEstimates estimates={balance.estimates} available={balance.available_credits} />}
    {!failed && balance?.available_credits === 0 && <a className="mt-2 block underline" href="/app/credits" target="_blank" rel="noopener noreferrer">Ver saldo y recargar</a>}
  </div>;
}
