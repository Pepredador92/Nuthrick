# Nuthrick Gratis · Operación de la fase 1

La migración 20261214181248_permanent_free_access.sql crea un plan interno fuera de venta y dos tablas privadas con RLS. El interruptor free_access_release.enabled comienza apagado. Las altas concedidas quedan en free_enrollments, con una fila por profesional. No se crean suscripciones, cuotas mensuales ni fechas de vencimiento.

## Registro y permisos

La RPC activate_registration_trial mantiene su nombre por compatibilidad. Con el interruptor encendido y una identidad verificada elegible devuelve access=free y state=activated. Al repetir devuelve existing. El servidor conserva los controles de cuenta verificada, simulación, administración, contratos, canjes y operaciones pendientes. Una prueba anterior sigue su ciclo original. Una suspensión explícita mantiene su precedencia. El perfil nuevo queda privado.

resolve_effective_entitlements aplica el plan gratuito cuando hay inscripción y no existe otro acceso o concesión vigente. Conserva las excepciones administrativas. Incluye entrevista, mediciones, laboratorios, recordatorio, diagnóstico, estrategias, indicaciones, dietas, biblioteca, agenda, perfil, portal, evolución y exportaciones mediante los permisos existentes. La IA conserva la validación de saldo. La cuota de consultas es ilimitada.

El servidor cuenta pacientes con status active, archived_at y deleted_at nulos. Serializa altas y restauraciones por propietario. Archivar libera una plaza. Conserva la lectura y exportación histórica. Los disparadores impiden crear consultas, planes, citas vinculadas y generaciones de IA para pacientes archivados del acceso gratuito. No cambian las citas ya existentes.

## Verificación local y reversión

- Usar una base desechable con esquema de Nuthrick y catálogo. Aplicar la migración y ejecutar scripts/test-registration-trial.sql y scripts/test-free-access.sql con ON_ERROR_STOP. Ambos revierten sus datos. La prueba de acceso activa el interruptor dentro de su transacción.
- Comprobar con dos conexiones que, con nueve pacientes, solo una inserción ocupa el último cupo. La otra debe devolver patients_limit_reached.
- En frontend ejecutar npm run typecheck, npm test y NITRO_PRESET=vercel npm run build. Para revisar las vistas usar Vite con tests/visual/billing.vite.config.ts, rutas /tests/visual/trial-welcome.html?free y /tests/visual/billing.html?view=/app/my-plan&state=free. Son ejemplos visuales sin sesión de producción.
- Para la publicación futura, desplegar primero clientes compatibles con ambas respuestas, mantener el interruptor apagado y validar Google y correo en un entorno integrado. Revisar las rutas comerciales alternativas, comunicaciones y métricas de la fase 5 antes de abrir altas al público.
- Para detener altas gratuitas, apagar el interruptor. Continúa el flujo anterior para nuevas altas. No borrar inscripciones ni revertir a un cliente que requiera fecha de fin. Conservar la migración, los expedientes y los permisos ya concedidos.

## Evidencia del 14 de diciembre

Se probó en una copia desechable del entorno local NuthrickProgressQA, con las migraciones posteriores de noviembre y diciembre pertinentes. Pasaron las pruebas SQL del acceso anterior y del gratuito, incluidas suspensión, privacidad entre profesionales, cuota y bloqueo de actividad nueva en expedientes archivados. Una prueba adicional en dos conexiones simultáneas dejó diez activos y una respuesta patients_limit_reached. Pasaron 1,579 pruebas de frontend en 195 archivos, el control de tipos y la compilación con verificación aislada de Vercel. Las vistas de ejemplo se comprobaron en Chrome a 375 y 1366 px, día y noche. No se ejecutó un registro real con proveedores externos ni un cobro.
