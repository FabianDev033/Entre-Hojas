# Reglas de negocio

[Índice de documentación](README.md)

Lo que implementa el código hoy. Las reglas viven en el `domain/` de cada módulo de la API y tienen tests en `api/tests/unit`.

## Pagos y entregas

- **No hay cobro online.** El cliente elige en el checkout cómo va a pagar (efectivo, transferencia o Mercado Pago) y paga al recibir el pedido. La API solo guarda esa elección.
- La entrega es local, en San Luis y Villa Mercedes, y se coordina por WhatsApp. No hay envíos por correo.
- El checkout pide nombre, **WhatsApp** (obligatorio, de 10 a 15 dígitos con característica) y dirección. La dirección se escribe tal cual (sirve para barrios sin calles, como "Mzna 4522 casa 18"); el pin en el mapa es opcional (latitud y longitud van juntas o ninguna).
- Un pedido lleva hasta **10 unidades de cada planta y 30 en total**, contando las que salen en combos (`api/src/shared/domain/limits.ts` y `client/src/utils/orderLimits.ts`). Para más, la tienda ofrece escribir por WhatsApp con el pedido ya armado.
- Cada IP puede hacer hasta 10 pedidos cada 15 minutos, porque el checkout descuenta stock en el momento.

## Plantas

| Campo | Efecto |
| --- | --- |
| `visible` | Oculta = no aparece en la tienda ni en la búsqueda, su ficha da 404 y el checkout la rechaza aunque haya quedado en un carrito. |
| `habilitado` | Deshabilitada = se sigue viendo, marcada como sin stock, y no se puede comprar. |
| `stock` | Lo descuenta el checkout, lo suman las compras y la carga rápida, lo devuelve una cancelación. |
| `stock_minimo` | Umbral del aviso de stock bajo (por defecto 2; `0` lo apaga). Solo lo ve el panel. |
| `discount` | Porcentaje de 0 a 100 sobre el precio. |

- Precio: no negativo, hasta dos decimales. Todos los cálculos se hacen en centavos (`Money`).
- Etiquetas manuales: `ultimo`, `top`, `nuevo`, `volvio`, `elegido`, `limitada`, `regalo`. `etiqueta` es la que se ve en la tarjeta y tiene que estar entre las asignadas.
- **`oferta` es automática**: la tienda la pone (y la muestra primero) cuando la planta tiene descuento, oferta por cantidad o está en un combo disponible. El panel no puede elegirla; `promo` era lo mismo con otro nombre y ya no se usa.
- Imágenes: una **miniatura** (`tipo = icon`) para la tarjeta y el carrito, y una galería (`detail`) para la ficha. JPG, PNG o WebP de hasta 5 MB.
- Cada **familia** puede tener una imagen para las categorías de la tienda. Renombrar la familia de una planta la mueve a otra familia (que puede no tener imagen).

## Ofertas por cantidad

- Como mucho una oferta por planta: "llevando N, pagás $X" (N entre 2 y 10, el tope de unidades por planta de un pedido).
- El pack tiene que salir más barato que N unidades al precio de hoy (con el % aplicado).
- Precio de una línea: `floor(cantidad / N)` packs al precio del pack + el resto al precio normal con su %.
- Opcionales: **fecha de fin** y **cupo** de packs. Sin cupo, la limita solo el stock. Con cupo, cada venta lo descuenta; en 0 la oferta deja de aplicarse (sigue activa, "agotada") y una cancelación lo devuelve.
- Una oferta **destacada** ocupa el inicio de la tienda.
- El precio lo calcula siempre el servidor en el checkout. `orden_detalle` guarda la oferta usada, los packs y el descuento.

## Combos

