'use client';

import { useEffect, useState } from 'react';
import { metaClickId, metaMeasurementPreference, metaPixelId, rememberMetaMeasurement } from './metaRegistration';

export function MetaMeasurementPreference() {
  const [clickId, setClickId] = useState<string | null>(null);
  const [choice, setChoice] = useState<boolean | null>(null);

  useEffect(() => {
    if (!metaPixelId || window.location.hostname !== 'nuthrick.com') return;
    const readPreference = window.requestAnimationFrame(() => {
      const preference = metaMeasurementPreference();
      const currentClick = metaClickId(window.location.search);
      const relevantClick = currentClick ?? (preference?.allowed ? preference.clickId : null);
      if (!relevantClick) return;
      if (currentClick && preference?.allowed && preference.clickId !== currentClick) {
        rememberMetaMeasurement(currentClick, true);
      }
      setClickId(relevantClick);
      setChoice(preference?.allowed ?? null);
    });
    return () => window.cancelAnimationFrame(readPreference);
  }, []);

  if (!clickId || choice === false) return null;

  function choose(allowed: boolean) {
    if (!clickId) return;
    rememberMetaMeasurement(clickId, allowed);
    setChoice(allowed);
  }

  return (
    <aside aria-label="Medición de publicidad" className="fixed bottom-20 left-4 z-40 max-w-[min(24rem,calc(100%-2rem))] rounded-2xl border border-[#dce5df] bg-white p-4 text-sm text-[#17312c] shadow-lg">
      {choice === true ? (
        <button type="button" className="underline" onClick={() => choose(false)}>Desactivar medición de Meta</button>
      ) : (
        <>
          <p>Si lo autorizas, compartiremos con Meta el identificador del clic y la activación de tu acceso gratuito para medir este anuncio.</p>
          <div className="mt-3 flex flex-wrap gap-x-4 gap-y-2">
            <button type="button" className="font-semibold underline" onClick={() => choose(true)}>Permitir medición</button>
            <button type="button" className="underline" onClick={() => choose(false)}>Continuar sin medición</button>
          </div>
        </>
      )}
    </aside>
  );
}
