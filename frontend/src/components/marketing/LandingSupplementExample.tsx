'use client';

import { useState } from 'react';
import { Phone } from './LandingPhone';

const options = [
  { name: 'Producto A', form: 'Cápsulas', instruction: 'Tomar una cápsula diaria por la mañana durante 30 días.' },
  { name: 'Producto B', form: 'Sobres', instruction: 'Revisa con tu nutriólogo cómo preparar el producto y cuándo tomarlo.' },
];

export function LandingSupplementExample() {
  const [selected, setSelected] = useState(0);
  const option = options[selected];

  return <div className="landing-supplement-example">
    <div>
      <span className="landing-eyebrow">Ejemplo con productos ficticios</span>
      <p><strong className="landing-example-chip">Gastritis</strong></p>
      <h3>Suplementos disponibles</h3>
      <div className="landing-supplement-options">
        {options.map((item, index) => <button key={item.name} type="button" aria-pressed={index === selected} onClick={() => setSelected(index)}>
          <strong>{item.name}</strong><span>{item.form}</span>
        </button>)}
      </div>
    </div>
    <Phone title="Mis suplementos" tone="supplement">
      <div aria-live="polite">
        <p className="landing-screen-label">Indicaciones de ejemplo</p>
        <h4>{option.name} · {option.form}</h4>
        <ul className="landing-supplement-instruction"><li>{option.instruction}</li></ul>
      </div>
    </Phone>
  </div>;
}
