'use client';

import { useEffect, useRef } from 'react';
import { metaPixelId, takeMetaRegistration } from './metaRegistration';

type PixelFunction = (...args: unknown[]) => void;
type PixelQueue = PixelFunction & {
  callMethod?: PixelFunction;
  queue: unknown[][];
  push: PixelFunction;
  loaded: boolean;
  version: string;
};

export function MetaRegistrationConfirmation({ destination }: { destination: string }) {
  const started = useRef(false);
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    const returnToWelcome = () => window.location.replace(destination);
    const event = takeMetaRegistration();
    if (!event || !metaPixelId || window.location.hostname !== 'nuthrick.com') {
      returnToWelcome();
      return;
    }
    // A blocked or slow pixel must not keep the new professional out of the app.
    window.setTimeout(returnToWelcome, 1800);

    // Only this separate document loads Meta's SDK. The authenticated
    // application never mounts it or carries it into clinical routes.
    const source = new URL(window.location.pathname, window.location.origin);
    source.searchParams.set('fbclid', event.clickId);
    window.history.replaceState(null, '', source);
    const meta = window as Window & { fbq?: PixelQueue; _fbq?: PixelQueue };
    const queue = (...args: unknown[]) => {
      if (pixel.callMethod) pixel.callMethod(...args);
      else pixel.queue.push(args);
    };
    const pixel = Object.assign(queue, { queue: [] as unknown[][], push: queue, loaded: true, version: '2.0' }) as PixelQueue;
    meta.fbq = pixel;
    meta._fbq = pixel;
    pixel('set', 'autoConfig', false, metaPixelId);
    pixel('init', metaPixelId);
    pixel('trackSingle', metaPixelId, 'CompleteRegistration', {}, { eventID: event.eventId });

    const script = document.createElement('script');
    script.async = true;
    script.referrerPolicy = 'no-referrer';
    script.src = 'https://connect.facebook.net/en_US/fbevents.js';
    script.onerror = returnToWelcome;
    document.head.appendChild(script);
  }, [destination]);

  return <main className="grid min-h-screen place-content-center gap-4 px-6 text-center">
    <h1 className="text-2xl font-semibold">Registro completado</h1>
    <a className="underline" href={destination}>Entrar a Nuthrick</a>
  </main>;
}
