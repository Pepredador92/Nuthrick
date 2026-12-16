# Acceso gratuito permanente

## Modelo aprobado

No hay prueba de 30 días ni plan de pago para acceder a las funciones de consulta. Toda cuenta verificada puede usar permanentemente las entrevistas, mediciones, revisión clínica, planes, agenda, perfil, Super Link, evolución y exportaciones, con hasta 10 pacientes activos. Las consultas no tienen límite mensual. Los pacientes archivados permanecen guardados.

Las funciones de IA están disponibles si la cuenta tiene saldo; no se asignan créditos mensuales. Las altas nuevas reciben 5 créditos de bienvenida y otros 5 al guardar nombre, título y presentación en su perfil y registrar al primer paciente. Cada bono vence 90 días después de acreditarse. Las recargas de IA se cobran por separado. Expansión se compra al llegar a 10 pacientes activos y permite rebasar ese límite. El servidor comprueba el cupo al crear el pago y el webhook verificado es el único que puede habilitar capacidad adquirida o abonar créditos comprados.

## Alta y compatibilidad

La ruta actual de bienvenida conserva la RPC histórica `activate_registration_trial` para no romper el flujo ya publicado. La migración `20261215223456_free_access_expansion_only.sql` redefine esa RPC para que, tras confirmar correo/Google, registre una sola inscripción permanente en `private.free_enrollments`. Devuelve `access=free`, no crea suscripciones, pruebas, fechas de vencimiento ni cobros. El bono se registra por separado al crear la inscripción. El perfil permanece privado y la métrica de registro se confirma solo después de completar la inscripción.

Las inscripciones existentes se completan con una fila sin atribución publicitaria, así no se cuentan como nuevas conversiones. Las tablas `registration_trials`, su asignador histórico y sus informes se conservan para auditoría; la nueva ruta no genera filas en ellas. Las cuentas simuladas, administradores y pruebas internas no se cuentan como registros públicos. Una suspensión explícita de administración conserva su precedencia y no se reactiva por este cambio.

## Permisos y límite de pacientes

El plan interno `gratis` habilita las funciones de consulta sin incluir saldo de IA. El acceso se resuelve en el servidor; el frontend no es la autoridad para los permisos. El sistema cuenta pacientes activos con `status='active'`, `archived_at` y `deleted_at` nulos. La creación o restauración del número 11 se bloquea hasta archivar a otro paciente o activar Expansión. Los expedientes archivados se conservan y pueden consultarse/exportarse.

Las operaciones de pago siguen aisladas: una reserva o URL de Checkout no modifica permisos. Un webhook solo puede aplicarse tras verificar firma y modo, conciliar con el objeto canónico de Stripe y confirmar importe/propietario. La idempotencia impide duplicar la expansión o el saldo de créditos.

## Controles locales

En una base desechable con el esquema completo de Nuthrick:

- Aplicar la migración de acceso gratuito y la migración de cutover.
- Ejecutar `scripts/test-free-access.sql` y `scripts/test-phase3.sql` dentro de una transacción que termina en `ROLLBACK`.
- Confirmar alta verificada, reintento idempotente, cero contratos y cargos, bono de 5 + 5 sin duplicados, aislamiento entre propietarios, límite concurrente de 10, archivo y restauración, suspensión explícita y atribución de campaña anonimizada.
- Ejecutar los tests del frontend, TypeScript y build Vercel antes de desplegar.

La fila `free_access_release` controla nuevas altas solamente. Apagarla bloquea futuras inscripciones, pero no revoca las cuentas gratuitas existentes. No se deben borrar inscripciones, expedientes ni filas de Stripe como reversión.
