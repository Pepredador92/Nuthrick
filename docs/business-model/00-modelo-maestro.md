# Nuthrick · Modelo comercial vigente

Versión 1.1 · 15 de diciembre de 2026 · Decisión aprobada por José Olmedo.

## Oferta

Nuthrick es de uso gratuito para los nutriólogos. Todas las funciones de consulta están disponibles de forma permanente, sin elegir un plan, registrar una tarjeta ni aceptar cobros automáticos.

| Componente | Regla |
|---|---|
| Acceso gratuito | Todas las funciones de consulta; hasta 10 pacientes activos; consultas sin límite mensual. Los expedientes archivados se conservan. |
| Expansión | Paquete mensual de capacidad para atender a más de 10 pacientes activos. Se habilita cuando la cuenta llega a 10 activos, antes de agregar al número 11. |
| Inteligencia artificial | Las funciones están disponibles, pero cada solicitud requiere saldo. El profesional compra recargas independientes según lo que necesita; no hay créditos mensuales incluidos ni membresía de IA. |

No existe una prueba gratis de 30 días. No existen planes Esencial, Profesional, AI Plus ni cobros de suscripción para acceder a funciones clínicas. Las compras de expansión y créditos son las únicas operaciones de pago del modelo actual.

## Reglas de acceso y pago

- Una cuenta verificada obtiene acceso gratuito permanente, con máximo de 10 pacientes activos.
- Llegar al límite permite contratar Expansión. El backend vuelve a comprobar el límite antes de crear el Checkout.
- Iniciar Checkout nunca otorga acceso ni créditos. La aplicación los aplica únicamente después de verificar la firma del webhook y confirmar el objeto de pago canónico en Stripe Live.
- La IA se paga por saldo de créditos, separado de la expansión. El registro otorga 5 créditos de bienvenida y otros 5 al completar el perfil y registrar al primer paciente. Los bonos y los pagos son operaciones independientes y se abonan una sola vez.
- Las suspensiones administrativas explícitas se respetan. Cambiar el modelo comercial no reactiva cuentas suspendidas.
- Los contratos y registros históricos se conservan para auditoría; no se ofrecen como productos nuevos.

## Implementación y verificación

La fase técnica convierte el alta histórica `activate_registration_trial` en una activación de acceso gratuito permanente para mantener compatibles los clientes ya desplegados. El nombre interno de la RPC no representa el modelo comercial. No crea filas de prueba ni suscripciones. Una inscripción nueva activa el bono de bienvenida. La atribución de campaña permanece ligada al alta para que las métricas del landing sigan funcionando.

La migración `20261215223456_free_access_expansion_only.sql` oculta las membresías antiguas del catálogo de Nuthrick, deja pública solo Expansión, adapta el panel administrativo y conserva métricas de pruebas únicamente como histórico. La publicación debe verificar el alta por Google y correo, la cuota de 10 pacientes, el desbloqueo de expansión con pago confirmado, la compra de créditos con pago confirmado y que los switches Live de Checkout, ventas públicas y recargas sigan habilitados.

Las fases anteriores de crecimiento, referidos y recompensas quedan como propuestas futuras. No modifican el acceso ni generan cobros hasta que se aprueben y se implementen explícitamente.
