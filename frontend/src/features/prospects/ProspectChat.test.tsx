import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ProspectChat } from './ProspectChat';
import { ProspectFaqSettings } from './ProspectFaqSettings';
import type { ProspectDetail, ProspectFaq } from './api';

const api = vi.hoisted(() => ({ visitor: vi.fn(), admin: vi.fn() }));
vi.mock('./api', async original => ({
  ...await original<typeof import('./api')>(),
  prospectRequest: api.visitor,
  prospectAdminRequest: api.admin,
}));

const faq: ProspectFaq = {
  id: 'faq-one', question: '¿Cómo me registro?', answer: 'Selecciona un plan para comenzar.',
  revision: 1, active: true, position: 10,
};
const detail: ProspectDetail = {
  thread: { id: 'first', email: 'visitante@example.test', status: 'answered', updated_at: '2026-12-03T18:00:00Z' },
  messages: [
    { seq: 1, sender: 'visitor', body: 'Me detuve en el registro.', created_at: '2026-12-03T17:02:00Z' },
    { seq: 2, sender: 'team', body: 'Revisemos en qué paso te quedaste.', created_at: '2026-12-03T17:03:00Z' },
  ],
  hasMore: false,
};

beforeEach(() => {
  api.visitor.mockReset();
  api.admin.mockReset();
  localStorage.clear();
  api.visitor.mockImplementation(async action => action === 'faqs' ? [faq] : null);
  api.admin.mockImplementation(async action => action === 'faqs' ? [faq] : { ...faq, active: false, revision: 2 });
});

describe('prospect chat', () => {
  it('opens the floating launcher as a dialog and shows configured answers without creating a conversation', async () => {
    render(<ProspectChat />);
    expect(api.visitor).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: '¿Tienes dudas?' }));
    const chat = await screen.findByRole('dialog', { name: 'Ayuda con Nuthrick' });
    fireEvent.click(await within(chat).findByRole('button', { name: faq.question }));
    expect(within(chat).getByText(faq.answer)).toBeVisible();
    expect(api.visitor).not.toHaveBeenCalledWith('send', expect.anything());
    fireEvent.click(within(chat).getByRole('button', { name: 'Hablar con el equipo' }));
    expect(within(chat).getByRole('textbox', { name: 'Escribe al equipo' })).toHaveFocus();
    fireEvent.click(within(chat).getByRole('button', { name: 'Cerrar chat' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('reuses the same visitor session when reopening and shows replies sent by the team', async () => {
    let current: ProspectDetail | null = null;
    api.visitor.mockImplementation(async action => {
      if (action === 'faqs') return [faq];
      if (action === 'send') { current = detail; return { seq: 1 }; }
      return current;
    });
    render(<ProspectChat />);
    fireEvent.click(screen.getByRole('button', { name: '¿Tienes dudas?' }));
    const chat = await screen.findByRole('dialog', { name: 'Ayuda con Nuthrick' });
    fireEvent.click(within(chat).getByRole('button', { name: 'Agregar mi correo' }));
    fireEvent.change(within(chat).getByRole('textbox', { name: 'Correo para seguimiento (opcional)' }),
      { target: { value: 'visitante@example.test' } });
    fireEvent.change(within(chat).getByRole('textbox', { name: 'Escribe al equipo' }), { target: { value: 'Me detuve en el registro.' } });
    fireEvent.click(within(chat).getByRole('button', { name: 'Enviar' }));
    expect(await within(chat).findByText('Revisemos en qué paso te quedaste.')).toBeVisible();
    const sent = api.visitor.mock.calls.find(([action]) => action === 'send')?.[1];
    expect(sent).toMatchObject({ token: expect.stringMatching(/^[a-f0-9]{64}$/), body: 'Me detuve en el registro.', email: 'visitante@example.test' });
    fireEvent.click(within(chat).getByRole('button', { name: 'Cerrar chat' }));
    fireEvent.click(screen.getByRole('button', { name: '¿Tienes dudas?' }));
    await waitFor(() => expect(api.visitor).toHaveBeenLastCalledWith('detail', { token: sent.token }, expect.any(AbortSignal)));
  });

  it('lets administration hide a public response with the current revision', async () => {
    render(<ProspectFaqSettings />);
    expect(await screen.findByText(faq.question)).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: /^Editar$/ }));
    fireEvent.click(screen.getByRole('checkbox', { name: 'Mostrar en el chat público' }));
    fireEvent.click(screen.getByRole('button', { name: 'Guardar respuesta' }));
    expect(await screen.findByText(/Oculta · Orden/)).toBeVisible();
    expect(api.admin).toHaveBeenCalledWith('save_faq', expect.objectContaining({ id: faq.id, revision: 1, active: false }));
  });
});
