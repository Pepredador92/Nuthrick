import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ProspectChat } from './ProspectChat';
import { ProspectGuideSettings } from './ProspectGuideSettings';
import type { ProspectDetail, ProspectGuideCopy } from './api';

const api = vi.hoisted(() => ({ visitor: vi.fn(), admin: vi.fn() }));
vi.mock('./api', async original => ({
  ...await original<typeof import('./api')>(),
  prospectRequest: api.visitor,
  prospectAdminRequest: api.admin,
}));

const copy: ProspectGuideCopy = { step: 'welcome', label: 'Bienvenida', body: '¿En qué te podemos ayudar?', revision: 1 };
const date = '2026-12-03T18:00:00Z';
const detail: ProspectDetail = {
  thread: { id: 'first', email: null, contact_name: null, phone: null, status: 'new', updated_at: date },
  messages: [
    { seq: 1, sender: 'visitor', body: 'Hola', created_at: date },
    { seq: 2, sender: 'assistant', body: '¡Hola! ¿En qué te podemos ayudar?', created_at: date },
  ],
  hasMore: false,
  guide: { step: 'welcome', options: [{ id: 'plans', label: 'Ver costos' }, { id: 'handoff', label: 'Hablar con el equipo' }] },
};
const plans = [{ id: 'expansion', code: 'v2_expansion', name: 'Paquete de expansión', monthly_price: 39, annual_price: null,
  currency: 'MXN', values: {} }];

beforeEach(() => {
  api.visitor.mockReset();
  api.admin.mockReset();
  localStorage.clear();
  api.visitor.mockResolvedValue(null);
  api.admin.mockImplementation(async (action, data) => action === 'guide_copy' ? [copy] : { ...copy, body: data.body, revision: 2 });
});

async function openChat() {
  fireEvent.click(screen.getByRole('button', { name: 'Atención' }));
  return within(await screen.findByRole('dialog', { name: 'Ayuda con Nuthrick' }));
}

describe('guided prospect chat', () => {
  it('lets the visitor start by writing, then shows costs and links to registration', async () => {
    let current: ProspectDetail | null = null;
    api.visitor.mockImplementation(async (action, { choice }) => {
      if (action === 'guided_detail') return current;
      if (action === 'guided_send') current = detail;
      if (action === 'guide_choice') current = { ...detail, guide: choice === 'plans'
        ? { step: 'plans', options: [{ id: 'register', label: 'Empezar registro' }] }
        : { step: 'register', options: [{ id: 'welcome', label: 'Volver al inicio' }] } };
      return { saved: true };
    });
    render(<ProspectChat plans={plans} />);
    expect(api.visitor).not.toHaveBeenCalled();
    const chat = await openChat();
    expect(chat.queryByText('Respuestas rápidas')).not.toBeInTheDocument();
    expect(chat.queryByRole('button', { name: 'Ver costos' })).not.toBeInTheDocument();
    fireEvent.change(chat.getByRole('textbox', { name: 'Escribe al equipo' }), { target: { value: 'Hola' } });
    fireEvent.click(chat.getByRole('button', { name: 'Enviar' }));
    expect(await chat.findByText('Asistente de Nuthrick')).toBeVisible();
    fireEvent.click(chat.getByRole('button', { name: 'Ver costos' }));
    expect(await chat.findByText('Nuthrick es de uso gratuito')).toBeVisible();
    expect(chat.getByText('$39 MXN/mes, al necesitar más de 10 pacientes activos.')).toBeVisible();
    fireEvent.click(chat.getByRole('button', { name: 'Empezar registro' }));
    expect(await chat.findByRole('button', { name: 'Continuar con Google' })).toBeInTheDocument();
  });

  it('lets a prospect leave contact details without completing the guide', async () => {
    let current: ProspectDetail | null = null;
    api.visitor.mockImplementation(async action => {
      if (action === 'guide_contact') {
        current = { ...detail, guide: { step: 'handoff', options: [] },
          thread: { ...detail.thread, contact_name: 'Ana', phone: '+525512345678' } };
        return { saved: true };
      }
      return current;
    });
    render(<ProspectChat />);
    const chat = await openChat();
    fireEvent.click(chat.getByRole('button', { name: 'Dejar mis datos' }));
    fireEvent.change(chat.getByRole('textbox', { name: 'Nombre' }), { target: { value: 'Ana' } });
    expect(chat.getByRole('button', { name: 'Guardar mis datos' })).toBeDisabled();
    fireEvent.change(chat.getByRole('textbox', { name: 'Número de WhatsApp' }), { target: { value: '5512345678' } });
    fireEvent.click(chat.getByRole('button', { name: 'Guardar mis datos' }));
    expect(await chat.findByText('Guardamos tus datos. El equipo podrá ponerse en contacto contigo.')).toBeVisible();
    const sent = api.visitor.mock.calls.find(([action]) => action === 'guide_contact')?.[1];
    expect(sent).toMatchObject({ token: expect.stringMatching(/^[a-f0-9]{64}$/), name: 'Ana', phone: '5512345678', email: '' });
    fireEvent.click(chat.getByRole('button', { name: 'Cerrar chat' }));
    await openChat();
    await waitFor(() => expect(api.visitor).toHaveBeenLastCalledWith('guided_detail', { token: sent.token }, expect.any(AbortSignal)));
  });

  it('lets administration edit the messages used by the guide', async () => {
    render(<ProspectGuideSettings />);
    fireEvent.click(await screen.findByRole('button', { name: 'Editar Bienvenida' }));
    fireEvent.change(screen.getByRole('textbox', { name: 'Mensaje automático' }), { target: { value: '¡Bienvenido a Nuthrick!' } });
    fireEvent.click(screen.getByRole('button', { name: 'Guardar mensaje' }));
    expect(await screen.findByText('Mensaje guardado.')).toBeVisible();
    expect(api.admin).toHaveBeenCalledWith('save_guide_copy', { step: 'welcome', body: '¡Bienvenido a Nuthrick!', revision: 1 });
  });
});