- Un combo agrupa plantas existentes con un precio propio ("Selva en casa = Monstera + Potus + Singonio"). Solo plantas, nunca otros productos.
- **No tiene stock propio**: se puede vender mientras alcancen sus plantas (`min(floor(stock / cantidad))`). Si alguna está sin stock o deshabilitada, el combo figura "Sin stock". Puede llevar plantas ocultas, que se venden solo dentro del combo.
- Opcionales: cupo de combos y fecha de fin, igual que las ofertas. Puede haber varios destacados en el carrusel del inicio.
- Venderlo descuenta el stock de cada planta. Las plantas van a `orden_detalle` (con precio 0 y el id de la línea del combo en `orden_combos`), así cuentan en ventas, avisos de stock bajo y en la devolución al cancelar.
- No se combina con descuentos ni ofertas por cantidad dentro del combo; las plantas sueltas del mismo pedido conservan los suyos.
- Si no tiene portada, la tienda arma un collage con las miniaturas de sus plantas.

## Órdenes

```text
pendiente ──► listo ──► enviado ──► confirmado
    │           │          │
    └───────────┴──────────┴──────► cancelado
```

| Estado | En el panel |
| --- | --- |
| `pendiente` | En proceso |
| `listo` | Listo para envío |
| `enviado` | Enviado |
| `confirmado` | Confirmado (final) |
| `cancelado` | Cancelado (final) |

- El checkout valida stock, visibilidad y habilitación, calcula precios y **descuenta el stock** en una sola transacción, bloqueando las plantas involucradas. Agregar al carrito no reserva nada.
- El código del link lo genera la tienda al abrir el checkout. Si el mismo envío llega dos veces (reintento, doble clic), la API devuelve la orden que ya existe: no crea otra, no descuenta stock y no vuelve a avisar.
- Se puede avanzar salteando pasos (retiro en el local: `listo → confirmado`), nunca volver atrás.
- Se cancela desde cualquier estado no final. **Cancelar devuelve el stock** y el cupo de las ofertas usadas.
- El cliente sigue su pedido con un link `/orden/<código>`: un UUID aleatorio que muestra estado, ítems, combos, total y medio de pago, sin coordenadas ni ids internos. Como el link no vence y se comparte, del teléfono muestra los últimos 4 dígitos y de la dirección, solo la ciudad. `GET /api/ordenes/:id` requiere sesión.
- En el panel, cada estado tiene un mensaje de WhatsApp para el cliente, listo para abrir el chat o copiar.
- La ciudad (VM o SL) se deduce de la dirección, y si no, del pin; no se guarda aparte. Las órdenes pendientes sin abrir se marcan con un punto (por dispositivo).

## Avisos al celular

- **Orden nueva**: push con el cliente, la cantidad de plantas y el total.
- **Stock bajo**: cuando una venta hace que una planta cruce su `stock_minimo` (no se repite en cada venta posterior). Abre Productos con el filtro "Stock bajo".
- No hay aviso por anular compras ni por cambios manuales de stock (a propósito).

## Compras a proveedores

- Una compra tiene fecha, proveedor, observaciones e ítems de tipo `planta`, `maceta`, `insumo`, `herramienta` u `otro`. Solo las plantas mueven stock; el resto es gasto.
- Registrar suma stock; editar aplica la diferencia; anular la revierte y conserva el detalle. Si la reversión dejaría stock negativo, se rechaza todo.
- Cada edición sube la versión de la compra: guardar sobre una versión vieja da conflicto en vez de pisar un cambio ajeno.
- Las compras anteriores al módulo (`stock_aplicado = false`) no mueven stock al editarlas o anularlas.

## Estadísticas

- Una venta es una orden `confirmado`. El precio de cada ítem queda fijo al momento del checkout.
- Ganancia = ventas − compras vigentes del período. No es un cálculo contable: no incluye costos que no se cargaron como compras.
- Los meses se calculan en vivo, agrupados en hora de Argentina: una orden del 30/11 confirmada el 2/12 cuenta en noviembre aunque el mes ya haya cerrado. El historial muestra los últimos 12 meses.
