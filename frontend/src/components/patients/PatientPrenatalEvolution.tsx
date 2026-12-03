import { PrenatalEvolutionChart, PrenatalGainChart } from "@/src/components/consultations/PrenatalWeightCharts";
import type { PrenatalExport } from "@/src/features/evolution/prenatalEvolution";
import "@/src/components/consultations/PrenatalMeasurements.css";

export function PatientPrenatalEvolution({ evolution, ids, throughTerm = false, onTermViewChange }: PrenatalExport & {
  onTermViewChange?: (value: boolean) => void;
}) {
  const { gain, trend } = evolution;
  return <section className="prenatal-workspace min-w-0" aria-label="Evolución prenatal">
    {gain && ids.includes("prenatal-gain") && <PrenatalGainChart {...gain} />}
    {trend && ids.includes("prenatal-trend") && <PrenatalEvolutionChart {...trend}
      termView={onTermViewChange ? { throughTerm, onChange: onTermViewChange } : undefined} />}
  </section>;
}
