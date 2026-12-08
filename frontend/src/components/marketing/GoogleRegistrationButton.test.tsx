import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { GoogleRegistrationButton } from './GoogleRegistrationButton';

const mocks = vi.hoisted(() => ({
  signInWithOAuth: vi.fn(),
  trackRegistration: vi.fn(),
}));
vi.mock('@/src/lib/supabase', () => ({
  hasSupabaseConfig: true,
  supabase: { auth: { signInWithOAuth: mocks.signInWithOAuth } },
}));
vi.mock('@/src/features/simulator/state', () => ({ isSimulation: () => false }));
vi.mock('@/src/services/siteAnalytics', () => ({ trackRegistration: mocks.trackRegistration }));

describe('Google landing registration', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    sessionStorage.clear();
  });

  it('opens OAuth directly and keeps the standard trial callback, attribution and email route', () => {
    mocks.signInWithOAuth.mockResolvedValue({ error: null });
    render(<GoogleRegistrationButton event={{ kind: 'start_free', surface: 'landing' }} />);
    const button = screen.getByRole('button', { name: 'Continuar con Google' });
    fireEvent.click(button);
    expect(mocks.signInWithOAuth).toHaveBeenCalledWith({
      provider: 'google',
      options: { redirectTo: expect.stringMatching(/\/auth\/callback$/) },
    });
    expect(sessionStorage.getItem('nuthrick:private-login-return')).toBe('/app/bienvenida');
    expect(mocks.trackRegistration.mock.calls.map(([event]) => event.kind)).toEqual(['start_free', 'registration_open', 'account_google']);
    expect(screen.getByRole('link', { name: 'Registrarte con correo' })).toHaveAttribute('href', '/register');
    expect(button).toBeDisabled();
  });

  it('shows a failure and allows retry without losing the email route', async () => {
    mocks.signInWithOAuth.mockResolvedValue({ error: new Error('No se pudo conectar con Google.') });
    render(<GoogleRegistrationButton event={{ kind: 'start_free', surface: 'landing' }} />);
    const button = screen.getByRole('button', { name: 'Continuar con Google' });
    fireEvent.click(button);
    expect(await screen.findByRole('alert')).toHaveTextContent('No se pudo conectar con Google.');
    expect(button).toBeEnabled();
    const email = screen.getByRole('link', { name: 'Registrarte con correo' });
    expect(email).toBeVisible();
    email.addEventListener('click', event => event.preventDefault());
    fireEvent.click(email);
    expect(mocks.trackRegistration).toHaveBeenLastCalledWith({ kind: 'start_free', surface: 'landing' });
  });
});
