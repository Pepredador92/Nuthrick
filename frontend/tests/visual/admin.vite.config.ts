import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwind from "@tailwindcss/vite";
import { fileURLToPath } from "node:url";
const fixture = fileURLToPath(new URL("./admin-fixtures.ts", import.meta.url));
export default defineConfig({
  root: fileURLToPath(new URL("../../", import.meta.url)),
  plugins: [react(), tailwind()],
  define: { "process.env.NEXT_PUBLIC_SITE_URL": JSON.stringify("http://127.0.0.1:4189") },
  resolve: {
    alias: [
      { find: "@/src/lib/supabase", replacement: fixture },
      { find: "@/src/features/auth/AuthProvider", replacement: fixture },
      {
        find: "@",
        replacement: fileURLToPath(new URL("../../", import.meta.url)),
      },
    ],
  },
  server: { host: "127.0.0.1", port: 4189, strictPort: true },
});
