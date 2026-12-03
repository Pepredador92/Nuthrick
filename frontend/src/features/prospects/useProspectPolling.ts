import { useEffect } from 'react';
import { prospectInboxChanged } from './api';

export function useProspectPolling(
  refresh: (signal: AbortSignal) => Promise<void>,
  { enabled = true, interval = 12000, watchInbox = false }: { enabled?: boolean; interval?: number; watchInbox?: boolean } = {},
) {
  useEffect(() => {
    if (!enabled) return;
    const controller = new AbortController();
    let pending = false;
    const update = async () => {
      if (pending || document.visibilityState === 'hidden') return;
      pending = true;
      try { await refresh(controller.signal); }
      finally { pending = false; }
    };
    const sync = () => void update();
    sync();
    const timer = interval ? window.setInterval(sync, interval) : undefined;
    window.addEventListener('focus', sync);
    document.addEventListener('visibilitychange', sync);
    if (watchInbox) window.addEventListener(prospectInboxChanged, sync);
    return () => {
      controller.abort();
      window.clearInterval(timer);
      window.removeEventListener('focus', sync);
      document.removeEventListener('visibilitychange', sync);
      if (watchInbox) window.removeEventListener(prospectInboxChanged, sync);
    };
  }, [enabled, interval, refresh, watchInbox]);
}
