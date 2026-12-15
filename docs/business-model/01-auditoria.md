# Auditoría comercial · 14 de diciembre de 2026

Consultas agregadas de solo lectura a Supabase y revisión de main fb6330a. Ningún dato personal, clínico ni secreto forma parte de este inventario.

| Área | Evidencia y tratamiento |
|---|---|
| Accesos | professional_access contiene 4 activos, 10 suspendidos y 1 cancelado. Son estados administrativos. No convertir en bloque ni interpretar como clientes de pago. |
| Contratos | billing_subscriptions registra 1 LIVE cancelado y 1 TEST activo. Sin LIVE activo registrado. ai_credit_purchases registra 1 TEST reembolsada y ninguna LIVE. |
| Catálogo | Esencial $349 mensual o $3,490 anual. Profesional $449 mensual o $4,990 anual. Recargas de 100, 500 y 1,000 por $99, $349 y $699 MXN. |
| Registro | Existe la ruta sin tarjeta de diciembre con 0 filas en registration_trials al corte. Google y correo convergen en /app/bienvenida. El flujo histórico de planes tiene rutas separadas. |
| Facturación | La función billing y sus guardas mantienen separados los entornos. Un indicador local de modo TEST no basta para concluir si hay venta LIVE. El Dashboard de Stripe pidió inicio de sesión. |
| Permisos | Se verificaron las 21 claves del catálogo y los puntos de integración de las funciones de alta y permisos. Los módulos consultan my_access y my_billing. |
| IA | Conservar ai_accounts, ai_generations, ai_credit_ledger y reservas. La fase 1 no abona saldo. Validar uso con saldo comprado y cero créditos incluidos en fase 2. |
| Comunicaciones | Revisar mensajes de bienvenida, vencimiento, retención, promociones, soporte y chat antes del relanzamiento. Conservar mensajes contractuales válidos para usuarios anteriores. |
| Analítica | Mantener la serie de pruebas históricas y el historial CSV. El nuevo registro conserva campaña filtrada y huella de sesión. Actualizar agregaciones antes de abrir el acceso público. |
| Privacidad | Conservar el consentimiento, el documento aislado de Meta y un único CompleteRegistration al activar. Mantener las rutas clínicas fuera del píxel. |

## Pendientes para autorización comercial

1. Conciliar en Stripe TEST y LIVE la cuenta, moneda, catálogo, precios recurrentes y únicos, contratos anuales, intenciones pendientes, devoluciones, descuentos y entregas de webhooks. Conservar versiones antiguas. No cambiar productos durante el inventario.
2. Confirmar con contabilidad impuestos, tarifas efectivas y costos operativos. El margen del documento es ilustrativo. Revisar precios y condiciones antes de publicar.
3. Acordar vencimiento y acumulación de cuotas, vigencia de promociones, elegibilidad de bienvenida, prorrateo al pasar de Expansión a IA y cancelación con más de diez activos. Mantener lectura y continuidad de citas. No archivar automáticamente.
4. Revisar individualmente suspensiones, cortesías y cuentas ya existentes. Acordar transición y comunicación por grupo. Aprobar términos, privacidad, reembolsos y licencias para campañas antes de hacer ofertas.
5. Medir por cohorte y origen las cuentas verificadas, perfiles completos, primer paciente, primera consulta, primer uso de IA, compra, recompra y membresía. Separar sesiones, cuentas y clics. Medir retención a 7, 30 y 90 días, margen por usuario activo y costo completo de captación.
