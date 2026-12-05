import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import base from './vite.config';

export default defineConfig({
  ...base,
  resolve: { alias: [
    { find: /^@\/src\/services\/consultations$/, replacement: fileURLToPath(new URL('./template-editor-fixtures.ts', import.meta.url)) },
    { find: '@', replacement: fileURLToPath(new URL('../../', import.meta.url)) },
  ] },
});
