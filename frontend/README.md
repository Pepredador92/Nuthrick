# Nuthrick frontend

Aplicación web de la primera versión de Nuthrick, construida con React, TypeScript, Tailwind y Vinext.

## Configuración

La aplicación usa el proyecto de Supabase `qlsqhvyrslclmlstlemn` mediante variables de entorno; las credenciales reales no se guardan en el repositorio.

```bash
cp .env.example .env.local
npm install
npm run dev
```

Variables requeridas:

- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_PUBLISHABLE_KEY`
- `NEXT_PUBLIC_SITE_URL`

Para medir registros de campañas de Meta, configura `NEXT_PUBLIC_META_PIXEL_ID` con el identificador del conjunto de datos. La medición es opcional y se activa en `nuthrick.com` cuando la persona acepta medir un clic de Meta. `CompleteRegistration` se envía una vez desde `/registro-confirmado` al activar una prueba nueva. Verifica el evento en **Probar eventos** antes de seleccionarlo como objetivo del conjunto de anuncios.

El sitio de producción es `https://nuthrick-susy-asistencia.pepeolmedo.chatgpt.site`.
