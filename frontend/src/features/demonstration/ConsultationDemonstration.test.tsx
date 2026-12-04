import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, expect, it, vi } from 'vitest';
import { trackRegistration } from '@/src/services/siteAnalytics';
import { ConsultationDemonstration } from './ConsultationDemonstration';
import { consultationStages } from './cases';

vi.mock('@/src/services/siteAnalytics', () => ({ trackRegistration: vi.fn() }));

beforeEach(() => vi.clearAllMocks());

it.each([
  ['Control de peso', 'Ana', 'M.'],
  ['Nutrición deportiva', 'Diego', 'R.'],
  ['Prenatal', 'Lucía', 'T.'],
  ['Enfermedad crónica', 'Rafael', 'C.'],
])('opens signup after all six read-only stages of the %s case', (label, firstName, initial) => {
  render(<ConsultationDemonstration />);

  expect(screen.getByRole('heading', { name: 'Así es como funciona' })).toBeVisible();
  expect(screen.getByText('Esta es una muestra de cómo llevar el flujo de tu consulta en Nuthrick.')).toBeVisible();
  expect(screen.getByRole('heading', { name: 'Elige un caso ficticio' })).toBeVisible();
  expect(screen.queryByRole('link', { name: /Crear mi cuenta|Iniciar sesión/ })).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: new RegExp(label) }));
  expect(screen.getByRole('heading', { name: '¿Qué encontramos?' })).toBeVisible();
  expect(screen.queryByRole('navigation', { name: 'Etapas de la consulta' })).not.toBeInTheDocument();
  expect(screen.queryByText(/Paso \d de \d/)).not.toBeInTheDocument();
  for (const stage of consultationStages) {
    const title = stage === 'Indicaciones' ? `Indicaciones para ${firstName}` : stage;
    expect(screen.getByRole('heading', { name: title, level: 1 })).toHaveFocus();
    if (stage === 'Indicaciones' || stage === 'Seguimiento') {
      expect(screen.queryByRole('heading', { level: 2 })).not.toBeInTheDocument();
    }
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Editar|Eliminar|Regenerar/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Crear mi cuenta gratis' })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', {
      name: stage === 'Seguimiento' ? 'Terminar demostración' : 'Siguiente',
    }));
  }

  expect(screen.getByRole('heading', { name: 'Ahora te toca ponerlo en práctica' })).toBeVisible();
  expect(screen.getByText(`Ya recorriste la demostración con el caso de ${firstName} ${initial}`)).toBeVisible();
  const registration = screen.getByRole('link', { name: 'Crear mi cuenta gratis' });
  expect(registration).toHaveAttribute('href', '/register');
  registration.addEventListener('click', event => event.preventDefault(), { once: true });
  fireEvent.click(registration);
  expect(vi.mocked(trackRegistration).mock.calls.map(([event]) => event.kind))
    .toEqual(['preview_started', 'preview_completed', 'register_link']);
  expect(vi.mocked(trackRegistration).mock.calls.every(([event]) => event.surface === 'demo')).toBe(true);
});

it('can revisit a stage or change cases without carrying progress across cases', () => {
  render(<ConsultationDemonstration />);
  fireEvent.click(screen.getByRole('button', { name: /Prenatal/ }));
  expect(screen.getByText(/Lucía está en la semana 14 de embarazo/)).toBeVisible();
  fireEvent.click(screen.getByRole('button', { name: 'Siguiente' }));
  fireEvent.click(screen.getByRole('button', { name: 'Anterior' }));
  expect(screen.getByRole('heading', { name: 'Evaluación' })).toHaveFocus();
  fireEvent.click(screen.getByRole('button', { name: 'Siguiente' }));
  fireEvent.click(screen.getByRole('button', { name: 'Cambiar de caso' }));
  fireEvent.click(screen.getByRole('button', { name: /Control de peso/ }));
  expect(screen.getByRole('heading', { name: 'Evaluación' })).toHaveFocus();
  expect(screen.getByText(/Ana ha subido de peso/)).toBeVisible();
  expect(screen.queryByRole('button', { name: 'Anterior' })).not.toBeInTheDocument();
});
