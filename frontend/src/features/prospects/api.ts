import { supabase } from '@/src/lib/supabase';

export const prospectStatuses = { new: 'Pendiente', answered: 'Respondida', resolved: 'Resuelta' };
export type ProspectStatus = keyof typeof prospectStatuses;
export type PublicFaq = { id: string; question: string; answer: string };
export type ProspectFaq = PublicFaq & { active: boolean; position: number; revision: number };
export type ProspectConversation = { id: string; email: string | null; status: ProspectStatus; updated_at: string };
export type ProspectThread = ProspectConversation & { preview: string; unread: boolean; revision: number };
export type ProspectMessage = { seq: number; body: string; sender: 'visitor' | 'team'; created_at: string };
export type ProspectDetail<Thread = ProspectConversation> = { thread: Thread; messages: ProspectMessage[]; hasMore: boolean };

export const prospectMessageLimit = 2400;
export const prospectInboxSize = 30;
export const prospectInboxChanged = 'nuthrick:prospect-inbox-changed';

const errors: Record<string, string> = {
  invalid_email: 'Revisa el correo e inténtalo de nuevo.',
  invalid_message: 'Escribe un mensaje de hasta 2,400 caracteres.',
  rate_limited: 'Espera un momento antes de enviar otro mensaje.',
  stale_thread: 'La conversación cambió. Revísala antes de continuar.',
  stale_content: 'Esta respuesta cambió. Actualiza la lista antes de guardar.',
  message_changed: 'El mensaje cambió. Revísalo antes de volver a enviarlo.',
  invalid_answer: 'Revisa la pregunta, la respuesta y el orden.',
  answer_limit: 'Llegaste al límite de 40 respuestas. Puedes editar o quitar una existente.',
  admin_required: 'Solo administración puede acceder a la bandeja de prospectos.',
  not_found: 'Este registro ya no está disponible.',
};

async function request<T>(endpoint: string, action: string, data: Record<string, unknown>, signal?: AbortSignal): Promise<T> {
  const query = supabase.rpc(endpoint, { p_action: action, p_data: data });
  const { data: response, error } = await (signal ? query.abortSignal(signal) : query);
  if (error) throw new Error(errors[error.message] ?? 'No pudimos conectar con el chat. Intenta de nuevo.');
  return response as T;
}

export const prospectRequest = <T>(action: string, data: Record<string, unknown> = {}, signal?: AbortSignal) =>
  request<T>('prospect_chat', action, data, signal);

export const prospectAdminRequest = <T>(action: string, data: Record<string, unknown> = {}, signal?: AbortSignal) =>
  request<T>('admin_prospect_chat', action, data, signal);

const storageKey = 'nuthrick.prospect-chat.v1';

export function prospectSession() {
  let existing: string | null = null;
  try { existing = localStorage.getItem(storageKey); } catch { /* The open tab can still retain the session. */ }
  if (existing && /^[a-f0-9]{64}$/.test(existing)) return existing;
  const token = Array.from(crypto.getRandomValues(new Uint8Array(32)), byte => byte.toString(16).padStart(2, '0')).join('');
  try { localStorage.setItem(storageKey, token); } catch { /* Storage can be unavailable in private browsing. */ }
  return token;
}
