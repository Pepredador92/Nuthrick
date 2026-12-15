# Nuthrick · Modelo de negocio

Versión de trabajo 1.3 · 15 de diciembre de 2026 · Responsable de aprobación comercial: José Olmedo.
Fuente: Documento maestro comercial v1.0 del 14 de diciembre. Base técnica: main a7f4baa.
Estado: fases 0 a 3 integradas en producción. Los siete precios Live v2 están vinculados y verificados con Stripe; Checkout público y compras Live de recargas siguen cerrados. La interfaz publica la sincronización administrativa de precios. La IA Live continúa bloqueada por discrepancias en la política del piloto. No se realizó un nuevo cargo.

## Decisión y alcance

El profesional puede trabajar manualmente aunque agote la IA. Se separan acceso clínico, capacidad, saldo y contrato de pago. El primer cambio permite el alta permanente de cuentas elegibles. El resto del catálogo es una hipótesis para validar.

| Oferta | MXN | Créditos | Capacidad |
|---|---:|---:|---|
| Gratis | 0 | Sin cuota mensual. Bienvenida de 5 + 5 pendiente | 10 activos |
| Expansión | 39 al mes | 0 | Ilimitada |
| Mini, Smart y Plus | 49, 99 y 149 por compra | 4, 10 y 20 | Sin cambio |
| AI Plus, AI Esencial y AI Profesional | 149, 349 y 449 al mes | 25, 65 y 100 al mes | Ilimitada |

Las recargas se conservan sin vencimiento. La oferta de $99 pasaría de 100 a 10 créditos. Versionar paquetes, precios y condiciones en cada compra. Conservar derechos y saldos previos. Nunca recalcular un saldo con el nuevo catálogo. La modalidad mensual de $149 debe distinguirse explícitamente de la compra única de $149.

## Orden de trabajo y criterios de salida

| Fase | Resultado que se debe comprobar |
|---|---|
| 0. Auditoría | [Inventario y decisiones](01-auditoria.md). Conciliación directa de Stripe pendiente. |
| 1. Gratis | [Acceso y transición](02-acceso-gratuito.md). Alta verificada, cupo concurrente, archivo, aislamiento y reversión. |
| 2. Cartera | [Reglas y pruebas locales](03-creditos-ia.md). Un registro contable. Reservar, liquidar y devolver sobrantes una vez. Priorizar el vencimiento próximo y proteger compras. |
| 3. Cobros | [Ensayo local y catálogo](04-facturacion.md). Recargas independientes, Expansión y membresías excluyentes. Pago firmado y conciliado en TEST, piloto LIVE autorizado y cancelación sin pérdida. El catálogo v2 y sus siete mappings Live están desplegados y verificados. El control de preparación IA ya reconoce las siete funciones previstas; las ventas y recargas Live continúan cerradas hasta completar el piloto de compra con el usuario presente. |
| 4. Bienvenida | Cinco créditos por verificación y cinco por configuración, una vez por profesional. Permitir caso ficticio. |
| 5. Relanzamiento | Alinear landing, precios, ayuda, correos, términos, administración, medición y simulador. Validar alta por ambos canales antes de activar públicamente. |
| 6. Growth | Piloto voluntario de 20 profesionales, 10 guiones y dos retos al mes. Revisar URL, derechos, difusión y permanencia a 30 días. |
| 7. Referidos | Un nivel. Dos créditos al invitado y dos al referente tras activación válida. Tres más por primera compra elegible tras periodo de devolución. |
| 8. Rewards | Validar sellos, niveles y membresías ganadas sin cargos automáticos. Medir compras desplazadas, fraude y costo de revisión. |

Cada fase registra fecha, motivo, responsable, estado de aprobación, pruebas, impacto en datos y forma de reversión. Conservar documentos y evidencias anteriores con su fecha original.
