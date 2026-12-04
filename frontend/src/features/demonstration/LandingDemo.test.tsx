import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { trackRegistration } from '@/src/services/siteAnalytics';
import { LandingDemo } from './LandingDemo';
import { consultationExamples } from './cases';

vi.mock('@/src/services/siteAnalytics', () => ({ trackRegistration: vi.fn() }));

afterEach(() => { vi.useRealTimers(); vi.clearAllMocks(); });

function startCase(name = 'Ana') {
  fireEvent.click(screen.getByRole('button', { name: 'Ver ejemplo' }));
  fireEvent.click(screen.getByRole('button', { name: new RegExp(name) }));
}

function completeCase() {
  for (let index = 0; index < 3; index++) fireEvent.click(screen.getByRole('button', { name: 'Siguiente' }));
}

describe('LandingDemo', () => {
  it('starts with one action, reveals the patients and keeps only the selected case', () => {
    render(<LandingDemo />);
    expect(screen.getAllByRole('button')).toHaveLength(1);
    expect(screen.queryByRole('group', { name: 'Pacientes ficticios' })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Ver ejemplo' }));
    expect(screen.getByRole('heading', { name: 'Selecciona uno' })).toHaveFocus();
    expect(within(screen.getByRole('group', { name: 'Pacientes ficticios' })).getAllByRole('button')).toHaveLength(4);
    for (const example of consultationExamples) {
      fireEvent.click(screen.getByRole('button', { name: new RegExp(example.firstName) }));
      expect(screen.queryByRole('group', { name: 'Pacientes ficticios' })).not.toBeInTheDocument();
      expect(screen.getByText(`${example.firstName} · Etapa 1 de 4`)).toBeInTheDocument();
      expect(screen.getByText(example.stages[0].text)).toBeInTheDocument();
      expect(screen.getByRole('heading', { name: '¿Qué está pasando?' })).toHaveFocus();
      expect(screen.getByRole('button', { name: 'Anterior' })).toBeDisabled();
      fireEvent.click(screen.getByRole('button', { name: 'Cambiar paciente' }));
    }
  });

  it('replaces stage four after three seconds, preserves attribution and can restart', () => {
    vi.useFakeTimers();
    render(<LandingDemo />);
    startCase();
    completeCase();
    act(() => vi.advanceTimersByTime(2999));
    expect(screen.getByRole('heading', { name: '¿Qué vamos a revisar?' })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Comenzar gratis' })).not.toBeInTheDocument();
    act(() => vi.advanceTimersByTime(1));
    expect(screen.queryByRole('article')).not.toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Ahora te toca ponerlo en práctica.' })).toHaveFocus();
    const register = screen.getByRole('link', { name: 'Comenzar gratis' });
    expect(register).toHaveAttribute('href', '/register');
    register.addEventListener('click', event => event.preventDefault());
    fireEvent.click(register);
    expect(trackRegistration).toHaveBeenLastCalledWith({ kind: 'register_link', surface: 'demo', demoCase: 'control-de-peso', demoStep: 4 });
    expect(trackRegistration).toHaveBeenCalledWith({ kind: 'preview_completed', surface: 'demo', demoCase: 'control-de-peso', demoStep: 4 });
    fireEvent.click(screen.getByRole('button', { name: 'Volver a ver la demostración' }));
    fireEvent.click(screen.getByRole('button', { name: /Diego/ }));
    act(() => vi.advanceTimersByTime(4000));
    expect(screen.getByText('Diego · Etapa 1 de 4')).toBeInTheDocument();
  });

  it('cancels the automatic close when going back or changing patient', () => {
    vi.useFakeTimers();
    render(<LandingDemo />);
    startCase();
    completeCase();
    act(() => vi.advanceTimersByTime(2000));
    fireEvent.click(screen.getByRole('button', { name: 'Anterior' }));
    act(() => vi.advanceTimersByTime(4000));
    expect(screen.getByText('Ana · Etapa 3 de 4')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Siguiente' }));
    fireEvent.click(screen.getByRole('button', { name: 'Cambiar paciente' }));
    act(() => vi.advanceTimersByTime(4000));
    expect(screen.getByRole('heading', { name: 'Selecciona uno' })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Comenzar gratis' })).not.toBeInTheDocument();
  });

  it('does not steal focus when the visitor leaves the demonstration', () => {
    vi.useFakeTimers();
    render(<><LandingDemo /><button>Otra sección</button></>);
    startCase();
    completeCase();
    screen.getByRole('button', { name: 'Otra sección' }).focus();
    act(() => vi.advanceTimersByTime(3000));
    expect(screen.getByRole('link', { name: 'Comenzar gratis' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Otra sección' })).toHaveFocus();
  });
});
