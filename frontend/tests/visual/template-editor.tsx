import { createRoot } from 'react-dom/client';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { ConsultationTemplateEditorPage } from '../../src/screens/ConsultationTemplateEditorPage';
import { ThemeSwitcher } from '../../src/features/theme/ThemeSwitcher';
import '../../app/globals.css';

createRoot(document.getElementById('root')!).render(
  <MemoryRouter initialEntries={['/app/consultation-templates/initial']}>
    <div className="nuth-public-theme-control"><ThemeSwitcher compact /></div>
    <main className="mx-auto max-w-7xl p-5">
      <Routes><Route path="/app/consultation-templates/:consultationType" element={<ConsultationTemplateEditorPage />} /></Routes>
    </main>
  </MemoryRouter>,
);
