import { useCallback, useState } from 'react';
import { prospectAdminRequest } from './api';
import { useProspectPolling } from './useProspectPolling';

export function ProspectUnread() {
  const [count, setCount] = useState(0);
  const reload = useCallback(async (signal: AbortSignal) => {
    try {
      const result = await prospectAdminRequest<{ unread: number }>('summary', {}, signal);
      if (!signal.aborted) setCount(result.unread);
    } catch { /* The inbox shows errors and can be refreshed on demand. */ }
  }, []);
  useProspectPolling(reload, { interval: 30000, watchInbox: true });
  return count > 0 ? <span className="ml-auto rounded-full bg-[#efbd6b] px-2 py-0.5 text-xs font-bold text-[#173d36]"
    aria-label={count === 1 ? '1 conversación de prospecto sin leer' : `${count} conversaciones de prospectos sin leer`}>{count > 99 ? '99+' : count}</span> : null;
}
