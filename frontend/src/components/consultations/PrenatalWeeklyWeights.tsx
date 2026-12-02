import { useId, useState, type FormEvent } from "react";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { Input } from "@/src/components/ui/FormField";
import { clinicalNumber, gestationalAge, gestationalWeekLabel, type PrenatalWeeklyWeight } from "@/src/features/consultations/prenatalMeasurements";

type Entry = { original: number | null; week: string; day: string; weight: string };
const options = Array.from({ length: 43 }, (_, index) => index + 1);
const dayOptions = Array.from({ length: 7 }, (_, index) => index);

export function PrenatalWeeklyWeights({ weights, gestation, disabled, pending, onChange, onDiscard, onSave, onEditing }: {
  weights: PrenatalWeeklyWeight[];
  gestation: number | null;
  disabled: boolean;
  pending: boolean;
  onChange: (weights: PrenatalWeeklyWeight[]) => void;
  onDiscard: () => void;
  onSave: () => void;
  onEditing: (editing: boolean) => void;
}) {
  const title = useId();
  const [entry, setEntry] = useState<Entry | null>(null);
  const [removal, setRemoval] = useState<number | null>(null);
  const [error, setError] = useState("");

  const edit = (weight?: PrenatalWeeklyWeight) => {
    setEntry(weight ? {
      original: weight.gestation_days, week: String(Math.floor(weight.gestation_days / 7)),
      day: weight.days_known ? String(weight.gestation_days % 7) : "", weight: String(weight.weight),
    } : { original: null, week: "", day: "", weight: "" });
    setRemoval(null);
    setError("");
    onEditing(true);
  };

  const cancel = () => { setEntry(null); setError(""); onEditing(false); };

  const apply = (event: FormEvent) => {
    event.preventDefault();
    if (!entry || disabled) return;
    const days = gestationalAge(entry.week, entry.day);
    const weight = clinicalNumber(entry.weight, 0.1, 1000);
    if (days === null || weight === null) { setError("Elige la semana y escribe un peso válido en kg."); return; }
    if (gestation !== null && days > gestation) { setError("Elige una semana o día que ya haya transcurrido en esta consulta."); return; }
    if (weights.some(point => point.gestation_days === days && point.gestation_days !== entry.original)) {
      setError("Ya hay un peso para esa semana y día. Puedes editar el registro existente.");
      return;
    }
    onChange([...weights.filter(point => point.gestation_days !== entry.original), {
      gestation_days: days, days_known: entry.day !== "", weight,
    }].sort((a, b) => a.gestation_days - b.gestation_days));
    cancel();
  };

  return <section className="prenatal-card" aria-labelledby={title}>
    <div className="prenatal-capture-top">
      <div>
        <h3 id={title}>Pesos por semana de gestación</h3>
        <p className="prenatal-muted">Registra los pesos previos que conozcas de este embarazo.</p>
      </div>
      <button type="button" className="nuth-button-secondary" disabled={disabled || !!entry} onClick={() => edit()}><Plus size={16} /> Agregar peso</button>
    </div>
    {entry && <form className="prenatal-weekly-editor" onSubmit={apply}>
      <fieldset className="prenatal-fields" disabled={disabled}>
        <label className="prenatal-field">Semana del registro
          <select autoFocus className="nuth-input mt-1.5 block w-full" value={entry.week} onChange={event => setEntry({ ...entry, week: event.target.value })}>
            <option value="">Elige la semana</option>{options.map(week => <option key={week} value={week}>{week}</option>)}
          </select>
        </label>
        <label className="prenatal-field">Días del registro (opcional)
          <select className="nuth-input mt-1.5 block w-full" value={entry.day} onChange={event => setEntry({ ...entry, day: event.target.value })}>
            <option value="">Sin registrar</option>{dayOptions.map(day => <option key={day} value={day}>{day}</option>)}
          </select>
        </label>
        <label className="prenatal-field">Peso del registro (kg)
          <Input className="mt-1.5" inputMode="decimal" value={entry.weight} onChange={event => setEntry({ ...entry, weight: event.target.value })} />
        </label>
      </fieldset>
      {error && <p className="prenatal-alert" role="alert">{error}</p>}
      <div className="flex flex-wrap gap-2">
        <button type="submit" className="nuth-button" disabled={disabled}>{entry.original === null ? "Agregar al registro" : "Aplicar cambios"}</button>
        <button type="button" className="nuth-button-secondary" onClick={cancel}>Cancelar</button>
      </div>
    </form>}
    {!weights.length && !entry && <p className="prenatal-muted">{disabled ? "Selecciona el embarazo para gestionar sus pesos." : "Aún no hay pesos registrados por semana."}</p>}
    {!!weights.length && <ul className="prenatal-weekly-list">
      {weights.map(point => {
        const week = gestationalWeekLabel(point.gestation_days, point.days_known);
        return <li key={point.gestation_days}>
          <span><strong>{week}</strong><span className="prenatal-muted">{point.weight.toLocaleString("es-MX", { maximumFractionDigits: 3 })} kg</span></span>
          {removal === point.gestation_days
            ? <div className="flex flex-wrap items-center gap-2"><span className="prenatal-muted">¿Quitar este peso?</span>
                <button type="button" className="nuth-button-secondary" disabled={disabled} onClick={() => {
                  onChange(weights.filter(row => row.gestation_days !== point.gestation_days));
                  setRemoval(null);
                }}>Sí, quitar</button>
                <button type="button" className="nuth-button-secondary" onClick={() => setRemoval(null)}>Cancelar</button>
              </div>
            : <div className="flex flex-wrap gap-2">
                <button type="button" className="nuth-button-secondary" disabled={disabled || !!entry} aria-label={`Editar peso de ${week}`} onClick={() => edit(point)}><Pencil size={15} /> Editar</button>
                <button type="button" className="nuth-button-secondary" disabled={disabled || !!entry} aria-label={`Quitar peso de ${week}`} onClick={() => setRemoval(point.gestation_days)}><Trash2 size={15} /> Quitar</button>
              </div>}
        </li>;
      })}
    </ul>}
    {pending && <div className="prenatal-weekly-pending">
      <p className="prenatal-muted" role="status">Guarda las mediciones para conservar tus cambios de peso.</p>
      <div className="flex flex-wrap gap-2">
        <button type="button" className="nuth-button" disabled={disabled || !!entry} onClick={onSave}>Guardar cambios de peso</button>
        <button type="button" className="nuth-button-secondary" disabled={disabled} onClick={() => {
          cancel(); setRemoval(null); onDiscard();
        }}>Descartar cambios de peso</button>
      </div>
    </div>}
  </section>;
}
