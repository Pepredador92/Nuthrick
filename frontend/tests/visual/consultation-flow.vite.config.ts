import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwind from '@tailwindcss/vite';
import { fileURLToPath } from 'node:url';
const measurements = fileURLToPath(new URL('./measurement-profile-fixtures.ts', import.meta.url));
const fixture = fileURLToPath(new URL('./consultation-flow-fixtures.ts', import.meta.url));
export default defineConfig({ root: fileURLToPath(new URL('../../', import.meta.url)), plugins: [react(), tailwind()], resolve: { alias: [
  ...['services/consultations', 'services/patients', 'services/ai', 'services/clinicalCopilot', 'services/clinicalInterventions', 'lib/supabase', 'features/admin/AccessProvider'].map(name => ({ find: `@/src/${name}`, replacement: fixture })),
  ...['consultationMeasurements', 'consultationCalculations', 'interpretations', 'bioimpedance', 'prenatalMeasurements', 'longitudinalHistory'].map(name => ({ find: `@/src/services/${name}`, replacement: measurements })),
  { find: '@', replacement: fileURLToPath(new URL('../../', import.meta.url)) },
] }, server: { host: '127.0.0.1', port: 4195, strictPort: true } });
