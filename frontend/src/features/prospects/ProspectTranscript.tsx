import { useEffect, useRef, useState } from 'react';
import { supportDate } from '@/src/features/support/api';
import type { ProspectDetail, ProspectMessage } from './api';

export function ProspectTranscript({ detail, own, onOlder }: {
  detail: ProspectDetail;
  own: ProspectMessage['sender'];
  onOlder: (before: number) => Promise<ProspectDetail | null>;
}) {
  const [older, setOlder] = useState<ProspectDetail | null>(null);
  const [paging, setPaging] = useState(false);
  const [error, setError] = useState('');
  const log = useRef<HTMLDivElement>(null);
  const follow = useRef(true);
  const messages = older
    ? [...older.messages.filter(message => message.seq < (detail.messages[0]?.seq ?? Infinity)), ...detail.messages]
    : detail.messages;
  const latest = detail.messages.at(-1)?.seq;
  const hasMore = older?.hasMore ?? detail.hasMore;

  useEffect(() => {
    if (log.current && follow.current) log.current.scrollTop = log.current.scrollHeight;
  }, [latest]);

  async function loadOlder() {
    const before = messages[0]?.seq;
    if (!before || paging) return;
    setPaging(true);
    setError('');
    try {
      const next = await onOlder(before);
      if (next) {
        follow.current = false;
        setOlder({ ...next, messages: [...next.messages, ...messages] });
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'No pudimos cargar los mensajes anteriores.');
    } finally {
      setPaging(false);
    }
  }

  return <div className="support-messages prospect-messages" ref={log} onScroll={() => {
    if (log.current) follow.current = log.current.scrollHeight - log.current.scrollTop - log.current.clientHeight < 60;
  }}>
    {hasMore && <button type="button" onClick={() => void loadOlder()} disabled={paging}
      className="self-center text-xs font-semibold underline underline-offset-2">{paging ? 'Cargando…' : 'Cargar mensajes anteriores'}</button>}
    {error && <p role="alert" className="text-xs text-red-700">{error}</p>}
    <div className="contents" role="log" aria-label="Mensajes de la conversación">
      {messages.map(message => <article key={message.seq} className={`support-message ${message.sender === own ? 'support-message-own' : ''}`}>
        <header className="flex flex-wrap items-baseline gap-x-2 gap-y-1 text-xs">
          <strong>{message.sender === own ? 'Tú' : {
            team: 'Equipo de Nuthrick', visitor: 'Visitante', assistant: 'Asistente de Nuthrick',
          }[message.sender]}</strong>
          <time dateTime={message.created_at} className="prospect-muted">{supportDate(message.created_at)}</time>
        </header>
        <p className="mt-1 whitespace-pre-wrap text-sm leading-relaxed">{message.body}</p>
      </article>)}
    </div>
  </div>;
}
