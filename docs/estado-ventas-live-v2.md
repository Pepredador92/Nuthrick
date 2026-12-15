# Ventas Live · modelo comercial v2

Estado verificado el 15 de diciembre de 2026 en Supabase de producción.

## Estado de producción

- Checkout de suscripciones Live: habilitado.
- Venta pública a profesionales: habilitada.
- Compra de recargas de IA Live: habilitada para cuentas elegibles.
- Preparación Live: habilitada.
- PRE-LIVE: 15 de 15 verificaciones listas; 0 pendientes y 0 bloqueadas.
- Verificaciones de facturación Live: todas listas.
- Catálogo de planes públicos: mensual, en MXN; los precios corresponden a la versión v2.
- La configuración de TEST continúa separada; los controles Live no la sustituyen.

Los planes públicos son Expansión ($39 MXN/mes), AI Plus ($149 MXN/mes), AI Esencial ($349 MXN/mes) y AI Profesional ($449 MXN/mes). Las recargas son Mini (4 créditos, $49 MXN), Smart (10 créditos, $99 MXN) y Plus (20 créditos, $149 MXN).

## Alta y cobro

El registro empieza con una prueba de 30 días sin pedir tarjeta. La prueba usa los permisos de AI Profesional y hasta 100 créditos de IA. La actualización del 15/12/2026 mantiene esa prueba ligada al plan `v2_profesional`, ahora que el catálogo anterior quedó oculto.

El registro, por sí solo, **no genera un cargo automático**: el profesional debe elegir un plan de pago y completar el Checkout de Stripe para iniciar una suscripción mensual. Las recargas de IA son compras únicas, separadas de la suscripción, y requieren que la cuenta tenga el permiso de compra y el consentimiento correspondiente.

Al vencer la prueba sin contratar, el acceso entra en modo de solo lectura; los datos del profesional se conservan. No se almacena una tarjeta ni se cobra por el solo hecho de crear una cuenta.

## Validación realizada

- Se comprobó que la guarda de Checkout acepta la cuenta Live existente sin crear una sesión de pago.
- Se confirmó que los cuatro planes y los tres paquetes públicos tienen los precios/mappings Live esperados.
- Se confirmó la habilitación de Checkout público y recargas, y que el modo TEST conserva su configuración independiente.
- Se comprobó PRE-LIVE `15/15`, facturación Live con todas las verificaciones listas y la selección del plan de prueba `v2_profesional` con 100 créditos.
- No se creó una sesión de Checkout ni se realizó un cargo real como parte de esta habilitación.

Un estado `READY` de Vercel confirma que el código se desplegó. La aceptación de pagos depende además de estos controles de Supabase, de Stripe Live y de la confirmación expresa del comprador en Stripe Checkout.

Las migraciones que registran esta habilitación y la compatibilidad del alta son `20261215205029_enable_v2_live_sales.sql` y `20261215205312_align_registration_trial_v2_plan.sql`.
