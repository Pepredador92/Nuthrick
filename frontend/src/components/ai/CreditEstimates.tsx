import type { CreditEstimate } from '@/src/services/ai';

const labels: Record<string,string> = {
  recall_24h: 'Recordatorio de 24 horas',
  pes_diagnosis: 'Diagnóstico PES',
  consultation_support: 'Objetivos',
  consultation_summary: 'Resumen de consulta',
  patient_instructions: 'Indicaciones',
  intervention_strategy: 'Estrategias',
  diet_draft: 'Plan de alimentación',
};
export function CreditEstimates({ estimates, available }: { estimates?: CreditEstimate[]; available: number }) {
  if (!estimates?.length || available <= 0) return null;
  return <details className="mt-3 text-sm">
    <summary className="cursor-pointer font-semibold">Consumo estimado por solicitud</summary>
    <ul className="my-2 space-y-2">
      {estimates.map(({feature, average, ceiling}) => <li key={feature}>
        <strong>{labels[feature] ?? 'Asistencia clínica'}</strong>
        <span className="block">{average != null ? `Promedio de 30 días · ${average} créditos` :
          ceiling != null ? `Reserva máxima · ${ceiling} créditos` : `Reserva variable hasta el saldo disponible de ${available} créditos`}</span>
      </li>)}
    </ul>
    <p>El promedio usa al menos tres solicitudes completadas. El consumo depende del contenido y de la respuesta. Una acción puede incluir varias solicitudes.</p>
  </details>;
}
