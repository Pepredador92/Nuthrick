import { createRoot } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import { RegistrationTrialWelcomeView } from '../../src/features/billing/RegistrationTrialWelcome';
import { ThemeSwitcher } from '../../src/features/theme/ThemeSwitcher';
import '../../app/globals.css';

createRoot(document.getElementById('root')!).render(
  <MemoryRouter>
    <div className="nuth-public-theme-control"><ThemeSwitcher compact /></div>
    <RegistrationTrialWelcomeView free={new URLSearchParams(location.search).has('free')} endsAt={new Date(Date.now() + 30 * 86400000).toISOString()} />
  </MemoryRouter>,
);
