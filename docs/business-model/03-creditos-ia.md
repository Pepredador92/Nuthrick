# Cartera de IA · Fase 2

14 de diciembre de 2026 · Desarrollo local · Publicación pendiente de aprobación de José Olmedo.

## Qué ve el profesional

Créditos IA muestra el saldo disponible después de reservas. Cada lote temporal indica origen, importe restante utilizable y vencimiento en la hora local del navegador. La cuota mensual aparece por separado. El saldo adicional combina recargas y ajustes permanentes históricos, cuyo origen exacto se conserva en los movimientos. Mi plan y el indicador de IA usan el mismo disponible. Una cuenta en revisión puede tener créditos y tener el consumo en pausa.

El desglose de consumo por solicitud muestra el promedio del profesional para la función y el modelo actuales cuando hay al menos tres ejecuciones correctas con cargo en los últimos 30 días. De lo contrario muestra la reserva máxima de la configuración fija o el saldo como límite superior de las solicitudes variables. Los límites diarios y de seguridad siguen vigentes. Una acción compuesta puede requerir varias solicitudes. La estimación se consulta desde el indicador lateral o la cartera.

## Origen y prioridad

| Origen | Vigencia | Responsable |
|---|---|---|
| Membresía | Periodo existente | Facturación actual |
| Bienvenida | Fecha explícita por entrega | Fase 4, pendiente |
| Promoción | Fecha explícita por lote | Campaña autorizada |
| Recompensa | Fecha explícita por evento | Fases 6 a 8, pendientes |
| Recargas y saldo permanente anterior | Sin vencimiento | Pago conciliado o ajuste histórico |

Se consume primero la fecha de vencimiento más próxima. A igualdad de fecha se ordenan los lotes por clave y después la cuota mensual. El saldo permanente se usa al final. No se redenominan créditos ni se convierten bonificaciones antiguas. La propuesta de 60 días se debe comunicar y aprobar antes de emitir los nuevos lotes. No hay emisión automática en esta fase.

## Integración

La migración 20261214214044_credit_wallet_sources.sql requiere la base vigente de las funciones de IA. Aborta dentro de la transacción si faltan expresiones esperadas. El historial continúa en private.ai_credit_ledger. Las columnas bonus_delta, reserved_bonus_delta y wallet_parts registran importes, reservas y procedencia. Los lotes en private.ai_bonus_lots tienen RLS y se mantienen dentro de la misma transacción. El vencimiento se evalúa por fecha al consultar y reservar, sin borrar movimientos.

El servidor interno invoca private.grant_ai_bonus con profesional, clave estable del evento, origen, cantidad positiva con hasta tres decimales, fecha de expiración fija y campaña opcional. Al repetir el evento con los mismos datos no se abona otra vez. Una discrepancia produce idempotency_conflict. La fase que origine el beneficio tendrá que verificar elegibilidad y conservar la fecha y la clave del evento original. El navegador carece de permisos para emitir créditos.

El bloqueo por cuenta serializa reservas. En ai_generations, reserved_included conserva el máximo conjunto de todos los créditos temporales para el límite diario. En ai_accounts, reserved_included sigue correspondiendo solo a la cuota mensual. La liquidación consume las partidas originales, registra el cargo y libera la reserva completa. Una partida vencida durante el procesamiento deja de estar disponible al liberarse. Los reintegros clínicos autorizados vuelven al lote de origen y respetan su vigencia. Para consumos anteriores se conserva la compensación histórica. El simulador mantiene su flujo separado.

## Pruebas y reversión

Aplicar primero la fase 1 y después la fase 2 sobre una copia desechable. Ejecutar scripts/test-credit-wallet.sql, scripts/test-free-access.sql y scripts/test-registration-trial.sql con ON_ERROR_STOP. Los datos son sintéticos y las pruebas se revierten al final. Se comprobaron vencimiento, varias fuentes, cuota, compras, repetición, reembolso, reserva fallida, aislamiento y permisos. En dos conexiones paralelas con 1.2 créditos, una sola pudo reservar 1.2. Las ocho funciones base coincidían por huella de su cuerpo con la consulta de solo lectura a producción.

En frontend pasaron 1,580 pruebas, TypeScript, ESLint de archivos modificados y la compilación Vercel con comprobaciones aisladas. Vistas de ejemplo en tests/visual/billing.html?view=/app/credits&state=free y state=member con el servidor de la fase 1. No ejercitan un proveedor de IA o un pago real.

Antes de publicar, ensayar la transición con reservas antiguas pendientes y conciliar saldos. Si hay incidencias, detener nuevas emisiones y mantener el lector compatible hasta liquidar las reservas. No eliminar lotes ni columnas del historial. Restaurar la versión anterior de las funciones solo en un entorno sin lotes, reservas o cargos nuevos. El cambio de catálogo, Stripe y el regalo 5 + 5 quedan fuera de esta versión.
