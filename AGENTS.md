# AGENTS.md — Kraken by DIMA (plataforma de gestión interna de DIMA Ltda.)

> Fuente de verdad para agentes de código (Claude Code, Codex y similares).
> Versión legible para personas: `docs/plan-maestro.html` (documento maestro v0.1, octubre 2026).
> Si este archivo y el código no coinciden, **gana este archivo**. Si una decisión lo contradice,
> se actualiza este archivo en el mismo PR. El producto se llama **Kraken by DIMA** ("DIMA Hub" fue el nombre provisional;
> el repositorio y algunos identificadores técnicos aún lo usan).

---

## 0. Reglas duras (leer siempre antes de escribir código)

1. **Cabecera obligatoria** en todo archivo de código: ruta + una o dos líneas de propósito.
2. **Tamaños:** componente ≤120 líneas (máx. 200) · Server Action una por archivo ≤80 (máx. 120) · schemas/queries/types ≤150 (máx. 200) · módulo de dominio ≤150 (máx. 250) · función ≤30 (máx. 50).
3. **Dinero con `Prisma.Decimal`**, nunca `number`. En `src/domain` se usa `Decimal` de `decimal.js` (la misma librería que envuelve Prisma); la conversión ocurre en `queries/` y `actions/`. Montos `NUMERIC(18,2)`, factor `NUMERIC(8,2)`, TC `NUMERIC(12,4)`.
4. **Tiempo en minutos enteros** (`Int`). Las horas con decimales son solo presentación.
5. **Fechas en UTC** (`timestamptz`); el calendario de negocio se calcula en `America/La_Paz` con date-fns-tz.
6. **Ningún saldo (horas o stock) cambia sin insertar su movimiento en la misma transacción** (`runInTransaction`). Un `UPDATE` directo a un saldo es un bug.
7. **Todo listado pasa por una función de alcance de authz** (`scope*Query(user)`). Prohibido escribir condiciones de visibilidad a mano.
8. **`src/domain` es puro:** no importa Prisma, Next.js, `src/server`, `src/features` ni llama a `Date.now()` (recibe un `Clock`).
9. Prisma solo en `queries/`, `actions/` y `src/server/`. Nunca en componentes ni en `src/domain`.
10. Las Server Actions devuelven `ActionResult`; nunca lanzan al cliente.
11. **Comentarios:** solo POR QUÉ, REGLA (con referencia a este archivo), TRAMPA o LIMITACIÓN. Cero narración, cero changelog. `TODO(nombre, #issue)` o nada.
12. Un ingeniero **nunca** recibe costos ni márgenes en el navegador, ni en campos ocultos.
13. Los casos canónicos (`tests/canon/`: PRECIO-01, HORAS-01, APROB-01, VIGENCIA-01, ACTIVOS-01) **no se editan** sin cambiar antes la sección 15 de este archivo.
14. Sin dependencias nuevas sin justificarlas en el PR. PRs < 400 líneas netas.
15. **Si algo es ambiguo, pregunta antes de asumir.** Si asumes, decláralo al inicio de tu respuesta. Al terminar una tarea, lista supuestos y dudas abiertas.
16. Las reglas marcadas **[CONFIRMAR]** están vigentes pero pendientes de validación por DIMA: impleméntalas aisladas (una función, un parámetro) para poder cambiarlas sin refactor.

### Comandos

```bash
pnpm dev                      # app en desarrollo
pnpm worker:dev               # worker pg-boss
pnpm worker:migrate           # instala/actualiza el esquema pgboss con MIGRATION_DATABASE_URL y da DML al rol de DATABASE_URL
pnpm migrate:deploy           # despliegue: prisma migrate deploy + worker:migrate + db:seed:base (lo corre deploy.sh)
pnpm typecheck                # next typegen + tsc (los tipos de rutas de Next se generan antes)
pnpm test                     # dominio y unitarios (Vitest)
pnpm test:int                 # integración con Postgres (Testcontainers)
pnpm build && pnpm test:e2e   # Playwright sobre el build (puerto 3100); sesiones por rol emitidas en la base
pnpm biome check --write      # lint + formato
pnpm prisma migrate dev       # migraciones en desarrollo
pnpm db:seed:admin            # crea/actualiza la cuenta de emergencia ADMIN_SISTEMA desde SUPERADMIN_*
pnpm db:seed:base             # catálogos base (ciudades, áreas, roles, parámetros y la hoja "Listas"); apto para producción,
                              # solo crea lo que falta
pnpm db:seed:dev              # SOLO desarrollo: catálogos base + datos y usuarios demo (gg@, gerente.dimanet@, comercial@, comercial2@, administracion@, coordinador@, ingeniero@, ingeniero2@, almacen@, ti@dima.local; tickets y solicitudes de ticket de ejemplo; ventas y metas demo para los tableros)
                              # con DEV_SEED_PASSWORD; entrar con contraseña exige AUTH_DEV_PASSWORD_LOGIN=true
pnpm skills:install           # restaura las skills de agentes desde skills-lock.json
docker compose -f deploy/compose.dev.yml up -d   # Postgres + correo falso
```

### Glosario código ↔ negocio

| Código | Negocio |
|---|---|
| `sales-control`, `cv` | Control de Venta (CV) |
| `CvVersion` | Versión de un CV |
| `hour-bag`, `HourBag` | Bolsa de horas |
| `ledger` / `movement` | Libro mayor / movimiento |
| `pricingSource: FACTOR \| PRECIO` | Cómo se fijó el precio de la línea |
| `BagModality: H8X5 \| H24X7` | Modalidad 8x5 o 24x7 |
| `supplyMode: STOCK_DIMA` | Venta desde stock propio |
| `ticket`, `subtask`, `time-entry` | Ticket, subtarea, registro de tiempo |
| `transfer` | Traspaso entre almacenes |
| `fx` | Tipo de cambio |
| `assets`, `asset` | Inventario de activos, activo (equipo de uso interno) |
| `component`, `workshop` | Componente (pieza de un equipo), operación de taller (intercambio de piezas) |

---

## 1. Visión y alcance

DIMA Ltda. brinda implementación y soporte en Cisco, Huawei, Radware, Red Hat, Microsoft, IBM, AWS, HPE, Fortinet, Ricoh, Veeam, VMware, etc. Hoy el negocio vive en cientos de Excel. La plataforma centraliza el ciclo completo: **Control de Venta** y su aprobación por área, **bolsas de horas** consumidas desde tickets y proyectos, **inventario** con almacenes y traspasos, y **tableros** económicos y operativos.

### Objetivos
- Centralizar clientes, CV, proveedores, productos, horas, tickets e inventario con historial completo.
- Agilizar la asignación y el control de proyectos: ticket con un encargado, subtareas, descuento automático de horas al cierre.
- Controlar las horas vendidas: saldo exacto, multiplicador fuera de horario, alertas, nunca consumo por encima de lo vendido.
- Formalizar la aprobación en paralelo por área, con el gerente general por encima de un umbral configurable.
- Medir con tableros por rol (KPIs y KGIs).
- Controlar el inventario: almacenes por ciudad, traspasos, kardex, POS interno.

### Áreas (catálogo, no constantes)
DIMASOFT (software y licenciamiento) · DIMANET (redes, infraestructura, seguridad) · DIMATEL (comunicaciones y colaboración) · DIMADOC (gestión documental e impresión) · DIMAHELP (mesa de ayuda). Agregar un área no requiere despliegue.

### Ciudades
La Paz `LP`, Santa Cruz `SC`, Cochabamba `CB`. Cada una tiene su correlativo de CV, sus feriados departamentales, su horario de oficina y su almacén.

### Roles
| Rol | Qué hace |
|---|---|
| Gerente general | Ve todo. Aprueba CV por encima del umbral. Tableros consolidados. |
| Gerente de área | Aprueba la parte de su área. Ve CV, tickets, bolsas e ingenieros de su área. |
| Comercial (KAM/AM) | Crea y edita sus CV, elige TC, factor o precio final. Ve solo sus CV. |
| Preventa | Arma la propuesta técnica; ve los CV donde figura, con costo y venta (decisión 2026-11-27), sin editarlos. |
| Ingeniero (postventa) | Encargado o ejecutor de subtareas; registra tiempos. |
| Coordinador de soporte | Crea tickets, asigna encargados, define la jerarquía de bolsas, cierra y reabre. |
| Almacén | Ingresos, salidas, traspasos, POS. |
| Administración | Consulta los CV en cualquier estado (decisión 2026-11-19) y edita el contenido de cualquier borrador sin enviarlo (decisión 2026-12-02); ajusta el TC en cualquier estado porque factura; exporta, gestiona clientes y proveedores. |
| Desarrollo de Negocios | Casi un gerente (decisión 2026-11-06): ve lo mismo que el GG (CV con costos, tickets, bolsas, inventario valorizado, tableros) sin heredar sus decisiones (aprobar CV, crear o editar CV, ajustar bolsas o inventario, metas, gestionar tickets); gestiona clientes y contactos. Sin área (`seesEverything`). |
| Administrador del sistema | Usuarios, grupos de Entra, excepciones de permisos, parámetros. No ve montos por ese rol. |
| TI / Activos | Gestiona el inventario de activos (§2.12): altas, asignaciones, devoluciones, traspasos, intercambio de piezas, ficha de TI y bajas; atiende las solicitudes aprobadas. No ve costos de compra (decisión 2026-12-02). Rol `TI_ACTIVOS`. |
| Cliente (portal) | Cuenta de una empresa cliente, no de una persona: sigue sus tickets y sus horas descontadas (§2.11). Nunca suma roles internos. |

Una persona puede tener varios roles; los permisos se suman.

### Módulos
Control de Venta · Horas, tickets y proyectos · Inventario y POS interno · Inventario de activos · Documentación por proyecto · Tableros · Administración · Notificaciones.

### Fuera de alcance en v1 (YAGNI)
Integración con ERP, contabilidad o facturación · migración de los CV de ejemplo (fueron solo material de análisis) · delegación de aprobaciones (regla de negocio: si el gerente está ausente, no se aprueba) · app móvil nativa · Kubernetes y microservicios · multimoneda.

---

## 2. Reglas de negocio

### 2.1 Control de Venta (CV)

**Numeración:** `{correlativo}{ciudad}-{aa}` → `132LP-25`, `0208LP-25`, `015SC-26`.
- Correlativo por ciudad y año, asignado al **crear** el CV, nunca reutilizado (aunque se anule).
- Se genera con `cv.numerador` y bloqueo de fila (`SELECT … FOR UPDATE`), nunca con `MAX()+1`.
- Las versiones no cambian el número: `132LP-25 v2`. Sufijo `-DS`: decisión abierta.
- **Guía de numeración** (decisión 2026-12-07): el listado de CV muestra a todo el que lista CV el último código asignado del año en cada ciudad («Últimos CV creados: 012CB-26 · 132LP-26 · 015SC-26»), aunque el CV no sea suyo. Es solo el código, leído de `cv.numerador` (`getLatestCvCodes`); nada más del CV, por eso no pasa por `scopeCvQuery`.

**Cabecera:**
| Grupo | Campos |
|---|---|
| Identificación | Número, versión, título, fecha, ciudad |
| Personas | Vendedor(es), preventa(s) y postventa(s): cada uno puede tener más de una persona (decisión 2026-12-07; `version_vendedor`, `version_preventa`, `version_postventa`) — referencias a usuarios; en el Excel, varios se separan con « / » |
| Clasificación | Línea principal (tecnología), tipo de servicio, indicador de nueva tecnología |
| Cliente | NIT, contacto, correo, teléfono, dirección, ciudad/país (del catálogo). El contacto se elige entre los registrados del cliente y prellena nombre, correo y teléfono, que quedan editables (decisión 2026-10-30; con varios correos o teléfonos, la principal de sus listas y «Usar otro» ofrece los demás, decisión 2026-12-01). Quien edita la cabecera crea ahí mismo un contacto del cliente con «+», que abre el panel lateral de contactos con su aviso de duplicados y deja elegido el guardado (también en soporte y licencias, si el cliente final es el mismo cliente; `getCvNewContact`, decisión 2026-12-28). También prellena la dirección: la de su sucursal activa o, si no tiene, la general del cliente, también editable; el NIT se muestra junto al cliente (decisión 2026-11-11) |
| Cliente final | Mismos datos; por defecto igual al cliente; distinto cuando DIMA vende a través de un tercero. Su contacto es el que **administra el soporte y las licencias**: por defecto enlazado (botón de cadena) al contacto del cliente; al romper la cadena se elige otro de los registrados del cliente final (o del cliente) o se escribe, y elegir otro cliente final la rompe sola (decisión 2026-11-16). **Por ahora el editor no muestra el selector de cliente final** (decisión 2026-11-26): el cliente final queda igual al cliente y un CV que ya tenía otro lo conserva; el contacto de soporte y licencias sigue en la cabecera |
| Orden del cliente | N° OC, fecha OC, términos de pago, pago local o en el exterior (interruptor, por defecto local; solo informa, no toca montos, TC ni retenciones; decisión 2026-11-19), fecha de entrega, adjunto de la OC |
| Notas | Notas aclaratorias |
| Cambio | TC de costo, TC de venta, TC oficial de referencia |

Los datos de cliente y cliente final se copian en cada versión (snapshot).

**Líneas:**
| Campo | Regla |
|---|---|
| Grupo / lote | Opcional ("LOTE 1"). Subtotal propio; permite aplicar un factor a todo el grupo. |
| Área | **Obligatoria por línea** si `kind = ITEM`. Las áreas del CV = unión de las áreas de sus líneas → de ahí salen los aprobadores. |
| Proveedor + modalidad | `LOCAL`, `IMPORTACION`, `STOCK_DIMA`, `SERVICIO_PROPIO`. ("INGRAM", "INGRAM MICRO" e "INGRAM - INT" son un solo proveedor con distinta modalidad.) |
| Tecnología + tipo | Tecnología del catálogo; tipo `HARDWARE`, `INTANGIBLE` (licencias, suscripciones, soporte del fabricante) o `SERVICIO`. |
| Producto | Del catálogo o creado desde el editor del CV (marcado "creado desde CV" para revisión). En una línea `STOCK_DIMA` con el costo vacío, elegir el producto o la modalidad propone como costo unitario el costo promedio del producto en el almacén físico de la ciudad del CV (si tiene stock); queda editable y no pisa lo escrito (decisión 2026-11-28). |
| Código, descripción | Copiados del producto, editables. |
| Unidad, cantidad | Unidad del catálogo (`HORAS`, `MESES`, `PIEZA`, `UNIDAD`, `METROS`, `ROLLO`…). Cantidad con hasta 2 decimales. |
| Costo, factor, precio | Ver 2.2. |
| Seriales | Lista por línea. Se cargan en el panel de detalle o en la **columna opcional** «Seriales» de la grilla (tras Observaciones): uno por renglón, con Alt+Enter como en Excel, un contador contra la cantidad y el área de texto agrandable; pegar desde Excel una celda con varios renglones o comas la reparte (decisión 2026-11-12). Se cargan en cualquier estado salvo `ANULADA` (§2.3, decisión 2026-12-02). |
| Vigencia | Inicio y fin para soporte, suscripciones y licencias → tablero de renovaciones y aviso de renovación a los vendedores del CV y al gerente del área de la línea, a los días del parámetro `cv.aviso_renovacion_dias` (60 y 15), una vez por linaje y umbral (decisión 2026-11-05). |
| Rango de activación | Solo si el tipo es `INTANGIBLE` (licencias): inicio y fin en que se activarán, opcional. Es distinto de la vigencia (cuánto dura). Va antes de Observaciones; al cambiar de tipo se borra. En el Excel, renglón «Activación: dd/mm/aaaa – dd/mm/aaaa» de Observaciones (decisión 2026-10-30). Se completa en cualquier estado del CV salvo `ANULADA` (§2.3, decisión 2026-11-27). |
| PO#, observaciones | Orden de compra al proveedor, notas técnicas. Las observaciones admiten varias líneas (Alt+Enter, como en Excel). El PO# va al final de la grilla. |
| BC | Texto corto (hasta 120 caracteres) que completa Administración; dato posventa como el PO# (§2.3). Va junto a la tecnología, en la grilla y en el Excel. BC, GROSS UP, RET DIMA, Seriales y PO# son **columnas opcionales**: ocultas hasta marcarlas en «Columnas opcionales» (se recuerda en el navegador) o mientras alguna línea tenga dato (decisión 2026-11-10). |
| GROSS UP, RET DIMA | Montos en USD por línea (`NUMERIC(18,2)`, 0 o más, opcionales), escritos a mano; no tocan costo, venta, factor ni margen. Son dato de costo (regla 12). Van tras el costo total en la grilla; el Excel no los trae por defecto, solo con «Excel con GROSS UP y RET DIMA», tras el costo total y con la cabecera en amarillo (decisión 2026-11-25); la tarjeta de totales muestra su suma mientras su columna se vea (decisión 2026-11-16). |
| N° de factura y cobro | Por ítem, los llevan Administración y el GG en cualquier estado salvo `ANULADA` (§2.3, decisión 2026-12-02): el N° de factura (hasta 60 caracteres, **columna opcional** «N° factura» tras el PO#) y la casilla «Cobrado» (columna opcional). Al marcarla, el servidor guarda quién y cuándo (`cobrado_por_id`, `cobrado_en`); desmarcarla los borra. Los ve todo el que ve el CV (no es dato de costo). Una versión nueva los conserva; duplicar o renovar no. El panel de totales muestra el **cobro** con el anillo de las bolsas (ítems cobrados, pendientes y %, `summarizeCollection`) y, a quien factura, «Cobrar»: marca o desmarca de una vez todo el CV, ítems por número (`1-3, 5, 7.1`: un rango va de un ítem a otro en el orden de la grilla, con los subítems que caen entre ellos; `parseItemSelection`), un lote, una tecnología, un proveedor o un área, con un N° de factura opcional que va solo a las líneas sin factura (`markCollected`). |
| Línea de nota | `kind = NOTA`, sin importe ("Initial Term - 36 Months…"). Se exporta como fila de texto. |
| Subítem | Opcional: una línea de ítem cuelga de la línea principal anterior de su lote y se numera `1.1`, `1.2` (la principal sigue `1`, `2`). Cada una tiene su precio y todas suman al total; el número se deriva del orden, no se guarda (decisión 2026-10-30). |
| Color de fila | Opcional, en ítems y notas: un color de la paleta de relleno de Excel (tema con sus variaciones y estándar) o uno libre, como `RRGGBB`. Solo resalta: no cambia montos ni aprobaciones. Viaja a las versiones nuevas y al Excel como relleno de la fila (decisión 2026-10-30). Se cambia en cualquier estado salvo `ANULADA` (§2.3, decisión 2026-12-02). |
| Bolsa de horas | Si la unidad es `HORAS` y el tipo `SERVICIO`: modalidad, alcance, áreas o proyecto, vencimiento (`hourBagSpec`). |
| Contrato por vigencia | Si la unidad es de plazo (`MESES`, `AÑOS`) y el tipo `SERVICIO`, el comercial puede marcar «Soporte por vigencia»: modalidad, alcance y tope opcional en horas (`hourBagSpec` con `kind: VIGENCIA` y `capHours`); exige inicio y fin de vigencia (§2.4). |

**Adjuntos del CV** (decisión 2026-11-10): la OC del cliente u otros documentos (un detalle referencial como la conformación de licencias, una propuesta, una cotización), hasta 20 MB cada uno, en SharePoint (ADR-16) bajo `cv/{código}/`. Son del CV, no de una versión: se suben y quitan en cualquier estado y cada uno recuerda la versión en que se subió; no entran al Excel ni a la aprobación. Duplicar o renovar no los copia.

**Equipos y licencias del cliente** (decisión 2026-12-09): la ficha del cliente (`/clientes/[id]?pestana=equipos`) muestra su base instalada, derivada sin tabla propia (`listCustomerInstalledBase`): las líneas de ítem de la versión `APROBADA` vigente de sus CV (sin saldo inicial ni anulados) que tienen seriales o vigencia, con producto, seriales, tecnología, CV y vigencia, y su estado (`toCoverageState`: vigente, por vencer en 90 días como las renovaciones, vencido, por iniciar o sin vigencia). Filtra por vigentes, por vencer en 30, 60 o 90 días (acumulativos), vencidos y tecnología. La ve quien lista CV, con el alcance de `scopeCvQuery`; nunca montos. Enlaza al CV y, a quien consulta inventario, a la trazabilidad del serial. El portal del cliente no la ve (otra etapa).

**Sección de leasing o arrendamiento:** se mantiene aunque se use poco. Es una lista separada (proveedor, línea, código, descripción, cantidad, costo, notas, seriales, PO#) con su propio total de costo. No afecta la venta. Los seriales se escriben en la misma fila, separados por coma (hasta la cantidad, sin repetir), y en el Excel van tras las notas como «S/N: …» (decisión 2026-11-10). Las filas van numeradas y admiten pegar desde Excel como la grilla; en la versión aprobada, el pegado solo escribe notas, seriales y PO# (decisión 2026-11-11). Se exporta en su bloque.

**Productividad:** *Duplicar CV* (número nuevo; para los CV mensuales de licencias y Azure) · *Renovar* (decisión 2026-11-05): desde la versión aprobada, un CV nuevo solo con las líneas con vigencia elegidas, sus precios, sin PO, activación, seriales ni leasing, y la vigencia del periodo siguiente (`shiftCoverage`: por meses si el periodo son meses completos, si no por días) · *Pegar desde Excel* en la grilla · *Agregar varias líneas* (decisión 2026-11-11): «Línea», en la barra y en cada lote, agrega una o, desde su flecha, varias de golpe (5, 10, 30 o hasta 100); las nuevas que queden vacías se descartan al guardar.

### 2.2 Factor, precio y tipo de cambio

Todos los CV se hacen en **USD**. Los bolivianos son siempre un valor derivado.

```
Modo FACTOR:  precio_unit_venta = redondear2(costo_unit × factor)
Modo PRECIO:  factor = redondear2(precio_unit_venta / costo_unit)   // solo si costo_unit > 0
```
- El factor tiene **como máximo 2 decimales**. Los montos tienen 2 decimales con redondeo half-up (sección 15.4).
- Cada línea guarda **ambos valores** y su `pricingSource`. En modo PRECIO el precio guardado es exactamente el ingresado; el factor es informativo y puede no reproducirlo (caso PRECIO-01).
- El factor se puede aplicar a una línea, a un grupo o a todas las líneas de una tecnología ("FACTOR CISCO").
- **Costo 0** (servicios propios, "Servicios Conexos"): solo modo PRECIO, factor `null`. Nunca mostrar `#DIV/0!`.
- Factor del CV = `total_venta / total_costo` sobre las líneas con costo > 0; el margen de servicios propios se reporta aparte.

**Tipo de cambio:**
- Dos TC **ingresados a mano** por el comercial: **TC de costo** y **TC de venta** (en las plantillas actuales, 6.97 y 6.96). La coyuntura es cambiante, por eso son manuales. Al crear un CV, el alta los propone con el TC oficial vigente de `fx.tipo_cambio` (costo = venta del BCB, venta = compra; hoy iguales) y su fecha, editables; sin TC cargado, los de las plantillas (`getCvDefaultFx`, decisión 2026-12-05).
- Se muestra el **TC oficial del BCB** como referencia y se guarda en la versión (`officialFxRate`). Si el TC ingresado se desvía más de un % configurable, se muestra una advertencia sin bloquear.
- Fuente: `GET https://apibcb.cucu.bo/api/v1/tc/oficial` (sin API key, 120 consultas por hora por IP). El BCB lo publica en días hábiles hacia las 23:30 y rige al día siguiente; el del viernes cubre de sábado a lunes. Es un servicio independiente e informativo.
- **Nunca se consulta la API desde una pantalla.** Un job lo guarda en `fx.tipo_cambio`. Si falla: se muestra el último valor con su fecha y una advertencia; el administrador puede cargarlo a mano.
- Panel de TC: TC del día, vigencia, fuente, variación, serie de 90 días, TC promedio usado en los CV del mes.

```
costo_bs = redondear2(costo_total_usd × tc_costo)     // por línea, luego se suma
venta_bs = redondear2(venta_total_usd × tc_venta)
```

### 2.3 Versiones y aprobación
- Solo la versión `BORRADOR` es editable. `EN_APROBACION` y `APROBADA` son **inmutables** (trigger en la base de datos, no solo la interfaz).
- **Datos posventa:** en la versión `APROBADA` vigente siguen editables los datos que se completan después de la venta y no tocan montos: observaciones, PO#, BC, rango de activación y seriales de las líneas, y notas, seriales y PO# del leasing. Los editan quienes editan el borrador y Administración; se auditan y se copian (solo lo que cambió) a la línea del mismo linaje de la versión posterior aún sin aprobar (`BORRADOR`, `EN_APROBACION` u `OBSERVADA`), si la hay, para que no se pierdan al aprobarla; el leasing, que no tiene linaje, a la de igual posición y descripción. Una versión `REEMPLAZADA` no los recibe (decisión 2026-11-03).
- **Rango de activación en cualquier estado** (decisión 2026-11-27): quienes editan algo del CV (el borrador, los datos posventa o la cabecera: el comercial y el gerente en los suyos, el GG, el gerente de un área con una línea en el CV y Administración) completan el rango de activación de las licencias en cualquier versión y estado salvo `ANULADA` (`canEditCvActivation`, `updateCvActivation`). Se audita y lo que cambió se copia a la línea del mismo linaje de la versión posterior aún sin aprobar, si allí sigue siendo una licencia. El trigger admite un cambio que toque solo esas dos columnas.
- **Color de fila y seriales en cualquier estado** (decisión 2026-12-02): los mismos que completan el rango de activación cambian el color de las filas (ítems y notas) y los seriales de las líneas en cualquier versión y estado salvo `ANULADA` (`canEditCvLineMarks`, `updateCvLineMarks`). Se auditan (`COLOR_SERIALES`) y lo que cambió se copia a la línea del mismo linaje de la versión posterior aún sin aprobar. El trigger admite cambiar solo el color de una línea y agregar o quitar seriales; cambiar un serial es quitarlo y agregarlo.
- **Facturación en cualquier estado** (decisión 2026-12-02): Administración y el GG escriben el N° de factura y marcan como cobrada cada línea de ítem en cualquier versión y estado salvo `ANULADA` (`canEditCvBilling`, `updateCvBilling`; en el borrador se guarda aparte de `upsertCvLines`, que no la toca). Se audita (`FACTURACION`) y lo que cambió se copia a la línea del mismo linaje de la versión posterior aún sin aprobar.
- **GROSS UP y RET DIMA en cualquier estado** (decisión 2026-11-16): Administración, el GG y el gerente de un área con una línea en el CV los corrigen en cualquier versión y estado, si ven sus costos (`canEditCvWithholdings`); en el borrador también quien lo edita. Se auditan y lo que cambió se copia a la línea del mismo linaje de la versión posterior aún sin aprobar. El trigger admite un cambio que toque solo esas dos columnas.
- **Precio final** (decisión 2026-11-19): Administración y el GG fijan, en cualquier versión y estado salvo `ANULADA`, un precio final del total en USD, en Bs o en ambos (con solo USD, los Bs = `redondear2(precio_final_usd × tc_venta)`; con solo Bs, el USD queda el calculado), con motivo obligatorio y una confirmación que muestra la diferencia con el total calculado y la resalta si supera `cv.precio_final_desvio_max_pct` **[CONFIRMAR]** (aviso, no bloquea). No cambia los precios ni los totales de las líneas ni `total_venta_usd`: lo presentan el editor, el listado, la bandeja, el comparador y el Excel; tableros, metas, margen, factor y umbral del GG siguen sobre la suma de las líneas. Guarda el total calculado de ese momento para avisar si después cambian las líneas del borrador. Se audita, se quita con la misma confirmación y no pasa a una versión nueva, a un duplicado ni a una renovación (`setCvFinalPrice`).
- **Cabecera en cualquier estado:** el GG, el gerente de un área con una línea en el CV y Administración corrigen la cabecera (título, fecha, vendedores, preventa, postventa, clasificación, contacto, cliente final, OC, términos de pago, pago local o en el exterior, entrega y notas) en cualquier estado de la versión. El TC de costo y el de venta cambian en el borrador y, fuera de él, solo por ajuste de Administración; montos, umbral y número nunca. Fuera de borrador cada cambio se audita y lo que cambió se copia a la versión posterior aún sin aprobar. El comercial sigue editando solo su borrador (decisión 2026-11-03).
- **Ajuste del TC** (decisión 2026-12-02): Administración, que factura, cambia el TC de costo y el de venta en cualquier versión y estado salvo `ANULADA` (`canAdjustCvFx`, por `updateCvHeader`). Cada ajuste guarda quién y cuándo (`tc_ajustado_por_id`, `tc_ajustado_en`, a la vista bajo el TC), se audita (`AJUSTE_TC`) y pasa a la versión posterior aún sin aprobar solo donde esta conservaba el TC anterior. No recalcula nada guardado: los montos en Bs se derivan del TC al leer; un precio final con Bs ingresados no cambia.
- **Administración en el borrador** (decisión 2026-12-02): edita el contenido de cualquier borrador (cabecera, TC, líneas y leasing; `canEditCvDraftContent`), pero no lo envía, ni lo anula, ni crea versiones nuevas: eso sigue siendo de quien lo gestiona (`canEditCvDraft`).
- **Cliente de un CV** (decisión 2026-11-12): lo corrige **solo el administrador del sistema**, en cualquier estado, desde `/admin/cv-cliente` (busca por número o cliente; solo cabecera, sin montos, con `scopeCvCustomerChangeQuery`) y con motivo obligatorio, auditado. Pasan al cliente nuevo el CV, el snapshot de todas sus versiones (NIT y dirección del cliente nuevo, contacto vacío; el cliente final cambia solo si era el mismo cliente) y sus bolsas de horas. Se rechaza si alguna de sus bolsas está en la jerarquía de un ticket o tiene consumos (§2.6: un ticket solo usa bolsas de su cliente).
- Modificar un CV aprobado crea una **versión nueva** a partir de la vigente, con motivo obligatorio, y repite el ciclo completo. Mientras tanto, la versión aprobada anterior sigue vigente para horas e inventario.
- Historial con quién y cuándo, y **comparador** línea por línea (agregadas, quitadas, modificadas, diferencia de totales).
- Aprobación **en paralelo**: una solicitud por cada área presente en las líneas, dirigida a su gerente. Todas deben aprobar.
- Si `totalSaleUsd >= umbral` (en USD, editable desde el sistema), se suma el **gerente general** en paralelo. El umbral se congela en la versión al enviarla y se evalúa por versión.
- **Sin delegación.** La solicitud espera; el tablero muestra su antigüedad.
- Rechazo (comentario obligatorio) → la versión pasa a `OBSERVADA` y las demás solicitudes pendientes de la ronda pasan a `CERRADA`; las ya decididas conservan su decisión. El comercial corrige en una versión nueva. **[CONFIRMAR]**
- Cada evento (envío, aprobación, rechazo, nueva versión, anulación) notifica por correo y en la bandeja.
- Al aprobarse: se generan las bolsas de horas (2.4) y las reservas de stock (2.8).

### 2.4 Bolsas de horas
Cada línea de horas de servicio de un CV aprobado genera una **bolsa**.

| Atributo | Regla |
|---|---|
| Modalidad | `H8X5` o `H24X7`. Define el multiplicador (2.5) y el reloj del SLA (2.7). |
| Alcance | `AREA` (una o más áreas), `PROYECTO` (un proyecto) o `GENERAL` (cualquier ticket del cliente). Si es compartida entre áreas, todas consumen **del mismo saldo**. |
| Vencimiento | Opcional. No acepta trabajo realizado después de la fecha; el saldo restante se registra como `VENCIMIENTO`. |
| Saldo | **Nunca negativo.** No se consumen más horas de las disponibles. |
| Nombre | Opcional (hasta 120 caracteres). Sin él la bolsa se muestra con la descripción de su línea del CV; con él, en el seguimiento, los tickets, los resúmenes, los avisos y la auditoría (la línea sigue a la vista en el libro de la bolsa). Lo ponen o quitan el gerente o el coordinador de un área de la bolsa y el GG, en cualquier estado; se audita, no toca saldo ni CV y sobrevive a las versiones. El portal del cliente sigue mostrando lo vendido (decisión 2026-11-25: «Servicios conexos» confundía a los técnicos). |
| Versiones del CV | Si una versión nueva cambia las horas, al aprobarse se registra un `AJUSTE` por la diferencia con la línea aprobada anterior (no con lo vendido, para respetar los ajustes manuales). Modalidad, alcance, áreas y vencimiento se actualizan hacia adelante; los consumos hechos no se recalculan. Si la versión quita la línea, un `AJUSTE` por el saldo cierra la bolsa (`CERRADA`). Si la reducción dejaría el saldo negativo, la versión no se puede enviar. Una bolsa `VENCIDA` o `CERRADA` no se reabre: si la versión cambia sus horas, se agrega una línea nueva. |

**Libro mayor:** el saldo es la suma de movimientos inmutables `APERTURA`, `CONSUMO`, `REVERSO`, `AJUSTE`, `VENCIMIENTO`. Corregir = un movimiento nuevo. `balanceMinutes` es una caché actualizada en la misma transacción.

**Contratos por vigencia** (soporte vendido en `MESES` o `AÑOS`, unidades con `es_plazo`; decisión 2026-10-28): el comercial marca «Soporte por vigencia» en una línea de `SERVICIO` en esa unidad, con modalidad, alcance y tope opcional en horas; la vigencia son las fechas de la línea (inicio y fin, obligatorias). Al aprobarse abre una bolsa `tipo = VIGENCIA` que los tickets usan como cualquier otra (jerarquía, prioridad 1, SLA de su modalidad, horas ponderadas y redondeadas). No recibe trabajo anterior a su inicio ni posterior a su fin. **Con tope**, el tope es su `APERTURA` para toda la vigencia: se agota, avisa al 80 % y al 100 % y lo que excede pasa a la siguiente bolsa. **Sin tope** (`sin_tope`) no hay `APERTURA`: cada cierre registra su `CONSUMO` y el saldo queda en negativo, que es lo usado; nunca se agota, no admite ajuste manual y al cerrar o vencer conserva su uso (`CHECK (saldo_minutos >= 0 OR sin_tope)`). Caso VIGENCIA-01 (§15.5).

**Alertas:** al 80% y al 100% consumido · 30 días antes del vencimiento y el día del vencimiento · ticket abierto con horas proyectadas mayores al saldo. Destinatarios: vendedor del CV, gerentes de las áreas de la bolsa y encargados de tickets activos. Umbrales configurables.

### 2.5 Horario de oficina, feriados y multiplicador
- **Catálogo de horarios:** franjas por día de la semana (puede haber varias por día). Cada ciudad tiene un horario.
- **Catálogo de feriados:** nacionales y departamentales (por ciudad). Un feriado cuenta entero como fuera de horario.
- Bolsa **8x5**: un minuto dentro del horario descuenta 1; fuera del horario o en feriado descuenta **2**. Una hora pedida a las 20:00 descuenta 2 horas.
- Bolsa **24x7**: todo 1 a 1.
- Un intervalo que cruza el límite **se parte** (17:30–19:30 con cierre a las 18:30 = 60 min x1 + 60 min x2).
- Se aplican el horario y los feriados de la **ciudad del ticket** (no la del ingeniero).
- Una ciudad sin horario de oficina activo (o sin franjas) **no deja cerrar** sus tickets: todo su tiempo contaría fuera de horario. El detalle del ticket lo advierte y el administrador lo asigna en `/admin/calendario` (decisión 2026-10-29, tras un ticket de staging que cobró 9 h por 4 h 23 min reales).

```
ponderados = minutos_dentro × 1 + minutos_fuera × m      m = 2 si 8x5, 1 si 24x7
```

### 2.6 Tickets, tiempos y descuento
**Estructura:**
- Un ticket es de **soporte** o de **proyecto** (el proyecto es un contenedor con nombre, cliente, áreas y fechas).
- Lo crea personal interno. Tiene cliente, ciudad, área(s), prioridad, descripción y adjuntos.
- **Un solo ingeniero encargado.** El encargado crea **subtareas** y las asigna.
- Referencia **uno o más CV** (sus bolsas) en una **jerarquía ordenada** (prioridad 1, 2, 3…) que define el coordinador o el encargado. Solo bolsas `ACTIVA` del mismo cliente cuyo alcance incluya el área o el proyecto del ticket. Un contrato por vigencia (§2.4) entra en la jerarquía como cualquier bolsa. Al crearlo se puede elegir su primera bolsa (opcional); con ella, la modalidad del SLA es la de esa bolsa (2.7).

**Registro de tiempo:**
- Contador (iniciar, pausar, reanudar, terminar) o manual (inicio y fin): son **alternativos**; el registro manual no exige el contador y, como él, pasa un ticket `ASIGNADO` a `EN_PROGRESO`. El ticket y cada subtarea tienen su contador, y todos los que ven el ticket ven los contadores en curso de todos. Iniciar o reanudar el contador de una subtarea la pasa a `EN_PROGRESO`; terminarlo, a `COMPLETADA` (si nadie más tiene uno corriendo en ella), y la fila muestra su tiempo total.
- El contador guarda **eventos con hora del servidor** (`tickets.evento_contador`); los intervalos se derivan de ellos. Cerrar la pestaña no pierde tiempo.
- Un solo contador activo por persona: iniciar o reanudar otro pausa el que estaba corriendo. Un contador abierto más de 10 h genera una alerta al ingeniero y al encargado.
- Los registros manuales no se solapan con otros de la misma persona. Si se cargan más de 48 h después, quedan marcados como tardíos.
- El tiempo de personas distintas **se suma** (dos ingenieros 1 h en paralelo = 2 h), confirmado por DIMA.

**Cuantización y descuento al cierre** (`allocateTicketHours`):
1. Ordenar cronológicamente todos los intervalos del ticket (de todos los participantes y subtareas), ya partidos por horario.
2. Recorrerlos asignando **minutos reales** a las bolsas según la jerarquía: se llena la prioridad 1, al agotarse se pasa a la 2, etc. Cada minuto se pondera con la modalidad de la bolsa que lo recibe. Las fracciones de minuto ponderado se redondean hacia arriba al minuto, una vez por bolsa (el tiempo se calcula con la precisión del servidor). Una bolsa no recibe trabajo realizado después de su vencimiento.
3. El total ponderado del ticket se redondea **siempre hacia arriba a múltiplos de 30 min** (confirmado por DIMA; el paso es el parámetro `horas.redondeo_minutos`). La diferencia se carga a la última bolsa usada (o a la siguiente con saldo); lo que no cabe en ninguna se perdona: no es trabajo real y no va a pendiente.
4. Se insertan los movimientos `CONSUMO` en **una sola transacción** con `SELECT … FOR UPDATE` sobre las bolsas, revalidando los saldos dentro de la transacción.
5. Lo que no alcance va a `horas.pendiente_sin_bolsa`: no se descuenta, no se pierde, y avisa al comercial y al gerente. Al asociar un CV nuevo, se puede aplicar (`applyPendingHours`): se pondera con la modalidad de la bolsa que lo recibe, sin nuevo redondeo.

Con el ticket abierto, la interfaz muestra el **consumo proyectado** con el mismo algoritmo (la misma función). **Trabajo fuera de vigencia** (decisión 2026-12-10): la pestaña Bolsas y el diálogo de cierre explican el tiempo real que una bolsa de la jerarquía no recibe por haberse hecho antes del inicio de su contrato o desde su vencimiento (`findCoverageDiversions`), que pasa a la siguiente bolsa, y advierten antes de cerrar lo que quedará pendiente sin bolsa; solo avisa, no cambia la asignación. Reabrir un ticket cerrado (con motivo) **no devuelve horas**: lo descontado queda **firme** en sus bolsas (decisión 2026-10-29). Al volver a cerrarlo se recalcula el total del ticket con su redondeo y se cobra solo lo que falte sobre lo ya descontado: el trabajo anterior vuelve a ocupar lo firme, lo nuevo va a la jerarquía (también al saldo que le quede a una bolsa firme activa) y nunca se cobra más que si se hubiera cerrado una sola vez. El pendiente sin bolsa no aplicado se descarta y se recalcula; el aplicado ya es un consumo firme. Las reaperturas anteriores a esta decisión dejaron `REVERSO` en el libro y siguen valiendo. El cierre exige que no haya contadores activos ni pausados. Cierran y reabren el coordinador o el gerente de un área del ticket y el GG; el encargado lo deja en `RESUELTO`. **Cerrar es siempre de DIMA** (decisión 2026-12-09): ningún proceso cierra un ticket, tampoco si el cliente no responde su conformidad (§2.11); si aún la espera, el diálogo de cierre lo advierte sin bloquear. Crean tickets y asignan el encargado los mismos que cierran; el encargado ordena las bolsas y crea subtareas. Cada cambio de estado queda en `tickets.evento_estado` (inmutable). Iniciar el contador en un ticket `ASIGNADO` lo pasa a `EN_PROGRESO`. Los adjuntos (de cualquier tipo, hasta 20 MB cada uno; también varios desde el alta del ticket, decisión 2026-11-03) los suben quienes trabajan o gestionan el ticket y van a SharePoint (ADR-16); los quita quien los subió o quien cierra el ticket, mientras no esté cerrado.

**Tickets internos** (decisión 2026-12-12): el trabajo de DIMA para sí misma va en tickets de un **cliente interno**, la ficha de DIMA en el catálogo marcada «Cliente interno» (`core.cliente.es_interno`, a lo sumo uno por índice único). Un ticket es interno si su cliente lo es: no hay tipo en el ticket que pueda contradecirlo. La marca la pone o quita solo el administrador del sistema desde la ficha del cliente (`canMarkInternalCustomer`, `setCustomerInternal`, auditado); no se marca un cliente con cuenta del portal. Al cerrar un ticket interno su tiempo se registra como siempre, pero lo que no cabe en una bolsa (todo, porque nadie le vende horas) **no** va a `horas.pendiente_sin_bolsa` ni avisa (`isInternalCustomer`), y el detalle no lo advierte. El cliente interno nunca tiene cuenta del portal (§2.11).

**Programado para** (decisión 2026-12-31): fecha y hora opcionales de un trabajo coordinado con el cliente (`ticket.programado_para`, hora de La Paz, futura y dentro de un año), para que los días entre coordinarlo y hacerlo no cuenten como demora: el SLA (§2.7), la duración, la primera respuesta y los tiempos de resolución de los tableros (§6) cuentan desde ella (`toServiceStart`, `toResolutionStart`). Se pone al crear el ticket o después, y se cambia o quita en su detalle, solo en `NUEVO` o `ASIGNADO`, por quienes asignan el encargado (`canCloseTicket`; no el encargado, a quien ese SLA mide) **[CONFIRMAR]**; cada cambio se audita (`PROGRAMAR`, `setTicketSchedule`), recalcula el SLA y, con fecha nueva, vuelve a habilitar sus avisos. El encargado recibe un aviso de cada cambio que no hizo él (`TICKET_PROGRAMADO`, también como push) y el de su asignación dice la fecha; el cliente la ve en su portal, en la lista y en el detalle. No impide atenderlo antes: si se resuelve antes de su fecha, el SLA se cumple sin consumir reloj y la duración cuenta desde que se empezó a atender. No cambia las horas ni su descuento.

**Códigos** (decisión 2026-12-31): todo lleva un código que dice qué es y de qué año, con correlativo que vuelve a empezar cada año (el de su creación en La Paz): proyecto `PRY26-012`, ticket de un proyecto `PRY26-012-03` (numerado dentro de su proyecto), ticket sin proyecto `SOP26-0045`, solicitud de ticket `SOL26-0031` e incidente mayor `INC26-003`. Los asigna un trigger al insertar (`prisma/sql/tickets-codigo.sql`, `tickets.correlativo` con bloqueo de fila, nunca `MAX()+1`); no cambian ni se reutilizan, aunque el ticket se cancele. Los tickets anteriores a la decisión recibieron el suyo por orden de creación y conservan su número (`numero_anterior`), que la cabecera del ticket muestra como «antes #13» y las búsquedas también encuentran (`toTicketCodeWhere`); los textos ya escritos (libro de horas, avisos) lo siguen nombrando. `numero` queda solo como orden interno de creación.

**Plantillas de ticket** (decisión 2026-12-09): para los trabajos que se repiten, una plantilla de un área lleva nombre (único en el área), título sugerido, descripción guía, prioridad sugerida y una lista ordenada de subtareas (solo títulos, hasta 30; sin dependencias ni tiempos). Las crean, editan y dan de baja en Administración (`/admin/plantillas-ticket`) el coordinador y el gerente de su área, y el GG y el administrador del sistema todas (`canManageTicketTemplates`, `scopeTicketTemplateQuery`); se auditan. Al crear un ticket se elige una (opcional): agrega su área, fija la prioridad, llena título y descripción si están vacíos y, en la misma transacción del alta, crea sus subtareas sin asignar y en su orden; el encargado las asigna. Editar o dar de baja una plantilla no cambia los tickets ya creados (`tickets.plantilla`, `tickets.plantilla_subtarea`).

**Respuestas predefinidas** (decisión 2026-12-10): textos que se repiten al comentar un ticket, por área: nombre (único en el área, sin distinguir mayúsculas), texto (hasta 4000 caracteres) y si el comentario va al cliente por defecto (`tickets.respuesta_predefinida`). Las gestionan en Administración (`/admin/respuestas-predefinidas`) los mismos que las plantillas de ticket (`canManageCannedResponses`, `scopeCannedResponseQuery`); altas, ediciones, bajas y reactivaciones se auditan. El texto admite una lista cerrada de variables: `{{numero}}`, `{{titulo}}`, `{{cliente}}`, `{{encargado}}` («por asignar» sin encargado) y `{{estado}}` (su etiqueta en español); **nunca** horas, bolsas, montos ni costos (regla 12). Guardar un texto con otra variable se rechaza y dice cuáles valen (`findUnknownVariables`); al completar, lo que no sea una variable queda literal (`fillCannedResponse`, puro). En la pestaña Comentarios, quien comenta el ticket por dentro (`canUseCannedResponses`: nunca una cuenta del portal) elige una de las activas de las áreas del ticket (`scopeTicketCannedResponseQuery`); el servidor la entrega ya completada (`listTicketCannedResponses`), reemplaza el texto del comentario, editable antes de enviar, y marca su visibilidad por defecto. Editar o dar de baja una respuesta no cambia los comentarios ya escritos.

**Incidente mayor** (decisión 2026-12-10): cuando una misma falla afecta a varios clientes, un incidente (`tickets.incidente_mayor`, código `INC26-003`) agrupa sus tickets para comunicar y resolver en bloque. Lleva título, descripción pública (lo único que ven los clientes, con las actualizaciones), notas internas, tecnología opcional, áreas y prioridad; estado `ACTIVO | RESUELTO`. **No tiene cliente, bolsas, horas, tiempos ni SLA**: eso sigue en cada ticket. Un ticket es parte de a lo sumo un incidente (`ticket.incidente_mayor_id`). Lo crean, editan (solo activo), publican y resuelven quienes crean tickets en un área del incidente (`canManageMajorIncident`); lo ven quienes ven tickets, en sus áreas o por un ticket suyo (`scopeMajorIncidentQuery`). Enlaza un ticket abierto quien lo gestiona (`canLinkTicketToIncident`; uno de otro incidente se rechaza) y lo quita él o quien gestiona el incidente. «Crear tickets para clientes» abre por el alta de siempre un ticket por cliente elegido con el título, la descripción pública, las áreas y la prioridad del incidente, la ciudad, el SLA y el encargado opcional que se elijan, todo o nada. «Publicar actualización» la guarda inmutable (`incidente_mayor_actualizacion`), la replica como comentario **público** de quien publica en cada ticket enlazado abierto (por `addTicketComment`: cuenta como primera respuesta del encargado) y avisa a las cuentas del portal de esas empresas (evento `INCIDENTE_MAYOR`, también push). «Resolver incidente» exige un resumen, que va como comentario público a cada ticket abierto, y lleva a `RESUELTO` los elegibles por el cambio de estado de siempre (historial, SLA, ciclo de conformidad y avisos, §2.11), con el camino más corto de §8 (`planIncidentResolution`, pura); omite con su motivo los ya resueltos, cerrados, cancelados, sin encargado o que quien resuelve no gestiona, y el diálogo lo anticipa. **Nunca cierra un ticket**: cerrar sigue siendo de DIMA, uno por uno. Todo se audita sobre el incidente. Sin página pública de estado.

**Carga histórica** (decisión 2026-11-19): para la migración, quienes crean tickets cargan de golpe el trabajo previo a Kraken en `/tickets/carga-historica` (o desde un proyecto, con su cliente, proyecto y área ya puestos), una grilla como la del CV (pegar desde Excel, «Línea» para varias filas, «Aplicar a todas» en las columnas desplegables). Cada fila es un tramo (fecha, desde, hasta y ejecutor, por defecto el encargado; un «hasta» menor que el «desde» termina al día siguiente, como el registro manual, decisión 2026-12-18); las filas con la misma «Ref. anterior» son un ticket con la cabecera de la primera (apertura, título, cliente, ciudad, área, proyecto, prioridad, encargado, estado `ASIGNADO`, `EN_PROGRESO`, `RESUELTO` o `CERRADO`, bolsa y cierre). La validación es la misma en la grilla y en el servidor (`parseHistoricalRows`). Cada ticket se crea en su transacción con sus fechas reales (`es_historico`), sus tramos manuales a nombre del ejecutor (no tardíos) y su historial de estados; si va cerrado, se cierra con el algoritmo normal y **descuenta de su bolsa** (decisión del usuario). La referencia es única (`ref_anterior`): repetir la carga la omite. Los históricos no miden SLA ni envían avisos de asignación.

**Solicitudes de ticket** (decisión 2026-10-28): cualquier usuario, también sin rol (decisión 2026-11-03), pide un ticket en `/solicitudes` con asunto, descripción y el área que debe atenderlo (`tickets.solicitud`, código `SOL26-0031`). Avisa a los coordinadores y a los gerentes del área y, si no tiene ninguno activo, al GG (decisión 2026-10-29). La atienden quienes crean tickets de esa área: en `/tickets/solicitudes`, «Crear ticket» abre el alta prellenada (asunto, descripción, área y la ciudad del solicitante); cliente, ciudad, prioridad y encargado los decide quien atiende, y el área de la solicitud debe quedar entre las del ticket. O la descartan con motivo obligatorio. Mientras siga pendiente, quien la pidió la puede retirar (decisión 2026-10-29). **Adjuntos** (decisión 2026-12-08): quien la pide adjunta imágenes u otros archivos al enviarla (hasta 20 MB cada uno, en SharePoint bajo `solicitudes/{código}/`); son filas de `tickets.adjunto` con `solicitud_id` y sin ticket (`CHECK`: ticket o solicitud) y, al crear el ticket desde la solicitud, reciben su `ticket_id` en la misma transacción y quedan entre los adjuntos del ticket sin mover el archivo (`prepareRequestLink`). Solo quien la pidió adjunta, mientras esté pendiente (`uploadTicketRequestAttachment`); los descarga quien ve la solicitud (`scopeTicketRequestQuery`) o el ticket. `PENDIENTE → ATENDIDA` (enlazada a su ticket, en la misma transacción del alta) `| DESCARTADA | RETIRADA`. El solicitante sigue solo el estado (número, estado, encargado, fechas; nunca horas ni bolsas) y recibe un aviso en cada cambio de estado de su ticket.

### 2.7 SLA
- Catálogo de SLA por modalidad y prioridad (`/admin/sla`): tiempo de primera respuesta y de resolución. Valores confirmados por DIMA, iguales en 8x5 y 24x7: crítica 30 min / 4 h, alta 1 h / 8 h, media 4 h / 24 h, baja 8 h / 40 h. Sin política activa no se mide.
- **SLA propio de un cliente** (decisión 2026-12-12): una empresa puede tener su política por modalidad y prioridad (`sla_politica.cliente_id`), que reemplaza a la general solo en la combinación que define y mientras esté activa; en las demás rige la general (`resolveSlaPolicy`, pura, **[CONFIRMAR]**). Las generales las gestiona el administrador del sistema en `/admin/sla`, que lista las empresas con política propia; las de un cliente, el GG y los gerentes de área en la pestaña «SLA» de su ficha (`/clientes/[id]?pestana=sla`; `canManageGeneralSla`, `canManageCustomerSla`); el resto del personal la ve. Cada cambio se audita. El horario sigue siendo el de la ciudad del ticket. Un cambio de política llega a los tickets abiertos en su siguiente recálculo (`sla.evaluate`, cambio de estado o comentario); los resueltos, cerrados o cancelados conservan su medición.
- **Motivo del incumplimiento** (decisión 2026-12-12): en un SLA incumplido (primera respuesta o resolución), quien gestiona el ticket (`canRecordSlaBreachCause`: el encargado, el coordinador o el gerente de un área del ticket y el GG; nunca el portal) indica en el detalle el motivo de una lista fija **[CONFIRMAR]** (falta de personal, espera de un repuesto, depende del fabricante, demora del cliente sin pausar, prioridad mal asignada, escalamiento tardío, mayor complejidad, otra con nota obligatoria) y una nota opcional; lo cambia o lo quita cuando quiera, también con el ticket cerrado. Se guarda en la medición con quién y cuándo (`sla_medicion.causa_incumplimiento`; el recálculo no lo toca) y se audita (`MOTIVO_INCUMPLIMIENTO`). No bloquea el cierre ni cambia la medición. El tablero de operación muestra «Causas de incumplimiento» (`slaBreachCauses`): los incumplidos de los tickets resueltos en el periodo por motivo, con los que nadie explicó al final como «Sin motivo indicado».
- **SLA por vencer** (decisión 2026-12-12): el tablero de operación muestra arriba una foto de ahora, no del periodo, de los tickets abiertos (`NUEVO`, `ASIGNADO`, `EN_PROGRESO`, `EN_ESPERA_CLIENTE`) con el alcance y los filtros de área y ciudad del tablero: «Por vencer», los relojes en curso que ya consumieron `sla.alerta_pct`, del que vence antes al que vence después, y «Vencidos sin resolver», del más atrasado al menos (`toSlaWatchlist`, pura; `loadSlaWatchlist`); diez de cada lista con su total, enlazados al ticket, con su cliente y su encargado. Lee la caché de `sla.evaluate`, que se recalcula cada 5 minutos.
- **Uso de la espera del cliente** (decisión 2026-12-12): el tablero de operación muestra, de los tickets resueltos en el periodo que midieron SLA, qué parte de su vida (del primer estado a la resolución, en tiempo de calendario) pasaron en `EN_ESPERA_CLIENTE` y cuántas **pausas en riesgo** tuvieron: las que empezaron con el reloj de resolución ya en `sla.alerta_pct` o más, la señal de que la pausa se usó para no incumplir (`toCustomerWait`, pura, con el mismo `computeSla` cortado al pausar). En total, por encargado y por cliente, los de más pausas en riesgo primero (`summarizeCustomerWait`, `loadCustomerWait`), y en su hoja del Excel. Solo informa: no cambia la medición.
- **Informe mensual de SLA por cliente** (decisión 2026-12-12): en la pestaña «SLA» de la ficha del cliente, quien ve tickets (`canSeeTickets`) elige un mes y descarga un Excel para la reunión con el cliente (`GET /api/customers/[id]/sla-report.xlsx?mes=aaaa-mm`, `getCustomerSlaReport`, `customerSlaReportSheets`): «Resumen» con el cumplimiento de primera respuesta y de resolución del mes (`summarizeSlaReport`, pura: solo cuentan los cumplidos e incumplidos) y «Tickets» con los resueltos en el mes que quien descarga ve (`scopeTicketQuery`), cada SLA con su objetivo, transcurrido y estado, el motivo de un incumplimiento y los minutos en espera del cliente. Sin montos ni horas; la descarga se audita (`recordAccess`). Lo arma quien va a la reunión: el portal del cliente no lo descarga.
- 8x5: el reloj corre solo en horario de oficina. 24x7: corre siempre. La modalidad se elige al crear el ticket; con bolsas, es la de la bolsa de prioridad 1 y se actualiza al cambiar la jerarquía (confirmado por DIMA, 2026-10-28).
- Corre en `NUEVO`, `ASIGNADO` y `EN_PROGRESO` (en un ticket programado, nunca antes de su fecha, §2.6); se pausa en `EN_ESPERA_CLIENTE` y no corre con el ticket resuelto, cerrado o cancelado. Se recalcula siempre desde `tickets.evento_estado` (`computeSla`, pura); `sla_medicion` es su caché.
- Primera respuesta = primer paso a `EN_PROGRESO` o primer comentario público del encargado. Resolución = último paso a `RESUELTO`; si el cliente no está conforme, el reloj se reanuda desde lo acumulado. Resolver sin pasar por `EN_PROGRESO` también cumple la primera respuesta.
- Cumplimiento reportado por cliente, área, ingeniero y periodo. Alerta al encargado y a los coordinadores del área al 75% del SLA (parámetro `sla.alerta_pct`), una sola vez por medición. **Escalamiento** (decisión 2026-12-09): al consumir `sla.escalar_pct` **[CONFIRMAR]** (100 = al incumplir) sin cumplirlo, avisa una sola vez por medición a los gerentes de las áreas del ticket o, sin ninguno activo, al GG (`escalateSla`, `sla_medicion.escalado_en`, evento `SLA_ESCALADO`, también como push).

### 2.8 Inventario y POS interno
- **Almacenes** por ciudad (LP, SC, CB) más almacenes lógicos: `TRANSITO` y, opcionalmente, demostración o repuestos. Un solo físico activo por ciudad (ahí se reserva) y un solo `TRANSITO`; los gestiona el administrador del sistema en `/admin/almacenes`.
- **Productos**: el mismo catálogo que los CV. Serializados o no (`producto.serializado`): un serializado se mueve de a una unidad con su serial. Un código que no existe al registrar un ingreso crea el producto «por revisar» (`creado_desde_inventario`) para Administración.
- **Movimientos inmutables:** `INGRESO` (compra local, importación o inventario inicial, con PO), `SALIDA` (a una línea de CV, a un ticket abierto o a uso interno con motivo), `TRASPASO`, `AJUSTE` (requiere aprobación) y `DEVOLUCION` (de una salida previa, total o parcial). Cada movimiento afecta un solo almacén; cada línea guarda cantidad y valor con signo y el saldo tras ella (es el kardex). Una clave de idempotencia impide registrar dos veces el mismo comprobante.
- **Traspaso en dos pasos:** el origen envía (sale al promedio, solo lo disponible, y entra a `TRANSITO` con ese valor, que queda en la línea) y el destino recibe y confirma cantidades y seriales, en una o varias recepciones. Lo que no llega queda en `TRANSITO` como diferencia hasta que llega o se da de baja con un ajuste aprobado; se valoriza siempre contra lo que envió su línea, nunca contra el promedio de `TRANSITO` (decisión de 2026-10-21).
- **Reserva:** al aprobarse una versión, sus líneas `STOCK_DIMA` (con producto del catálogo) crean, ajustan, re-enlazan o liberan su reserva por linaje en el almacén físico de la ciudad del CV; el despacho la consume y una devolución la reabre. Si falta stock se reserva igual (el disponible queda negativo, «faltante») y se avisa a Almacén y al comercial; el editor lo advierte sin bloquear. Al aprobar nunca se lanza por inventario: sin almacén en la ciudad no se reserva y se avisa; si ya se despachó más de lo que pide la versión, se recorta y se avisa. Al enviar, una versión no baja de lo despachado. Lo reservado tiene su propio libro inmutable (`inv.reserva_movimiento`, regla 6). Un CV de saldo inicial no reserva.
- **Ajuste:** se pide (`MANUAL`, `CONTEO` o `TRASPASO`) y entra al libro solo al aprobarse, revalidado contra el stock del momento; lo decide el gerente del área de la solicitud, Administración o el GG, nunca quien lo pidió. Lo que entra vale al promedio vigente o, sin stock, al costo indicado.
- **Conteo físico:** completo (lo no contado es faltante) o parcial; se compara con la foto del sistema reconstruida desde el libro al empezar y pide un ajuste por el delta (en serializados, por seriales). Sin diferencias no pide nada: es la verificación del criterio de salida.
- **Kardex** por producto y almacén con saldo, costo y documento de origen. Costos y kardex solo para Almacén, Administración, GG y gerente de área; comercial e ingeniero consultan cantidades. Única excepción: quien edita el borrador de un CV y ve sus costos recibe el costo promedio de los productos de la ciudad del CV para proponerlo en sus líneas `STOCK_DIMA` (§2.1, decisión 2026-11-28; `getCvStockCosts`). Quien ve un ticket ve los materiales que se le despacharon (neto de devoluciones, con sus seriales y sin costos).
- **Trazabilidad de un serial** (`/inventario/seriales`, decisión 2026-11-05): para quien consulta inventario, el recorrido de cada unidad (ingreso con su PO, traspasos, salidas, devoluciones) y las líneas de CV que lo nombran con su vigencia; los movimientos con `scopeInvMovementQuery` o, si fueron a un ticket, con `scopeTicketQuery`; los CV con `scopeSalesLineQuery`; nunca costos.
- **POS interno:** almacén → tocar el mosaico del producto (uno con serial abre el selector de sus seriales) o escanear (lector que actúa como teclado o la cámara del equipo, también en traspasos y conteos; decisión 2026-11-04) → destino (CV, ticket, uso interno) → confirmar → comprobante PDF (sin costos). Quien solo tiene el rol Almacén entra directo al POS.
- Valoración: costo promedio ponderado por producto y almacén, llevado como cantidad + valor total (`NUMERIC(18,2)`); el promedio se deriva y la última unidad que sale se lleva el resto, sin centavos huérfanos (confirmado por DIMA, 2026-10-22).

### 2.9 Roles y permisos
Roles asignados por grupos de Entra ID, más **excepciones por usuario** gestionadas por el administrador: roles asignados a mano.

| Recurso | Comercial | Gerente de área | Gerente general | Ingeniero | Administración |
|---|---|---|---|---|---|
| CV: ver | Propios (vendedor o creador) | Con al menos una línea de su área | Todos | Solo cabecera y líneas de horas de los CV de sus tickets | Todos, en cualquier estado (decisión 2026-11-19) |
| CV: crear y editar borrador | Propios | Propios | Todos | No | Editar el contenido de todos, sin crear, enviar ni anular (decisión 2026-12-02) |
| CV: aprobar | No | Parte de su área | Sobre el umbral | No | No |
| CV: costos y margen | Propios | De todo el CV si tiene una línea de su área (decisión 2026-10-24) | Todos | **Nunca** | Todas las versiones (decisión 2026-11-19) |
| CV: exportar Excel | Propios | Su área | Todos | No | Todos |
| CV: datos posventa de la versión aprobada (§2.3) | Propios | Propios | Todos | No | Todos |
| CV: GROSS UP y RET DIMA en cualquier estado (§2.3) | Solo en su borrador | Con una línea de su área | Todos | No | Todos |
| CV: rango de activación en cualquier estado salvo anulado (§2.3) | Propios | Propios y con una línea de su área | Todos | No | Todos |
| CV: color de fila y seriales en cualquier estado salvo anulado (§2.3) | Propios | Propios y con una línea de su área | Todos | No | Todos |
| CV: N° de factura y cobro en cualquier estado salvo anulado (§2.3; los ve quien ve el CV) | No | No | Todos | No | Todos |
| CV: cabecera en cualquier estado, salvo los TC (§2.3) | No | Con una línea de su área | Todos | No | Todos |
| CV: ajustar el TC en cualquier estado salvo anulado (§2.3) | Solo en su borrador | Solo en su borrador | Solo en el borrador | No | Todos |
| CV: adjuntos (ver y descargar = quien ve costos; subir = además edita el CV o su cabecera; quitar = quien lo subió o Administración) | Propios | Con una línea de su área | Todos | **Nunca** | Todos |
| Tickets: ver | De clientes de sus CV | De su área | Todos | Asignados o con subtarea suya | No |
| Tickets: registrar tiempo | No | Su área | No | Sus subtareas y tickets a cargo | No |
| Tickets: crear y asignar encargado | No | Su área | Todos | No | No |
| Tickets: cerrar y reabrir | No | Su área | Todos | No | No |
| Solicitudes de ticket: crear, ver y retirar (pendientes) las propias (también sin rol) | Sí | Sí | Sí | Sí | Sí |
| Solicitudes de ticket: atender (crear el ticket o descartar) | No | Su área | Todas | No | No |
| Plantillas de ticket: crear, editar y dar de baja en Administración (también el coordinador de su área y el administrador del sistema, todas; §2.6) | No | Su área | Todas | No | No |
| Respuestas predefinidas: crear, editar y dar de baja en Administración (también el coordinador de su área y el administrador del sistema, todas; usarlas al comentar = quien comenta el ticket; §2.6) | No | Su área | Todas | Al comentar sus tickets | No |
| Incidente mayor: crear, editar, publicar, crear tickets y resolver (también el coordinador de su área; ver = quien ve tickets, en sus áreas; enlazar un ticket = quien lo gestiona; §2.6) | Ver los de sus áreas | Su área | Todos | Ver; enlazar sus tickets | No |
| Bolsas: ver saldo | De sus CV | De su área | Todas | De su área y de sus tickets | Todas |
| Bolsas: ajuste manual | No | Su área, con motivo | Todas, con motivo | No | No |
| Bolsas: cambiar el nombre (también el coordinador de su área, §2.4) | No | Su área | Todas | No | No |
| SLA propio de un cliente (§2.7; las políticas generales, solo el administrador del sistema) | Ver | Todos los clientes | Todos | Ver | Ver |
| SLA: indicar el motivo de un incumplimiento (también el coordinador de su área; §2.7) | No | Su área | Todos | Sus tickets a cargo | No |
| Inventario | Consulta de stock | Consulta + aprobar ajustes de su área | Todo | Consulta de stock | Todo |
| Tableros | Ventas propias | Ventas, operación, ingenieros e inventario de su área; metas de su área | Todo; todas las metas y la de la empresa | Operación y desempeño propios (sin montos) | Ventas aprobadas, inventario y metas (sin editarlas) |
| Documentación: ver, crear proyectos, editar cabecera y subir | Todos | Todos | Todos | Todos | Todos |
| Documentación: escribir y editar lecciones aprendidas | Todas | Todas | Todas | Todas | Todas |
| Documentación: enlazar un ticket con proyectos de su cliente y escribir su lección (resuelto o cerrado; §2.10) | No | Su área | Todos | Sus tickets a cargo o con subtarea suya | No |
| Documentación: enlazar un proyecto de tickets con proyectos de su cliente (también el coordinador de su área; §2.10) | No | Su área | Todos | No | No |
| Documentación: quitar un documento | Los que subió | Los que subió | Los que subió | Los que subió | Los que subió |

Cada preventa de una versión (puede haber varios, decisión 2026-12-07) ve sus costos y margen como los vendedores, sin editarla (decisión 2026-11-27; con ellos, el Excel y los adjuntos, que siguen a los costos). Desarrollo de Negocios ve como el GG y no decide (`seesEverything` en `src/server/authz/roles.ts`). Almacén opera inventario y POS y ve el tablero de inventario; el coordinador ve el operativo y el de ingenieros de su área. El coordinador gestiona los tickets de su área y, como el gerente de área, los cierra y reabre. **Clientes y contactos** (decisión 2026-11-06): crean y editan clientes y sus sucursales, y editan, dan de baja, transfieren, exportan y ven todos los contactos (personas con un puesto por cliente), el GG, los gerentes de área, Desarrollo de Negocios, Administración y el administrador del sistema (`canManageCustomers`, `canManageContacts`); el resto del personal con rol crea contactos (`canCreateContacts`; el alta suma sus áreas) y ve solo los asociados a sus áreas (`scopeContactQuery`); un contacto sin área lo ven solo quienes gestionan. Si al crear un contacto ya existe otro con el mismo correo o teléfono que quien crea no ve, se le avisa sin mostrar su nombre ni su cliente («no está asociado a tus áreas; pide a un gerente o a Administración que le agregue tu área») y puede crearlo igual; nunca por un nombre parecido (`hasHiddenContactMatch`, decisión 2026-11-30). **Contactos de proveedores** (decisión 2026-11-30): los proveedores tienen contactos como los clientes, en la misma tabla de puestos y con la misma persona (`persona_contacto`), sin sucursal; siguen las mismas reglas de visibilidad, duplicados, compartir y transferir, se ven en la libreta junto a los de clientes y en la ficha del proveedor (`/clientes/proveedores/[id]`); el CV y la documentación solo ofrecen contactos de clientes. **Grupos empresariales** (decisión 2026-11-16): clientes hermanos (Banco Bisa, Bisa Seguros, La Vitalicia) se agrupan para compartir contactos; los crean y asignan quienes gestionan clientes; el grupo **no da visibilidad**: los contactos de las demás empresas siguen pasando por `scopeContactQuery`. **Contactos compartidos** (decisión 2026-11-16): una persona puede ser contacto activo de varias empresas a la vez con una sola ficha. «Compartir» (quien crea contactos, solo un puesto que ve) abre en cada empresa elegida un puesto con su cargo, correo, teléfono, municipio, áreas y responsables (las del grupo vienen marcadas; cualquier cliente vale) y suma las áreas de quien comparte; al crear, el aviso de duplicados ofrece «También atiende aquí». Al editar, quien gestiona contactos lleva el correo y el teléfono a los otros puestos activos que marque (marcados si tenían los mismos datos). La ficha muestra los otros puestos de la persona solo si quien mira los ve. «Transferir» a un contacto compartido cierra también sus otros puestos activos (todos marcados; se desmarcan los que sigue atendiendo) con la misma fecha y motivo, y lo mismo al transferir desde el aviso de duplicados: si se cambia de empresa, deja todas. **Catálogos:** proveedores, rubros y productos los gestionan Administración y el administrador del sistema; áreas, ciudades, calendario, tecnologías, unidades, tipos de servicio, usuarios, parámetros y TC, solo el administrador del sistema. **Bolsas:** todo usuario con un rol asignado a un área (ingeniero, coordinador, preventa, gerente…) ve todas las bolsas de esa área, en cualquier estado y con su libro; ajustarlas o cerrarlas sigue siendo solo del gerente del área y del GG. El administrador del sistema gestiona usuarios, permisos y parámetros pero **no** ve montos por ese rol; también gestiona las fases de documentación, quita cualquier documento (2.10) y es el único que cambia el cliente de un CV (§2.3, `canChangeCvCustomer`). **Activos** (§2.12): todo usuario con rol ve sus activos y su historial, sin costos, pide activos y confirma lo que recibe; el gerente de área ve los activos de las personas de su área y aprueba sus solicitudes; `TI_ACTIVOS` ve y opera todos, sin costos de compra (decisión 2026-12-02); Administración y el GG ven todo con costos y solo Administración aprueba las bajas (decisión 2026-12-03); Desarrollo de Negocios ve como el GG sin decidir; lo que está en un almacén solo lo ven quienes ven todo (`scopeAssetQuery`, `canOperateAssets`, `canSeeAssetCosts`). **Cada fila de esta tabla es un test.**

### 2.10 Documentación por proyecto
Además del CV y del soporte, DIMA documenta sus proyectos por **fases**. No se profundiza como en CV o tickets: en cada fase se suben documentos y se escriben lecciones aprendidas.
- **Fases:** catálogo `doc.fase` con orden, que gestiona el administrador del sistema en `/admin/fases-documentacion` (crear, renombrar, ordenar, dar de baja). Sin carga inicial: hoy son 4 y las define DIMA. Una fase dada de baja no admite subidas; si tiene documentos, se siguen viendo.
- **Proyecto de documentación** (`doc.proyecto`, distinto de `tickets.proyecto`): nombre y una cabecera con cliente (catálogo), contacto (un contacto del cliente prellena nombre, correo y teléfono, que quedan editables; con varios, la principal y «Usar otro» para los demás, decisión 2026-12-01), tecnologías (catálogo, varias) y encargado (usuario). Sin montos, sin estado ni correlativo.
- **Documentos:** cada uno pertenece a un proyecto y a una fase; las fases son carpetas, el proyecto no «avanza» de fase. Hasta 20 MB, en SharePoint (ADR-16) bajo `documentacion/{cliente}/{proyecto}/{fase}/`, con nombres legibles para navegar la biblioteca; un nombre repetido en la misma fase (o en la misma carpeta) se guarda como `nombre (2).ext` y el `FileStore` nunca pisa un archivo. Renombrar un proyecto o una fase no mueve lo ya subido (el enlace es el id del elemento).
- **Lecciones aprendidas:** n por fase, escritas en el editor de Kraken (Tiptap) y guardadas como un `.txt` más de la carpeta de la fase (`doc.documento` con `tipo = LECCION` y título), con el texto en Markdown (UTF-8 con BOM) y el nombre `Lección aprendida - {título}.txt`. Cualquier usuario con rol las edita: editar reemplaza el contenido del mismo archivo (`FileStore.replace`, SharePoint conserva la versión anterior) y se rechaza si otra persona la guardó desde que se abrió (versión = hash). El título no cambia después de crearla. Se quitan como un documento.
- **Desde un ticket** (decisión 2026-12-09): quien trabaja o gestiona un ticket lo enlaza con uno o varios proyectos de documentación **de su cliente** (`tickets.ticket_documentacion`, `canLinkTicketDocs`; enlazar y quitar se auditan sobre el ticket) y, con el ticket `RESUELTO` o `CERRADO`, escribe una lección aprendida en una fase de un proyecto enlazado (`createTicketLesson`, `canWriteTicketLesson`). La lección guarda su ticket (`doc.documento.ticket_id`): el ticket lista sus lecciones y la lección muestra su ticket, como enlace solo a quien lo ve. Quitar el enlace no toca las lecciones ya escritas. Sin borrador ni publicación ni visibilidad para el cliente. **Lecciones relacionadas** (decisión 2026-12-10): la pestaña Documentación del ticket muestra hasta 5 lecciones de cualquier proyecto que el usuario ve (`scopeDocProjectQuery`), sin las escritas desde el mismo ticket, ordenadas por cercanía con `rankRelatedLessons` (pura, sin IA ni dependencias): palabras del título de la lección (sin tildes ni palabras vacías) contra las del título del ticket (pesan más) y su descripción, más las tecnologías del proyecto que el ticket nombra; el mismo cliente suma solo si ya hay texto en común, y bajo un puntaje mínimo no se muestra nada. Solo se compara el título (el texto vive en SharePoint) de las 500 lecciones más recientes, en memoria y no con `tsvector`, porque el volumen es chico.
- **Desde un proyecto de tickets** (decisión 2026-12-10): quien crea sus tickets (coordinador o gerente de un área del proyecto, el GG) enlaza el proyecto de tickets con proyectos de documentación de su cliente (`tickets.proyecto_documentacion`, `canLinkProjectDocs`; se audita sobre el proyecto). Sus tickets **heredan** el enlace sin copiarlo (`linkedToTicket`): lo ven en su pestaña Documentación como «Desde el proyecto …», sin quitarlo desde ahí, y escriben su lección en él; además pueden enlazar otros por su cuenta. Quitar el enlace del proyecto no toca las lecciones ya escritas.
- **Permisos:** la información es pública dentro de DIMA. Todo usuario con al menos un rol ve, crea proyectos, edita la cabecera, sube y escribe o edita lecciones aprendidas; quitar un documento es de quien lo subió o del administrador del sistema. Los listados pasan igual por `scopeDocProjectQuery` (regla 7). Crear, editar, subir, editar una lección, quitar y los cambios de fases se auditan.

### 2.11 Portal de clientes (decisión 2026-11-03)
Una empresa cliente sigue en Kraken los tickets que DIMA le atiende. Sustituye a «portal de clientes» como fuera de alcance.
- **Cuenta por empresa, no por persona:** rol `CLIENTE` y `core.usuario_perfil.cliente_id`; nunca la del cliente interno (§2.6, decisión 2026-12-12). La crea el administrador del sistema con correo y contraseña (12+ caracteres), sin invitación ni correo, en la pestaña «Cuentas de clientes» de `/admin/usuarios` (`?vista=clientes`; el personal va en «Cuentas DIMA», decisión 2026-12-07); la desactiva o le cambia la contraseña cuando haga falta. Entra con contraseña por `/api/auth` desde «¿Eres cliente de DIMA?» del login (`/login?acceso=cliente` lo abre desplegado, para el enlace que DIMA le envía; decisión 2026-12-08) (límite de intentos, sesión de 12 h). **Cambio de contraseña** (decisión 2026-12-07): la cuenta cambia la suya en `/cuenta/contrasena` (la llave junto a su nombre) con la actual, la nueva (12+) y su confirmación; cierra sus otras sesiones y se audita sin la contraseña (`changeOwnPassword`). Mientras tenga una contraseña que fijó el administrador (al crearla o al cambiársela, `debe_cambiar_contrasena`), todo `/cliente` la lleva a cambiarla. Sin «olvidé mi contraseña»: la restablece el administrador.
- **Aislamiento:** la sesión de una cuenta `CLIENTE` trae solo ese rol (cualquier otro se descarta) y su empresa; sin empresa activa no entra. Nunca ve CV, costos, montos, inventario, documentación, solicitudes internas, comentarios internos, registros de tiempo ni a otros clientes. Todo listado del portal pasa por su `scope*Query` (regla 7).
- **Endurecimiento** (auditoría y prueba de penetración del portal, 2026-12-08): Better Auth expone por HTTP solo el inicio y el cierre de sesión, el callback de Microsoft y la sesión (`disabledPaths` en `src/server/auth.ts`: nadie se renombra, vincula cuentas, lee tokens o sesiones ni cambia la contraseña sin auditoría); un correo con 10 intentos fallidos en 15 min no entra con contraseña desde ninguna IP mientras sigan (`isSignInLocked`, **[CONFIRMAR]** umbral y ventana; responde como el límite por IP y no revela si la cuenta existe); una cuenta `CLIENTE` nunca gestiona un ticket ni registra tiempo aunque la base la tenga como encargada; `/ayuda` le muestra solo su manual. **Cierre por inactividad** (decisión 2026-12-10): las cuentas con contraseña (las del portal y la de emergencia) cierran la sesión tras `auth.inactividad_min` **[CONFIRMAR]** minutos sin actividad (60, holgado para no cerrar la sesión a quien hizo una pausa), con el aviso «¿Sigues ahí?» el último minuto; la actividad se comparte entre las pestañas del navegador (`IdleSignOut`, `toIdleState`) y el login dice el motivo. Protege la pantalla desatendida: la sesión del servidor sigue con sus 12 h fijas. El personal que entra con Entra no se ve afectado. `tests/authz/customer-deny-matrix.test.ts` exige que toda `can*` niegue al cliente, salvo las del portal, aunque el recurso diga que es suyo: una `can*` nueva que lo olvide rompe el CI. **Segundo factor** (decisión 2026-12-08): la cuenta pide en cada inicio de sesión el código de su app autenticadora (o uno de respaldo); la primera vez lo registra en `/doble-factor` (QR con `uqr`, clave y códigos de respaldo) y, hasta entonces, no ve nada. **Hasta 5 dispositivos** por cuenta (decisión 2026-12-08; `auth.dispositivo_doble_factor`, `MAX_TWO_FACTOR_DEVICES`): cada uno con su nombre y su propia clave cifrada, que se confirma con su primer código; se suman y quitan en «Mi seguridad» (`/cuenta/seguridad`, el escudo junto al nombre; `managesOwnSecondFactor`) con la contraseña y, para sumar, un código de uno ya registrado; los códigos de respaldo salen solo con el primero. La cuenta nunca quita su último dispositivo; el administrador del sistema ve los de cada cuenta de cliente en su ficha y quita cualquiera (el último equivale a restablecer). Altas y bajas se auditan (`AGREGAR_DISPOSITIVO`, `QUITAR_DISPOSITIVO`). **Navegador de confianza** (decisión 2026-12-08): al verificar el código con un dispositivo, una cuenta del portal puede marcar «No pedir el código en este navegador por 30 días»; ahí la contraseña se sigue pidiendo y el código no (cookie firmada `trust_device` del plugin `twoFactor`, que la renueva en cada ingreso; `TRUST_DEVICE_DAYS`, `trusted-browsers.ts`). Ese ingreso se audita como `CONTRASENA_CONFIANZA`. Nunca con un código de respaldo ni para la cuenta de emergencia (si llegara con una cookie así, se rechaza y se borra). Se olvidan todos al cambiar la contraseña, quitar un dispositivo o restablecer el segundo factor, y con «Dejar de confiar en todos» en «Mi seguridad» (`forgetTrustedBrowsers`, `OLVIDAR_NAVEGADORES`). El código se verifica en `/two-factor/verify-device` (`verifyDevicePlugin`) contra todos los dispositivos, una sola vez por dispositivo y paso de 30 s, con el mismo límite de intentos y bloqueo del plugin. Quitar el último solo lo hace el restablecimiento (`clearSecondFactor`). No se apaga ni se regenera por HTTP; la cuenta de emergencia lo restablece con `pnpm db:seed:admin` y la de un cliente, el administrador del sistema desde su ficha en `/admin/usuarios` (borra el secreto y cierra sus sesiones; se audita en `EDITAR_CUENTA_CLIENTE`). Cada código fallido se audita (`DOBLE_FACTOR_FALLIDO`) y Better Auth bloquea la cuenta 15 min tras 10 seguidos.
- **Adjuntos internos** (decisión 2026-12-08): como los comentarios, lo que sube DIMA a un ticket nace interno (`tickets.adjunto.es_publico = false`) y el cliente no lo ve ni lo descarga hasta que quien trabaja o gestiona el ticket lo marca «Visible para el cliente», al subirlo o después (`canShareTicketAttachment`, `setTicketAttachmentVisibility`, auditado como `CAMBIAR_VISIBILIDAD`); lo que sube el cliente, también en su solicitud, es siempre visible. Los adjuntos anteriores a la decisión quedaron visibles.
- **Incidente mayor** (decisión 2026-12-10): si un ticket de su empresa es parte de un incidente mayor activo (§2.6), su Inicio muestra arriba el aviso con el título público, la última actualización con su hora y enlaces a sus tickets afectados (`listCustomerIncidentNotices`, con `scopeCustomerTicketQuery`); nunca las notas internas ni las otras empresas afectadas. Cada actualización le llega también como aviso (`INCIDENTE_MAYOR`) y como comentario público en sus tickets.
- **Siempre ve:** Inicio con un resumen de sus tickets (y «Tu servicio» del mes, decisión 2026-12-12: tickets abiertos en el mes, % resuelto, tiempos promedio de primera respuesta y de resolución y % de cumplimiento de cada SLA de los resueltos en el mes, con las mismas definiciones del tablero de operación y del informe mensual, `summarizeTicketFlow` y `summarizeSlaReport`; el mes va en `?mes=aaaa-mm`, sin meses futuros; nunca los motivos de incumplimiento, la espera del cliente ni la lista de por vencer, que son internos; `getCustomerServiceSummary`) y Tickets: los de su empresa con número, título, estado, prioridad, encargado, fechas (también la programada, §2.6), SLA, comentarios públicos, los adjuntos visibles para el cliente y, al cerrarse, las horas descontadas.
- **Conformidad** (decisión 2026-11-05, siempre disponible): con el ticket `RESUELTO`, el cliente responde si quedó conforme. Conforme lleva una nota de 1 a 5, queda registrado y avisa al encargado (o a los coordinadores); el cierre sigue siendo interno. No conforme exige el motivo, que queda como comentario público, y vuelve el ticket a `EN_PROGRESO` (el SLA se reanuda, §2.7). Una respuesta por cada paso a `RESUELTO` (`tickets.conformidad`, inmutable, con CHECK de nota o comentario). La satisfacción (promedio de notas y % conforme) se ve en los tableros de operación y de ingenieros. **Plazo y cierre** (decisión 2026-12-09): **cerrar es siempre de DIMA**; el cliente solo marca su conformidad y ningún proceso cierra un ticket. Cada paso a `RESUELTO` de un ticket no histórico de una empresa con cuenta del portal activa abre el ciclo (`ticket.conformidad = PENDIENTE`) y avisa a esas cuentas con el plazo: `tickets.conformidad_plazo_dias` **[CONFIRMAR]** días hábiles (3; días con franjas en el horario de la ciudad del ticket y sin feriado, `addBusinessDays`). Con el ticket resuelto responde siempre; el Inicio del portal lista «Esperan tu respuesta». Tras el cierre puede calificar hasta el mismo plazo contado desde el cierre (`conformityWindow`); ahí un «no conforme» deja su motivo público, **no reabre** y avisa al encargado y a quienes cierran (coordinadores del área; si no hay, gerentes del área; si no, el GG), que deciden si reabrirlo con su motivo. A quien pidió el ticket desde el portal la resolución le llega con este aviso, no con el de su solicitud. Vencido el plazo sin respuesta, el job `tickets.conformity-overdue` lo pasa a `SIN_RESPUESTA` y avisa una vez a quienes cierran; la lista de tickets filtra «Listos para cerrar» (resueltos conformes o sin respuesta), «Esperan conformidad» y «Cliente no conforme» (`?conformidad=`), y la tarjeta, la fila y la cabecera muestran el punto del ciclo. Con el ticket aún resuelto, una respuesta tardía sigue valiendo.
- **Configurable por empresa** (`core.cliente`: `portal_ve_bolsas`, `portal_pide_trabajo`, `portal_comenta`, apagadas por defecto): ver sus bolsas de horas (saldo, consumo, vencimiento); pedir trabajo (una solicitud con su empresa ya puesta que DIMA convierte en ticket); comentar (siempre público) y adjuntar en sus tickets; cada comentario o adjunto avisa al encargado o, sin encargado, a los coordinadores de las áreas del ticket.

### 2.12 Inventario de activos (decisión 2026-12-02; F9)
Equipos de uso interno que DIMA entrega a su personal (laptops, desktops, monitores, teléfonos, periféricos). Es un módulo aparte de `inv` (§2.8): no hay stock valorizado ni kardex de venta; cada activo es una unidad única con su historial.
- **Almacenes de activos** (`activos.almacen`): uno `GENERAL` activo por ciudad (LP, SC, CB), un `TRANSITO` y, opcionalmente, `REPARACION` (servicio técnico). Los gestiona el administrador del sistema; son distintos de `inv.almacen`.
- **Activo:** etiqueta `DIMA-{nnnnn}`, un correlativo único de la empresa sin la ciudad, porque el equipo cambia de ciudad y su etiqueta no (decisión 2026-12-03; `activos.correlativo_etiqueta` con bloqueo de fila, nunca `MAX()+1`). TI corrige la etiqueta de un activo para que coincida con la física (decisión 2026-12-04): `DIMA-00123` o solo el número, con motivo; queda como `CAMBIO_ETIQUETA` con la anterior y la nueva (`changeAssetTag`), una etiqueta que tiene o tuvo otro equipo no se acepta (nunca se reutiliza) y el correlativo de las altas salta las tomadas; la etiqueta física lleva el mismo valor en código de barras o QR, categoría (catálogo), marca (del catálogo de tecnologías `core.tecnologia`, como las piezas; si falta, la agrega el administrador del sistema; la carga desde Excel la busca por nombre y rechaza la fila si no existe; decisión 2026-12-04), modelo, serial del fabricante, capacidad en GB enteros si su categoría la lleva (`lleva_capacidad`, que TI marca en el catálogo; de inicio, memoria USB y disco externo; decisión 2026-12-04), fecha y costo de compra (`NUMERIC(18,2)`, dato de costo) y garantía. Está siempre en **un solo lugar**: un almacén **o** una persona (custodio, `core.usuario_perfil`), con `CHECK`. Estados en §8.
- **Registro con el script** (decisión 2026-12-05): para laptops y desktops, TI ejecuta en el equipo `registrar-equipo.ps1` (en `public/scripts/`; se descarga sin sesión porque el equipo que se registra no la tiene). Se distribuye como `/scripts/registrar-equipo.cmd` (`buildDeviceScriptLauncher`): un solo archivo de doble clic que lleva el `.ps1` adentro, lo escribe en `%TEMP%` y lo corre con `-ExecutionPolicy Bypass`, porque con la política sin definir «Ejecutar con PowerShell» no arranca en todos los equipos (decisión 2026-12-08); el `.ps1` sigue en `/scripts/registrar-equipo.ps1`. Corre en Windows PowerShell 5.1 y 7 con `-ExecutionPolicy Bypass` (va en UTF-8 con BOM), dentro o fuera del dominio, sin red ni credenciales; pide elevación para leer el serial de la batería y BitLocker. Muestra los datos del equipo, la ficha de TI y las piezas en un QR (JSON `kraken-equipo` v1, nivel L, con el codificador incluido) y «Copiar datos». En Nuevo activo, «Leer QR» o «Pegar datos» llenan el alta (`parseDeviceScan`, `toDeviceDraft`, `toAssetFormValues`): el script manda lecturas crudas y Kraken decide capacidades, tipo de equipo, relleno y marca (por nombre, código JEDEC o prefijo del modelo, `findBrandId`); la marca que no está en el catálogo queda marcada para elegirla a mano y el cargador no se detecta. **Un serial de fabricante no se registra dos veces** mientras su activo no esté en `BAJA` (`assertSerialFree`, también en la carga desde Excel); leer un equipo ya registrado ofrece abrir su ficha en vez de llenar el alta (`findAssetBySerial`).
- **Ingreso con escáner** (decisión 2026-12-28; `/activos/ingreso`): para equipos iguales sin ranuras (monitores, audífonos, celulares), TI llena una vez ciudad, categoría, marca, modelo, compra y garantía y escanea el serial de cada uno, con lector o cámara; «Otro modelo» suma otro lote. Un serial repetido o ya registrado se avisa al leerlo. `registerAssetIntake` da de alta hasta 50 en una transacción, todos o ninguno, cada uno con su etiqueta. Los almacenes de activos siguen aparte de los de `inv`.
- **Ficha de TI** (categorías con `lleva_ficha_ti`): nombre del equipo, sistema operativo y versión, en dominio (sí/no) y dominio, cifrado de disco, antivirus y notas. Se cargan a mano en v1; cada cambio es un movimiento `CAMBIO_FICHA` con el antes y el después.
- **Componentes** (`activos.componente`): piezas con identidad (tipo del catálogo `tipo_componente`: CPU, RAM, DISCO, BATERIA, CARGADOR…; marca del catálogo de tecnologías, modelo, capacidad en GB enteros para RAM y disco, serial). Están **instaladas en un activo** o **sueltas en un almacén** (`CHECK`). Cada categoría con `lleva_componentes` define sus **ranuras** (máximo por tipo: una laptop, 1 CPU, 2 RAM, 2 discos, 1 batería). La configuración de un equipo («i5-1135G7 · 16 GB · Disco 256 GB») se deriva de sus componentes instalados (`toConfigurationSummary`), nunca se escribe.
- **Operación de taller** (intercambio de piezas): TI mueve varias piezas entre equipos y almacenes en **una sola operación y transacción**, con motivo y sin aprobación. Se valida entera antes de guardar (`validateWorkshopOperation`: ninguna ranura excedida, cada pieza está donde se dice, ningún equipo en `BAJA`); si una parte falla no se guarda nada. Se avisa a los custodios de los equipos tocados. Caso ACTIVOS-01 (§15.6).
- **Libro inmutable** (`activos.movimiento`, regla 6): `ALTA`, `ASIGNACION`, `DEVOLUCION`, `TRASPASO_ENVIO`, `TRASPASO_RECEPCION`, `INSTALACION`, `RETIRO`, `CAMBIO_FICHA`, `CAMBIO_CONDICION`, `CAMBIO_ETIQUETA`, `REPARACION`, `BAJA`, cada uno con desde → hacia (almacén, persona o activo), actor, motivo y su `activos.operacion`. La ubicación y el estado del activo o la pieza son una caché que cambia solo junto con su movimiento, en la misma transacción. El historial, la línea de tiempo del equipo y el recorrido de una pieza se derivan del libro (`buildTrajectory`: los tramos de dónde estuvo un equipo o una pieza).
- **Asignar y devolver:** TI asigna desde un almacén a una persona (por defecto el almacén de la ciudad de su perfil) y genera el **acta de entrega PDF** (pdf-lib, sin costos). La persona confirma la recepción con «Lo recibí» en la ficha del equipo (`recepcion_confirmada_en`; un clic basta, decisión 2026-12-03); hasta entonces figura como pendiente. Pasar un equipo de una persona a otra es una devolución y una asignación en una sola operación de TI.
- **Solicitudes** (`activos.solicitud`, numerada): cualquier usuario con rol pide un activo nuevo, un reemplazo o una devolución, para sí o (el gerente) para alguien de su área. La aprueba o rechaza (con motivo) el gerente de un área del beneficiario o el GG, nunca el propio beneficiario (`canDecideAssetRequest`); aprobada, TI la atiende asignando un activo (`ATENDIDA`, enlazada a la asignación en la misma transacción). Quien la pidió la retira mientras esté pendiente. Cada cambio avisa al solicitante.
- **Traspaso entre almacenes:** en dos pasos como en §2.8 (envío a `TRANSITO`, recepción en destino), por activo y por pieza suelta; solo sale lo que está en el origen (`sendAssetTransfer`, `receiveAssetTransfer`).
- **Baja:** la pide TI con motivo y la aprueba solo Administración (decisión 2026-12-03); antes, las piezas que se rescatan pasan a un almacén con una operación de taller. Un activo en `BAJA` no se reabre.
- **Condición** (decisión 2026-12-04): estado físico de un activo con etiqueta o de una pieza, aparte de su ubicación: `BUENO` (por defecto), `DANO_LEVE`, `DANO_MODERADO`, `DANO_GRAVE` o `INOPERATIVO`. «Inactivo» no es una condición: lo dice la ubicación (en almacén). La cambia TI con motivo obligatorio; cada cambio es un `CAMBIO_CONDICION` con el antes y el después (`changeAssetCondition`). Un equipo `INOPERATIVO` no se entrega; uno con `DANO_GRAVE` se entrega con advertencia (`canDeliverCondition`). Un activo o pieza en `BAJA` ya no cambia. Los accesorios por cantidad no llevan condición: uno dañado se da de baja por cantidad.
- **Accesorios por cantidad** (decisión 2026-12-02): las categorías con seguimiento `CANTIDAD` (cables HDMI, USB y de red, fuentes de poder, mouse, teclado) no llevan etiqueta; la memoria USB y el disco externo van por unidad, con etiqueta, porque guardan datos de la empresa (decisión 2026-12-04); se llevan como existencia por almacén o por persona (`activos.existencia`, nunca negativa) y cada entrega, devolución o traspaso es un movimiento por cantidad en el mismo libro.
- **Sincronización con Intune y Entra** (decisión 2026-12-03; DIMA tiene E5, no todos los equipos están inscritos y el dominio es híbrido): el job `assets.sync-devices` lee de Graph los equipos de Intune y los de Entra y actualiza la ficha de TI de cada activo enlazado. El enlace se hace una vez y se guarda el id (`intune_id`, `entra_device_id`); desde ahí se sigue por id, aunque el equipo cambie de nombre. Orden: el id guardado; Intune por serial (sin separadores, sin seriales de relleno); y, solo para lo que no está en Intune, Entra por nombre del equipo (único en DIMA), ignorando los solo registrados y los sin uso en 90 días; con dos objetos del mismo nombre se toma el más reciente, salvo que ambos se usaran en los últimos 30 días (`matchDevices`). Lo que no enlaza queda en `activos.dispositivo_sin_enlazar` y TI lo enlaza a mano (la lista se busca por nombre, serial o usuario y se filtra por fuente y motivo). El nombre del equipo que trae el directorio es el título del activo en el listado y en su ficha (decisión 2026-12-04). Intune no identifica piezas (no da el modelo del procesador ni los módulos o discos con su serial): solo da fabricante, modelo y los totales de RAM y almacenamiento; se guardan como lectura del directorio (sin `CAMBIO_FICHA`) y la ficha los compara con las piezas registradas (`compareReportedHardware`): una diferencia, en ámbar, delata un cambio de piezas sin registrar. Windows 11 llega como «Windows» con versión `10.0.x`: desde la compilación 22000 se muestra como Windows 11 (`toOsName`; Graph no trae la versión comercial como 26H2) (decisión 2026-12-04). La ficha dice su fuente (`MANUAL`, `INTUNE`, `ENTRA`) y la hora de lectura; lo que trae el directorio (nombre, sistema operativo y versión, en dominio = unión híbrida, cifrado y antivirus solo desde Intune, cumplimiento y última conexión) es de solo lectura, el resto sigue manual. **Antivirus** (decisión 2026-12-04: en DIMA todos usan Microsoft Defender): Intune reporta el estado de Defender (`windowsProtectionState`, en la misma llamada que la RAM, sin permiso nuevo ni Defender for Endpoint); con él, el antivirus de la ficha es «Microsoft Defender Antivirus» y su semáforo (`toDefenderHealth`): rojo con la protección o el tiempo real apagados o una amenaza activa, ámbar con una acción pendiente o las firmas o el análisis atrasados, verde activo y al día; el tablero cuenta los equipos con problemas. Un equipo que no lo reporta conserva lo que había. Cada cambio es un `CAMBIO_FICHA` de una operación sin actor (`diffItProfile`). El custodio nunca cambia solo: si el usuario principal de Intune no es el custodio, se avisa a TI. Sin el registro de app el job no corre.
- **Garantías por vencer** (decisión 2026-12-10): el job `assets.warranty-notify` avisa a `TI_ACTIVOS` (bandeja y correo, sin push) los activos que no están en `BAJA` cuya garantía vence dentro de los días de `activos.aviso_garantia_dias` **[CONFIRMAR]** (60 y 15): un solo aviso por persona y pasada con la etiqueta, el modelo, quién lo tiene y la fecha, nunca el costo. Como las renovaciones, se avisa el umbral más cercano ya cruzado y se dan por avisados los mayores (`dueWarrantyNotices`); una garantía ya vencida no se avisa. `activos.aviso_garantia` lo registra por activo, umbral y fecha de fin: extender la garantía vuelve a avisarla. Sin nadie activo en TI no se marca nada.
- **Fuera de v1:** Defender for Endpoint (riesgo, vulnerabilidades, sensor); depreciación contable.

---

## 3. Arquitectura

Monolito modular en Next.js, en dos nodos detrás de HAProxy, con un worker pg-boss y un clúster PostgreSQL con Patroni. Son 40 usuarios: la redundancia existe para no perder datos ni servicio, no por carga.

```
Usuarios ─HTTPS→ FortiGate/Radware (WAF + TLS) → IP virtual (keepalived)
  → [app-01, app-02]: HAProxy → Next.js x2 · Worker pg-boss x2
      → HAProxy de BD → Primario Postgres ─síncrona→ Réplica · → Réplica   (Patroni + etcd)
         Primario ─WAL continuo→ pgBackRest (ops-01) → NAS + Azure Blob inmutable
  Next.js → Entra ID (OIDC) · SharePoint por Graph (adjuntos)
  Worker  → Microsoft Graph (sendMail) · API BCB de CUCU (TC)
```

### ADRs
| # | Decisión | Por qué |
|---|---|---|
| ADR-01 | Monolito modular Next.js (App Router), un repositorio, módulos con fronteras explícitas. | Equipo pequeño; los microservicios no aportan. |
| ADR-02 | Un esquema Postgres por dominio (`core`, `cv`, `horas`, `tickets`, `inv`, `activos`, `fx`, `notif`, `audit`, `auth`) con Prisma `multiSchema`. | Orden, permisos y respaldos selectivos. Prisma es el único dueño del esquema. |
| ADR-03 | Libros mayores inmutables (`horas.movimiento`, `inv.movimiento`). El saldo es una caché actualizada en la misma transacción con `SELECT … FOR UPDATE`; `CHECK (saldo >= 0)` como última red. | Auditoría, correcciones sin borrar, sin sobregiros concurrentes. |
| ADR-04 | Decimales exactos (`NUMERIC`) y `Prisma.Decimal` en TS. | Sin errores de coma flotante. |
| ADR-05 | Better Auth + Microsoft Entra ID (OIDC, inquilino único). Sesiones en BD. Grupos de Entra → roles. Email/contraseña solo para la cuenta de emergencia `ADMIN_SISTEMA` y las cuentas `CLIENTE` del portal, que crea el administrador con su contraseña (§2.11; sin registro público; el login va por `/api/auth`, no por Server Action, para que aplique el límite de intentos). Esas cuentas llevan **segundo factor TOTP obligatorio** (plugin `twoFactor`, decisión 2026-12-08): sin registrarlo no tienen usuario de sesión (`requiresSecondFactorSetup`) y todo las lleva a `/doble-factor`; el código se pide en cada inicio de sesión salvo en un navegador de confianza de una cuenta `CLIENTE` (30 días, solo el código; la de emergencia lo pide siempre); 10 códigos de respaldo de un solo uso. Hasta 5 dispositivos con su propia clave (`auth.dispositivo_doble_factor`): el TOTP lo verifica `verifyDevicePlugin` (`/two-factor/verify-device`), no `/two-factor/verify-totp`, que queda deshabilitado con `/two-factor/enable`. | SSO, MFA y acceso condicional heredados; dar de baja en Entra corta el acceso. |
| ADR-06 | Authz centralizada en `src/server/authz`: funciones propias `can*` y `scope*Query(user)`, sin CASL. Una excepción por usuario es un rol asignado a mano, aparte de los de sus grupos de Entra. | Reglas de 2.9 en un solo lugar, testeables. CASL no aportaba sobre funciones simples (YAGNI). |
| ADR-07 | Jobs con pg-boss en un proceso worker separado (`src/worker`, registro en `job-registry.ts`). Su esquema `pgboss` queda fuera de Prisma y en producción se crea con el usuario de migraciones antes del primer arranque. | Sin Redis; los jobs sobreviven a reinicios; sin doble ejecución. |
| ADR-08 | Correo con Microsoft Graph `sendMail` (app-only) desde un buzón de servicio, limitado con RBAC para aplicaciones de Exchange. **Outbox**: la action escribe en `notif.salida` dentro de su transacción y el worker envía con reintentos. | Sin SMTP propio; ningún correo se pierde ni se envía por una transacción revertida. |
| ADR-09 | TC desacoplado: job a las 00:15 + reintentos cada hora → `fx.tipo_cambio`. Cada versión guarda TC de costo, TC de venta y TC oficial. | La API puede fallar; los CV históricos no cambian. |
| ADR-10 | Lógica de dominio pura en `src/domain` (precio, calendario, ponderación, asignación, SLA, costo promedio). | Las reglas delicadas se prueban sin BD. |
| ADR-11 | Versionado de CV por copia (cada versión con sus líneas). Un trigger bloquea cambios en versiones que no estén en `BORRADOR`, salvo los datos posventa de la `APROBADA`, GROSS UP, RET DIMA, el rango de activación, el color de fila, los seriales y la facturación, la cabecera y el TC que ajusta Administración (§2.3). | Comparador trivial; lo aprobado no cambia ni por error. |
| ADR-12 | Exportación con ExcelJS sobre la plantilla oficial `PA-PR-03-RE-01` en `templates/`, escribiendo fórmulas. | El formato que DIMA ya usa; archivo "vivo". |
| ADR-13 | Docker Compose sobre VMs de VMware, sin Kubernetes. Dos imágenes sin root (`Dockerfile`): `app` (Next standalone) y `worker` (tsx, solo dependencias de producción; también corre `migrate:deploy`). Plantillas y runbook en `deploy/`. | La misma disponibilidad con mucha menos operación. |
| ADR-14 | Auditoría en `audit.evento` con `recordAudit(tx, …)` explícito dentro de la transacción de cada action que decide algo (crear, enviar, aprobar o rechazar, nueva versión, anular, ajustes y cierres de bolsas, datos posventa de un CV aprobado, administración y la sincronización con Entra): actor, entidad, acción, antes, después, IP y requestId. También los accesos (ISO 27001 A.8.15, decisión 2026-11-04): cada inicio de sesión y cada intento fallido con contraseña (`audit-sign-in.ts`, desde los hooks de Better Auth) y cada descarga o exportación (`recordAccess` en los route handlers, tras la authz); sin rastro no hay sesión ni descarga. Los guardados de borrador no se auditan: la versión enviada es inmutable y es el rastro de sus precios. | Trazabilidad de precios, aprobaciones y ajustes. Explícito y no una extensión de Prisma: la extensión no ve al actor ni la transacción para leer el «antes» (KISS). |
| ADR-15 | Fechas UTC en BD; calendario en `America/La_Paz` (UTC−4, sin horario de verano). | Sin errores de zona horaria. |
| ADR-16 | Adjuntos (de tickets, de CV y documentación) en una biblioteca de **SharePoint** por Microsoft Graph (app-only, `Sites.Selected` sobre el sitio de Kraken), detrás de la interfaz `FileStore` (`src/server/files`): la BD guarda nombre, hash, tamaño y el id del elemento; la descarga pasa por un route handler con authz. `FILES_ROOT` (carpeta o montaje) queda como alternativa y es el almacén de desarrollo. Hasta 20 MB por archivo. | SharePoint ya es el repositorio documental de DIMA, con versionado y retención de M365; sin NAS ni servicio de objetos adicionales. |

### Flujo de aprobación
1. El comercial envía la versión → la action valida permisos y reglas (líneas, TC, áreas).
2. Transacción: versión `EN_APROBACION`, umbral congelado, una solicitud por área (+GG si total ≥ umbral), correos en `notif.salida`.
3. El worker envía los correos.
4. El gerente aprueba o rechaza → si todas aprueban: versión `APROBADA` (la aprobada anterior pasa a `REEMPLAZADA`) y se generan bolsas y reservas. Si hay rechazo: `OBSERVADA` y se cierran las pendientes.
5. Se notifica al comercial.

### Flujo de cierre de ticket
1. Verificar que no haya contadores activos.
2. Leer intervalos, jerarquía de bolsas, horario y feriados.
3. `allocateTicketHours(intervalos, bolsas, calendario)` (pura) → consumos por bolsa + pendiente sin bolsa.
4. Transacción: `SELECT bolsas FOR UPDATE`, revalidar saldos, insertar `CONSUMO`, actualizar saldos, ticket `CERRADO`, outbox y auditoría.

---

## 4. Modelo de datos

PostgreSQL 18 + Prisma. Un esquema por dominio, PK `uuid` v7, `timestamptz` en UTC, borrado lógico solo en catálogos. Tablas y columnas en español `snake_case` vía `@@map`/`@map`; modelos Prisma en inglés.

Prisma 7: `prisma.config.ts` en la raíz (esquema multiarchivo en `prisma/schema/`, URL de migraciones `MIGRATION_DATABASE_URL`); el cliente se genera en `src/generated/prisma` (no versionado) y se usa solo vía `src/server/db.ts` con `@prisma/adapter-pg`. **Toda FK a una persona apunta a `core.usuario_perfil.usuario_id`** (texto, = id de Better Auth), nunca a `auth.user`.

| Esquema | Tablas |
|---|---|
| `auth` | Better Auth: `user`, `session`, `account`, `verification` (no tocar sus columnas) |
| `core` | `area`, `ciudad`, `usuario_perfil`, `rol`, `usuario_rol`, `grupo_entra_rol`, `cliente` (con `grupo_id`, `es_interno` (el cliente interno de los tickets de DIMA, §2.6) y, opcionales, `sigla`, `ids_fabricante` y `notas`; la sigla, como «SIN», nombra el Excel del CV y sirve para buscar al cliente, decisión 2026-11-19; `ids_fabricante` es una lista JSON de los IDs que cada fabricante le da al cliente, `[{ technologyId, label, value }]` con la tecnología del catálogo y una etiqueta opcional como «Tenant» o «Smart Account», validada con `vendorIdsSchema` y revalidada contra el catálogo en `upsertCustomer`; reemplaza al `tenant` de texto, que se migró como «Tenant» de MICROSOFT, decisión 2026-11-30), `grupo_empresarial` (clientes hermanos, nombre único sin mayúsculas ni tildes), `cliente_sucursal` (sucursales o subdirecciones, con municipio y coordenadas opcionales para un mapa futuro), `persona_contacto` (una ficha por persona aunque cambie de empresa) y `cliente_contacto` (su puesto en cada cliente o proveedor: `cliente_id` o `proveedor_id`, exactamente uno por CHECK; cargo, datos corporativos, municipio, sucursal (solo de cliente), desde/hasta y motivo de salida; un solo puesto activo por persona y empresa; decisión 2026-11-30), con `cliente_contacto_area` y `cliente_contacto_usuario` (áreas de DIMA y quiénes lo atienden). **Correos y teléfonos en listas** (decisión 2026-12-01): `cliente` (`correos`, `telefonos`), `cliente_sucursal` (`telefonos`), `cliente_contacto` (los corporativos) y `persona_contacto` (`correos_personales`, `telefonos_personales`: los ven y editan en la ficha de la persona solo Administración y el administrador del sistema, `canManageCommercialCatalogs`) guardan JSON `[{ value, type, label, isPrimary }]` validado con `contactPointsSchema`: tipo de la lista fija (Móvil, Oficina, WhatsApp, Personal, Soporte, Facturación) u «Otro» con etiqueta libre, hasta 10 y exactamente una principal, que prellena el CV y la documentación (que siguen guardando un solo dato); `proveedor`, `tecnologia`, `unidad`, `tipo_servicio`, `producto`, `horario_oficina`, `horario_franja`, `feriado`, `parametro`, `recorrido_visto`, `departamento`, `municipio` (los 340 de Bolivia, para ubicar clientes, sucursales y contactos; aparte de `ciudad`, que son las operativas de DIMA), `rubro` |
| `fx` | `tipo_cambio` (fecha de vigencia, compra, venta, fuente, obtenido_en) |
| `cv` | `numerador`, `cv`, `version` (con `precio_final_usd`, `precio_final_bs`, el total base, motivo, autor y fecha, y `tc_ajustado_en` y `tc_ajustado_por_id` del último ajuste del TC, §2.3), `version_vendedor`, `version_preventa` y `version_postventa` (vendedores, preventa y postventa N–N), `grupo`, `linea` (con `factura_numero`, `cobrado_en` y `cobrado_por_id`, §2.3), `linea_serial`, `leasing_linea`, `solicitud_aprobacion`, `adjunto` |
| `horas` | `bolsa` (`tipo` `HORAS` o `VIGENCIA`, `vigente_desde`, `sin_tope`), `bolsa_area`, `movimiento`, `pendiente_sin_bolsa` |
| `tickets` | `correlativo` (último número de cada serie de códigos, §2.6), `proyecto`, `proyecto_area`, `ticket` (con `conformidad`: caché `PENDIENTE \| CONFORME \| NO_CONFORME \| SIN_RESPUESTA` del último paso a `RESUELTO`, null si no aplica; §2.11; `programado_para`, la fecha coordinada desde la que se mide, e `incidente_mayor_id`, §2.6), `ticket_area`, `ticket_bolsa` (con `prioridad`), `subtarea`, `registro_tiempo`, `evento_contador`, `evento_estado` (historial inmutable de estados), `comentario`, `adjunto`, `sla_politica` (con `cliente_id` opcional: la política propia de una empresa, §2.7), `sla_medicion` (con el motivo del incumplimiento, quién y cuándo, §2.7), `solicitud` (solicitud de ticket, §2.6; sus adjuntos van en `adjunto` con `solicitud_id`), `conformidad` (respuesta del cliente a cada resolución, §2.11), `plantilla` y `plantilla_subtarea` (plantillas de ticket por área con sus subtareas en orden, §2.6), `respuesta_predefinida` (textos por área para los comentarios, §2.6), `ticket_documentacion` y `proyecto_documentacion` (enlaces N–N de un ticket y de un proyecto de tickets con `doc.proyecto`, §2.10), `incidente_mayor`, `incidente_mayor_area` e `incidente_mayor_actualizacion` (incidente mayor con sus áreas y sus actualizaciones públicas inmutables, §2.6) |
| `inv` | `almacen`, `stock` (cantidad, reservado y valor: caché de los libros), `unidad_serial`, `movimiento`, `movimiento_linea` (valor y saldo tras la línea), `traspaso`, `traspaso_linea` (valor enviado), `solicitud_ajuste` (el AJUSTE se inserta en el libro solo al aprobarse), `reserva`, `reserva_movimiento` (libro inmutable de lo reservado) |
| `activos` | `almacen`, `correlativo_etiqueta`, `categoria` (seguimiento `UNIDAD` o `CANTIDAD`, ficha de TI), `categoria_ranura` (máximo por tipo de pieza), `tipo_componente`, `activo` (en un almacén o con un custodio, por `CHECK`; ficha de TI; costo de compra), `componente` (instalado en un activo o suelto en un almacén, por `CHECK`), `existencia` (accesorios por cantidad), `operacion` (actor opcional: null = la sincronización) y `movimiento` (libro inmutable: mueve un activo, una pieza o una cantidad); `dispositivo_sin_enlazar` y `sincronizacion` (pasadas del job de dispositivos); `aviso_garantia` (avisos de garantía por vencer ya enviados, §2.12). Con sus entregas: `solicitud`, `traspaso`, `traspaso_linea`, `solicitud_baja` (§2.12) |
| `notif` | `salida` (outbox), `bandeja` (con `push_pendiente`: el aviso aún debe salir como push), `preferencia`, `suscripcion_push` (un navegador o app instalada que recibe push: endpoint único y sus llaves, por usuario) |
| `audit` | `evento` |
| `dash` | `meta` (metas mensuales por área o de la empresa); los indicadores se calculan en `src/domain/dashboards` (sección 6) |
| `doc` | `fase` (catálogo con orden), `proyecto` (cabecera), `proyecto_tecnologia`, `documento` (archivo en SharePoint por fase; `tipo` `ARCHIVO` o `LECCION`; `ticket_id` de la lección escrita desde un ticket) |

**Relaciones clave:** Cliente 1–N CV · CV 1–N Versión · Versión 1–N Línea · Versión 1–N SolicitudAprobación · Línea N–1 Área · Línea 1–0..1 Bolsa (por linaje: `linea_origen_id`) · Bolsa 1–N MovimientoHoras · Ticket 1–N TicketBolsa (prioridad) N–1 Bolsa · Ticket 1–N Subtarea · Ticket/Subtarea 1–N RegistroTiempo · Proyecto 1–N Ticket · Línea 1–N Reserva · Almacén 1–N Stock · Stock 1–N MovimientoInv.

### Extracto Prisma (núcleo)
```prisma
// prisma/schema/cv.prisma
model CvVersion {
  id                   String   @id @db.Uuid
  cvId                 String   @db.Uuid
  number               Int                              // 1, 2, 3…
  status               CvVersionStatus                  // BORRADOR | EN_APROBACION | OBSERVADA | APROBADA | REEMPLAZADA | ANULADA
  reason               String?                          // obligatorio desde la v2
  costFxRate           Decimal  @db.Decimal(12, 4)      // TC de costo, manual
  saleFxRate           Decimal  @db.Decimal(12, 4)      // TC de venta, manual
  officialFxRate       Decimal? @db.Decimal(12, 4)      // TC BCB de referencia (snapshot)
  approvalThresholdUsd Decimal? @db.Decimal(18, 2)      // congelado al enviar
  customerSnapshot     Json                             // cliente y cliente final al momento
  totalCostUsd         Decimal  @db.Decimal(18, 2)
  totalSaleUsd         Decimal  @db.Decimal(18, 2)
  submittedAt          DateTime? @db.Timestamptz
  approvedAt           DateTime? @db.Timestamptz
  lines                CvLine[]
  @@unique([cvId, number])
  @@schema("cv")
  @@map("version")
}

model CvLine {
  id            String   @id @db.Uuid
  versionId     String   @db.Uuid
  groupId       String?  @db.Uuid
  position      Int
  kind          CvLineKind                              // ITEM | NOTA
  areaId        String?  @db.Uuid                       // obligatorio si ITEM (CHECK)
  supplierId    String?  @db.Uuid
  supplyMode    SupplyMode?                             // LOCAL | IMPORTACION | STOCK_DIMA | SERVICIO_PROPIO
  itemType      ItemType?                               // HARDWARE | INTANGIBLE | SERVICIO
  productId     String?  @db.Uuid
  code          String?
  description   String
  unitId        String?  @db.Uuid
  quantity      Decimal? @db.Decimal(14, 2)
  unitCostUsd   Decimal? @db.Decimal(18, 2)
  factor        Decimal? @db.Decimal(8, 2)              // null si costo = 0
  unitSaleUsd   Decimal? @db.Decimal(18, 2)
  pricingSource PricingSource?                          // FACTOR | PRECIO
  hourBagSpec   Json?                                   // { modality, scope, areaIds, projectId, expiresOn }
  originLineId  String?  @db.Uuid                       // raíz del linaje: la hereda cada versión nueva (no un CV duplicado)
  coverageStart DateTime? @db.Date
  coverageEnd   DateTime? @db.Date
  poNumber      String?
  notes         String?
  @@schema("cv")
  @@map("linea")
}

// prisma/schema/horas.prisma
model HourBag {
  id             String   @id @db.Uuid
  cvLineId       String   @unique @db.Uuid              // línea de la versión aprobada vigente (se mueve al aprobar otra)
  customerId     String   @db.Uuid
  modality       BagModality                            // H8X5 | H24X7
  scope          BagScope                               // AREA | PROYECTO | GENERAL
  status         BagStatus                              // ACTIVA | AGOTADA | VENCIDA | CERRADA
  expiresOn      DateTime? @db.Date
  balanceMinutes Int                                    // caché; CHECK (balance_minutes >= 0)
  movements      HourMovement[]
  @@schema("horas")
  @@map("bolsa")
}

model HourMovement {
  id         String   @id @db.Uuid
  bagId      String   @db.Uuid
  kind       HourMovementKind                           // APERTURA | CONSUMO | REVERSO | AJUSTE | VENCIMIENTO
  minutes    Int                                        // con signo: + acredita, − debita
  ticketId   String?  @db.Uuid
  reversesId String?  @db.Uuid
  reason     String?
  actorId    String?                                    // null = proceso del sistema (job bags.expire)
  createdAt  DateTime @default(now()) @db.Timestamptz
  @@schema("horas")
  @@map("movimiento")
}
```

### Restricciones en la base de datos (en `prisma/sql/`, dentro de la migración correspondiente)
- `CHECK (balance_minutes >= 0)` en `horas.bolsa`; `CHECK (cantidad >= 0)` en `inv.stock`.
- Trigger `cv.bloquear_version_cerrada`: rechaza INSERT/UPDATE/DELETE de líneas, grupos, seriales, leasing y vendedores si la versión no está en `BORRADOR`; en la `APROBADA` deja cambiar solo los datos posventa, y en cualquier estado solo GROSS UP, RET DIMA, el rango de activación, el color o la facturación (`factura_numero`, `cobrado_*`; `CHECK` de cobro con su actor) de una línea y agregar o quitar sus seriales (salvo `ANULADA`, §2.3). Trigger `cv.proteger_version`: fuera de `BORRADOR` solo cambian `estado`, sus marcas de tiempo, las columnas de cabecera, las del precio final (`precio_final_*`) y el TC con su marca de ajuste (`tc_costo`, `tc_venta`, `tc_ajustado_*`; §2.3; nunca montos calculados, umbral ni número); los vendedores, la preventa y la postventa (`version_vendedor`, `version_preventa`, `version_postventa`) se corrigen en cualquier estado (§2.3).
- Triggers `horas.movimiento_inmutable`, `inv.movimiento_inmutable` y `audit.evento_inmutable`: rechazan UPDATE y DELETE.
- Índices únicos parciales (declarados en Prisma con la preview `partialIndexes`): una sola versión `APROBADA` vigente por CV; un solo registro de tiempo abierto por usuario (`fin IS NULL`).
- Unicidad con `NULLS NOT DISTINCT` (declarada con `@@unique` y recreada en `prisma/sql/`): `usuario_rol`, `grupo_entra_rol`, `feriado`, `solicitud_aprobacion`.
- Flujo: `prisma migrate dev --create-only` → agregar al final de `migration.sql` los `prisma/sql/*.sql` que correspondan → `prisma migrate dev`. Verificar con `prisma migrate diff --from-config-datasource --to-schema prisma/schema` que no haya drift.
- Exclusión con `btree_gist`: los registros de tiempo de una misma persona no se solapan.
- El usuario de BD de la aplicación no tiene `TRUNCATE`, `DROP` ni `ALTER`; las migraciones corren con otro usuario, solo en el despliegue.

---

## 5. Aplicación

### Stack
| Pieza | Elección |
|---|---|
| Framework | Next.js (App Router), React, TypeScript strict |
| Base de datos | Prisma ORM con `multiSchema` |
| Autenticación | Better Auth + proveedor Microsoft (Entra ID) |
| Autorización | Funciones propias `can*` y `scope*Query` |
| UI | shadcn/ui, Tailwind, lucide-react |
| Grilla del CV | Tabla propia (`features/sales-control/components/lines`) con edición en celda, teclado, pegar desde Excel y lotes; TanStack Table solo si hace falta ordenar o virtualizar |
| Gráficos | Recharts (charts de shadcn) |
| Formularios | react-hook-form + zod |
| Fechas | date-fns + date-fns-tz |
| Decimales | `Prisma.Decimal` |
| Jobs | pg-boss en un proceso `worker` |
| Excel | ExcelJS |
| PDF (comprobante del POS) | pdf-lib (fuentes estándar embebidas; solo genera) |
| Lectura con cámara (POS, traspasos, conteo, código de un producto nuevo y seriales del ingreso) | `@zxing/browser` + `@zxing/library` 0.21 (código de barras y QR; se carga al abrir la cámara), en `src/components/scan/` para que la usen inventario y administración. La 0.23 registra un aviso por cuadro |
| Texto enriquecido (lecciones aprendidas) | Tiptap (`@tiptap/react`, `starter-kit`, `markdown`) con una barra propia de botones shadcn; shadcn no trae editor |
| Banderas de los países (selector del teléfono) | Fuente `Twemoji Country Flags` de `country-flag-emoji-polyfill` (MIT; arte de Twemoji, CC-BY 4.0) cargada con `next/font/local` y `unicode-range`: Windows no dibuja los emoji de bandera; se descarga solo cuando hay una en pantalla (decisión 2026-11-23) |
| QR del segundo factor | `uqr` 0.1 (MIT, sin dependencias): solo arma la matriz del QR en el navegador y la pantalla la dibuja como SVG; el secreto no sale del equipo (decisión 2026-12-08) |
| Calendario de actividad (decisión 2026-12-10) | Componente propio en `src/components/activity-heatmap/` (sin dependencias ni código de terceros): tarjeta con la cuadrícula de semanas × 7 días en 5 niveles del color primario, meses, globo en un portal y un pie que se abre con un resorte sobre la cuadrícula con el ranking y sus iniciales; respeta `prefers-reduced-motion` y recibe todo por props. Lo usan las atenciones del ingeniero y del equipo |
| Recorrido guiado | driver.js 1.10 (MIT, sin dependencias; se carga al abrir un recorrido): pasos por pantalla en `src/features/help/tours/tour-registry.ts` anclados a `data-tour`; los que no se dibujan para un rol se saltan; se ofrece solo una vez por persona y pantalla (`core.recorrido_visto`) y se repite con «Recorrido» o desde la lista de `/ayuda` (`?recorrido=1` lo arranca, `listVisibleTours` filtra por rol) (decisión 2026-11-05) |
| PWA (decisión 2026-12-07) | Instalable en Android, iOS, Windows, Linux y macOS sin tiendas: `src/app/manifest.ts`, íconos en `public/icons/` y `src/app/apple-icon.png`, y un service worker propio (`public/sw.js`, sin dependencias) que guarda **solo** los estáticos con hash y `public/offline.html`; nunca HTML, RSC, Server Actions ni `/api` (regla 12: nada de la sesión queda en el equipo), así que sin red no hay datos ni escrituras. El proxy deja pasar sin sesión el manifiesto, `sw.js`, `offline.html` e `icons/`. «Instalar Kraken» (ícono junto al usuario) usa `beforeinstallprompt` en Chromium y explica «Compartir → Agregar a inicio» en iOS (`src/components/pwa/`). **Push de la bandeja** (decisión 2026-12-09): voluntario por dispositivo desde la campana («Recibir avisos en este dispositivo», `subscribePush`; en iOS solo con la app instalada, 16.4+), solo para los eventos que piden una acción (`PUSH_EVENTS`), también en el portal de clientes; el `sw.js` muestra la etiqueta genérica del evento y abre su enlace interno (regla 12). El endpoint pasa a quien inicia sesión; cerrar sesión suelta la suscripción del navegador, y dar de baja al usuario o restablecer la contraseña de una cuenta de cliente borra sus dispositivos |
| Correo | Cliente de Microsoft Graph app-only |
| Push (decisión 2026-12-09) | `web-push` 3.6 (MPL-2.0, sin modificar): cifrado `aes128gcm` y firma VAPID de los RFC 8291 y 8292, que no conviene escribir a mano; solo la usa el worker |
| Paquetes | pnpm |

### Estructura de carpetas
```
dima-hub/
├─ prisma/
│  ├─ schema/            # un .prisma por esquema (divididos por subdominio si crecen)
│  ├─ migrations/
│  └─ sql/               # triggers, CHECK, exclusiones
├─ prisma.config.ts      # configuración del CLI de Prisma 7
├─ src/
│  ├─ app/               # (auth), (app)/inicio, cv, tickets, horas, inventario, documentacion, tableros, admin
│  ├─ domain/            # PURO (ADR-10)
│  │  ├─ pricing/        # factor ↔ precio, totales, Bs
│  │  ├─ calendar/       # partir intervalos por horario y feriados
│  │  ├─ hours/          # ponderación, asignación, redondeo
│  │  ├─ sla/
│  │  └─ inventory/      # costo promedio, validación de traspasos
│  ├─ features/          # un módulo por dominio, misma forma (auth/: login, Entra ID y acceso de emergencia):
│  │  └─ sales-control/
│  │     ├─ schemas/     # zod
│  │     ├─ actions/     # "use server", una por archivo
│  │     ├─ queries/     # lecturas con alcance de authz (API pública del módulo)
│  │     ├─ components/
│  │     └─ types.ts     # tipos de presentación (nunca entidades Prisma completas)
│  ├─ server/
│  │  ├─ authz/          # can*() y scope*Query()
│  │  ├─ db.ts           # cliente Prisma + extensión de auditoría + runInTransaction
│  │  ├─ auth.ts         # configuración de Better Auth
│  │  ├─ auth-policies.ts # quién entra con contraseña, cuenta activa, alta del perfil
│  │  ├─ mail/           # Graph + outbox
│  │  └─ files/          # FileStore (SharePoint por Graph; carpeta local en desarrollo)
│  ├─ proxy.ts           # redirección optimista por cookie de sesión (Next 16: antes middleware)
│  ├─ worker/            # entrada pg-boss y handlers
│  ├─ generated/prisma/  # cliente Prisma generado (no versionado)
│  └─ components/ui/     # shadcn
├─ templates/            # PA-PR-03-RE-01.xlsx
├─ tests/canon/          # PRECIO-01, HORAS-01, APROB-01, VIGENCIA-01, ACTIVOS-01
├─ deploy/               # compose, haproxy, patroni, pgbackrest
├─ docs/plan-maestro.html
├─ AGENTS.md
└─ CLAUDE.md
```
Código y carpetas en inglés; interfaz, catálogos y tablas en español.

### Navegación
Inicio de sesión (Entra ID) → inicio según rol: GG → tablero ejecutivo; gerente de área → tablero de su área; comercial → sus CV y pipeline; ingeniero → sus tickets con el contador; almacén → POS.
- **Nombres del menú** (decisión 2026-12-30): `/admin` se muestra como «Configuración» (para no confundirlo con el rol Administración), `/solicitudes` como «Solicitar un ticket», `/documentacion` como «Docs. de proyectos» y `/activos` como «Equipos y activos», también en títulos, atajos, búsqueda y manuales. Las rutas no cambian y este archivo sigue llamando a los módulos Administración, Solicitudes de ticket, Documentación y Activos.
- **Control de Venta:** listado → editor → historial y comparador; bandeja de aprobaciones. El listado es paginado (10, 25, 50 o 100 por página), se ordena por código, título, cliente, estado, venta o actualización (nunca por costo, regla 12) y filtra por estado, ciudad, área y vendedor de la **última versión** de cada CV (los vendedores del filtro son los de los CV que el usuario ve); todo vive en la URL (decisión 2026-11-16) y la pestaña lo recuerda: volver a `/cv` desde un CV o el menú repone búsqueda, filtros, orden y página, y «Borrar filtros» los quita (decisión 2026-11-23). «Exportar Excel» descarga el consolidado: las columnas de la tabla con todos los CV filtrados en ese orden, sin paginar; el costo, solo de los CV cuyos costos ve quien descarga, y sin la columna si no ve ninguno (`listCvsForExport`, decisión 2026-12-31).
- **Horas y tickets:** kanban o lista (`?modo=lista`, decisión 2026-11-19: paginada en la base con 10, 25, 50 o 100 por página, ordenable por código, título, cliente, prioridad, estado o actualización, con los filtros del tablero más el estado y también los cerrados hace tiempo; «Excel» descarga todo lo filtrado en ese orden, sin paginar, también desde un proyecto) → detalle del ticket → bolsas del cliente → libro de la bolsa; proyectos → detalle del proyecto (`/tickets/proyectos/[id]`, decisión 2026-11-19): cabecera con su avance por fechas, «Nuevo ticket» prellenado con el proyecto, su cliente, sus áreas y su bolsa si tiene una sola elegible, y pestañas Resumen (avance, horas trabajadas, descontadas y sin bolsa, SLA, mediana de resolución, horas por semana y desglose por persona y bolsa, con `summarizeProject`; sin montos), Tickets (todos los del proyecto, también los cerrados, en tablero o en lista), Bolsas (las del proyecto y las del cliente que sus tickets pueden usar) y Documentación (sus proyectos de documentación, que heredan sus tickets, §2.10); incidentes mayores (`/tickets/incidentes`, decisión 2026-12-10): listado con los activos primero → detalle (`/tickets/incidentes/[id]`) con lo que ven los clientes frente a las notas internas, los tickets afectados, «Enlazar ticket», «Crear tickets para clientes», las actualizaciones con «Publicar actualización» y «Resolver incidente»; el detalle del ticket muestra «Parte del incidente mayor INC26-003» (§2.6). El «volver» de un ticket lleva a la pantalla desde la que se abrió, con su pestaña, filtros, orden y página (el proyecto, el incidente mayor o el listado); viaja en su URL (`?volver=`), solo se aceptan esas pantallas y, sin él, vuelve a `/tickets` (`parseTicketOrigin`, decisión 2026-12-28).
- **Inventario:** stock por almacén → kardex; traspasos; POS interno.
- **Documentación:** proyectos → cabecera, «Proyectos de tickets» enlazados (§2.10; se muestra si hay alguno visible o enlazable) y una carpeta por fase con sus documentos.
- **Clientes** (`/clientes`, decisión 2026-11-06; fuera de Administración, `/admin/clientes` redirige): listado con búsqueda y ficha del cliente para todo el personal (con la pestaña «Grupos», `?vista=grupos`: cada grupo empresarial con sus empresas, buscable por el grupo o por una empresa; decisión 2026-11-17), de solo lectura para quien no gestiona clientes (§2.9). **Contactos** (`/clientes/contactos`): directorio de los contactos de todos los clientes (búsqueda, filtros por cliente, área y responsable; exportación a Excel para quien gestiona contactos) → ficha de la persona con su historial de empresas. La ficha del cliente (`/clientes/[id]`) muestra sus datos (con su grupo empresarial, que se elige o se crea ahí, y enlaces a las empresas hermanas) y debajo las pestañas Contactos, Sucursales, SLA (§2.7) y, a quien lista CV, Equipos y licencias (§2.1); contactos, sucursales y transferencias se editan en un panel lateral (decisión 2026-11-07); todo teléfono (contacto, cliente, sucursal, cabecera del CV y documentación) se elige con su país (los 245, con bandera; Bolivia por defecto; «Otro» lo deja libre), se separa en bloques al escribir y se guarda como «+591 7123 4567» (`PhoneField`, `phone-format.ts`; decisión 2026-11-23); al crear un contacto se avisan los duplicados (`findContactMatches`: correo, teléfono con o sin 591, nombre contenido) con «También atiende aquí» (comparte) y «Transferir» (cierra el puesto y abre otro en el nuevo cliente); «Compartir» en cada contacto lo suma a otras empresas (decisión 2026-11-16).
- **Tableros:** tablero por rol → detalle por indicador. El de operación filtra además por cliente (`?cliente=`, decisión 2026-12-12): las opciones son los clientes con tickets o bolsas que el usuario ve (`getCustomerFilterOptions`) y el filtro recorta tickets, horas, bolsas, uso de las horas y la utilización (solo el tiempo en tickets de ese cliente y quienes lo trabajaron). Con un cliente interno (§2.6) filtra también por **origen** (`?origen=`): tickets de clientes (por defecto, para no mezclar el trabajo interno con el SLA y la satisfacción), internos o todos; un cliente elegido manda sobre el origen y la utilización cuenta siempre todo el tiempo (decisión 2026-12-12).
- **Administración:** catálogos, usuarios y permisos, parámetros (umbral, horarios, feriados, SLA, alertas, metas), tipo de cambio, auditoría. Cada sección pide su permiso (`admin-sections.ts`: sistema, catálogos comerciales o soporte); el coordinador, el gerente de área y el GG entran solo a «Plantillas de ticket» (`/admin/plantillas-ticket`, §2.6) y «Respuestas predefinidas» (`/admin/respuestas-predefinidas`), que listan y editan las de sus áreas con `scopeTicketTemplateQuery` y `scopeCannedResponseQuery`.

### Pantallas clave
- **Editor de CV:** cabecera plegable; grilla tipo planilla agrupable por lote, con teclado y pegado desde Excel. Como «inmovilizar paneles» de Excel (decisión 2026-11-12), la grilla tiene su propio scroll de alto acotado a la ventana: la barra de líneas, los encabezados de columna, la columna # y el nombre y las acciones de cada lote quedan fijos, y la barra de scroll horizontal siempre a la vista. Panel lateral fijo (desde 2xl; debajo, tras la grilla) con totales en USD y Bs, factor global, margen, áreas involucradas, la venta de cada área con su % del total cuando las líneas son de más de una (`splitSaleByArea`, sobre la suma de las líneas aunque haya precio final; decisión 2026-12-16) y aprobadores que se generarán. Indicador FACTOR/PRECIO por línea. En cada columna desplegable (proveedor, tecnología, área, unidad, modalidad, tipo) el encabezado aplica un valor a todas las líneas, o solo a las vacías, y la fila de un lote lo aplica a las suyas; las notas no cambian (decisión 2026-11-10).
- **Bandeja de aprobaciones:** pendientes con antigüedad, monto y áreas; el detalle resalta su área; comparador si es v2 o más; Aprobar / Rechazar con comentario.
- **Detalle del ticket:** encargado, SLA restante (semáforo), estado. Cerrado, abre en un **resumen** tipo tablero (horas trabajadas reales y descontadas, sin bolsa, duración, actividad y desglose por persona, subtarea y bolsa). Pestañas: subtareas, registros, bolsas (jerarquía arrastrable, saldo, consumo proyectado), comentarios (con «Respuesta predefinida», §2.6), adjuntos y documentación (proyectos de documentación enlazados, lecciones escritas desde el ticket y lecciones relacionadas, §2.10). Contador grande.
- **Bolsas de un cliente:** tarjetas con anillo de consumo, modalidad, alcance y vencimiento; el libro enlaza al ticket que originó cada movimiento.
- **Panel de TC:** TC del día, vigencia, fuente, variación, serie de 90 días, TC promedio del mes.
- **POS interno, traspaso, ingreso y conteo:** como la caja de un supermercado, para tablet (decisión 2026-11-04): los productos como mosaicos con chips por tecnología y búsqueda a la izquierda, y la operación en un panel fijo a la derecha (en vertical, una barra abajo que se despliega). El ingreso suma la pestaña «Pegar desde Excel» y se **carga escaneando** (`applyReceiptScan`, decisión 2026-12-28): cada lectura del código de un producto suma una unidad; el de uno con serial deja leyendo los seriales de sus unidades hasta leer otro producto o «Terminar»; un código desconocido abre «Producto nuevo» una sola vez y después suma; el costo se escribe en la tarjeta de la línea; el conteo muestra lo contado, nunca lo que espera el sistema. El stock de `/inventario` se ve en tarjetas.
- **Búsqueda global** (`Ctrl+K` o «Buscar» en la cabecera, decisión 2026-11-05): las pantallas del rol y hasta 5 resultados por grupo de CV (número o cliente, `scopeCvQuery`), tickets (código o título, `scopeTicketQuery`; en el portal `scopeCustomerTicketQuery`), productos y seriales (quien consulta inventario), proyectos de documentación y lecciones aprendidas por título, que abren su fase (`scopeDocProjectQuery`, `?fase=`), clientes (quien gestiona el catálogo) contactos (`scopeContactQuery`) y activos y piezas por etiqueta, serial, modelo o nombre del equipo (`scopeAssetQuery`, `scopeAssetComponentQuery`); `searchEverything` en `src/features/search`.
- **Atajos de teclado** (decisión 2026-11-05): `Ctrl+K` busca en todo y ejecuta las acciones de la pantalla (paleta con `cmdk`, decisión 2026-11-07), `?` abre el resumen de los atajos que valen en la pantalla, «G + letra» lleva a cada módulo que el rol ve y `Alt+letra` ejecuta acciones de la pantalla; mientras se escribe en un campo solo valen los que llevan Ctrl o Alt. Una sola definición en `src/components/shortcuts/shortcut-registry.ts` (la usan el resumen y `/ayuda`); `Alt+D`, `Alt+E` y `Alt+F` no se usan porque Edge y Chrome los toman.
- **Campos obligatorios** (pedido de los usuarios, 2026-12-02): todo campo que su schema exige lleva «*» rojo junto a la etiqueta y el lector de pantalla dice «obligatorio» (`required` en `FormField`, `LabeledInput` y `LabeledSelect`; `RequiredMark` en las etiquetas armadas a mano). Lo condicional se marca solo cuando aplica, y un formulario de solo lectura no lo muestra.
- Los estados vacíos y los errores dicen qué hacer ("No tienes CV en borrador. Crea uno o duplica uno anterior."), nunca solo "No hay datos".

### Exportación a Excel (plantilla `PA-PR-03-RE-01`, hoja "CONTROL DE VENTAS")
El formato es el del formulario que DIMA usa en sus CV en Excel (el CV 085LP-26 como referencia) más BC y el precio unitario en Bs (decisión 2026-11-25). Las celdas de abajo son las del Excel por defecto; con GROSS UP y RET DIMA, la tabla (desde la fila 22) se corre dos columnas desde `J`.

| Celda(s) | Contenido |
|---|---|
| `L1`, `L2`, `L3` | Código `PA-PR-03-RE-01`, fecha y revisión **del formulario** (vienen de la plantilla, no se escriben) |
| `C5` · `D5` | Número (con versión si es mayor a 1) · título |
| `C6`–`C9` | Fecha (`dd/mm/aaaa`, como todas las fechas), vendedor(es), preventa, área(s) separadas por " / " |
| `J5`–`J7` | Para servicios, línea principal, nueva tecnología (`SI`/`NO`); las etiquetas están en `H5`–`H7` |
| `C10`–`C16` | Cliente, NIT, contacto, correo, teléfono, dirección, ciudad/país |
| `I11`–`I17` | Cliente final con el contacto de soporte y licencias (el del cliente si está enlazado) |
| `C17`–`C21` | OC, fecha OC, términos de pago (con «· Pago local» o «· Pago en el exterior» al final, decisión 2026-11-19), fecha de entrega, notas |
| Fila 22 | `B22` el proveedor si todas las líneas tienen el mismo, `C22` la línea principal, `I22` el costo total y `K22` la venta total (o el precio final) |
| Fila 23 | Encabezados: ítem, proveedor, línea, BC (`D`, junto a la línea del producto, decisión 2026-11-10), código, descripción, cantidad, costo unitario y total, venta unitaria y total, TC, venta unitaria y total en Bs, observaciones, PO# y N° de factura (`A` a `Q`; la factura, tras el PO# y con la franja del título ensanchada hasta ella, decisión 2026-12-02; el cobro no sale). **GROSS UP y RET DIMA no salen por defecto**: el botón «Excel» ofrece aparte «Excel con GROSS UP y RET DIMA» (`?retenciones=1`), que los pone en `J` y `K` tras el costo total, con la cabecera en amarillo (decisiones 2026-11-16 y 2026-11-25) |
| Fila 24 en adelante | Una fila por línea, con el estilo parejo de la plantilla. Primero las líneas sin lote; cada lote con una fila de nombre y subtotal (`SUM`); las notas en `F` sin número de ítem; un subítem lleva `1.1` como texto en `A`. Una fila con color lleva su relleno en toda la tabla. |
| Totales | «TOTAL $us:» en `H`: costo, venta y Bs (y GROSS UP y RET DIMA si salen) con `SUMIF` sobre las filas con número de ítem (criterio `"<>"`, que incluye los subítems; los subtotales no suman dos veces); factor global sobre las líneas con costo > 0, bajo el PO# con la etiqueta «FACTOR:» a su izquierda; en la fila «Bs.», costo Bs = suma de `ROUND(costo_total × TC costo, 2)` por línea y la venta en Bs |
| Precio final | Si la versión lo tiene (§2.3): dos filas bajo los totales, «PRECIO FINAL $us:» con el valor ingresado bajo la venta total y los Bs bajo la venta total en Bs (el ingresado o `=ROUND(venta×TC venta,2)`; con solo Bs, la venta apunta al total) y «AJUSTE:» con la diferencia frente a los totales; `K22` apunta al precio final (decisión 2026-11-19) |
| Leasing | Bloque desplazado según las filas insertadas; 3 filas mínimas, su propio total de costo; las notas en la columna «NOTAS»; sin BC (`D` vacía) |

El archivo se descarga como `{número} - {sigla} - {título}.xlsx` (`toCvExportFileName`; sin sigla, la razón social; decisión 2026-11-19). Se escriben **fórmulas** redondeadas como el dominio (`=ROUND(H24*G24,2)`, `=ROUND(K24*L24,2)`…), no solo valores, con `fullCalcOnLoad`. La plantilla en blanco `templates/PA-PR-03-RE-01.xlsx` sale del formulario de DIMA, solo con la hoja "CONTROL DE VENTAS", sin datos, validaciones ni nombres de personas; conserva el logo y las notas de ayuda. Las columnas salen de `toCvSheetLayout` (`src/server/sales-control/export/cv-sheet-layout.ts`). Hay un test golden (`tests/golden/`) que compara celda por celda las dos variantes.

---

## 6. Tableros y KPIs (propuesta a validar con gerencia)

Cada indicador tiene **una sola definición** (en `src/domain` o en una vista `dash.*`) que se reutiliza. Las metas (KGI) se configuran por área y periodo. Los CV de saldo inicial (`cv.cv.es_saldo_inicial`) no son ventas del periodo: se excluyen de los KPI económicos; sus horas sí cuentan en los operativos.

**Económicos:** ventas aprobadas (por área, comercial, cliente, rubro del cliente, tecnología, ciudad; el rubro, decisión 2026-12-18) · margen bruto en USD y % (solo costo > 0; servicios propios aparte: el desglose los muestra por fila en «Servicios» y, sin líneas con costo, el margen sale «—», no 0; decisión 2026-12-29) · factor promedio ponderado · pipeline por estado · tiempo de aprobación y pendiente más antiguo · renovaciones próximas (30/60/90 días) · horas vendidas (solo bolsas de horas) · contratos por vigencia vendidos (cuántos, meses de soporte por sus fechas de vigencia y venta, por duración; decisión 2026-11-26; por ahora no van en el desglose de ventas, decisión 2026-11-26) · cumplimiento de meta.

**Por ingeniero** (`/tableros/ingenieros`, decisión 2026-11-03): tiempo real registrado en el periodo (dentro y fuera del horario de la ciudad de cada ticket), utilización, tickets a cargo (abiertos, resueltos y cerrados en el periodo) y trabajados, horas descontadas de los tickets a su cargo cerrados en el periodo (el descuento es por ticket y se atribuye a su encargado), SLA de resolución (como el operativo: la medición de resolución de los tickets a su cargo resueltos en el periodo, decisión 2026-12-10) y mediana de resolución de los tickets a su cargo, satisfacción del cliente (% conforme y nota media de las respuestas a sus tickets a cargo en el periodo, decisión 2026-11-05), subtareas completadas, registros manuales y tardíos, tiempo por semana y la lista de sus tickets con su rol y su tiempo. Cada rol ve su alcance (`scopeEngineerQuery`): el GG todos; el gerente de área y el coordinador, los de sus áreas; el ingeniero, solo el suyo. Sin montos. **Atenciones y calendario de la semana** (decisión 2026-12-10): una **atención** es un ticket distinto en que un ingeniero registró tiempo en un día de La Paz (un registro que cruza la medianoche cuenta en los dos días; `toAttentionDays`); las de un equipo son la suma de sus ingenieros. El detalle muestra «Actividad del último año» y el listado, arriba, «Atenciones del equipo» (los ingenieros del alcance y del filtro de área): un calendario de 53 semanas con el total, el globo «3 atenciones · 4 h 10 min el 3 dic 2026» y cinco niveles de umbral fijo por día (1, 2–3, 4–5 y 6 o más atenciones; en el equipo, desde la segunda, multiplicados por sus ingenieros; `toAttentionLevel`), y «Más atenciones en:» con sus cinco clientes, solo de tickets que el usuario ve (`rankByAttentions`, `scopeTicketQuery`). La pestaña «Carga de la semana» (`?vista=carga&semana=`, de lunes a domingo, sin semanas futuras, hoy marcado) es un calendario: por ingeniero del alcance, cada día sus horas y los tickets que trabajó (código y título, enlazados; hasta 3 y «+K más»; un ticket que no ve sale como «Ticket de otra área», sin código ni enlace), el total de la semana y sus tickets abiertos a cargo (`NUEVO`, `ASIGNADO`, `EN_PROGRESO`, `EN_ESPERA_CLIENTE`) y subtareas abiertas, contados sobre tickets visibles (`getWeeklyLoad`). Solo lectura: sin despacho ni agenda.

**Operativos:** horas vendidas vs consumidas (ponderadas y reales; solo bolsas de horas) · uso en contratos por vigencia y su foto de hoy (activos, sin tope, cerca del tope, vencen en 30/60/90 días; decisión 2026-11-26), con su propia cifra «Descontado en contratos por vigencia» (lo descontado de los tickets cerrados en el periodo y en cuántos tickets) y, en «Uso de las horas vendidas», el selector Bolsas de horas / Contratos por vigencia: por cliente, tecnología y área de su línea, contratos (y cuántos sin tope), tope, descontado en el periodo y en toda la vigencia y % del tope, que mide solo los con tope (`termUsageBreakdown`, `loadTermUsage`, hoja «Uso de contratos» del Excel; decisión 2026-12-12) · bolsas en riesgo (más del 80% o vencen en menos de 30 días) · horas vencidas sin usar · horas pendientes sin bolsa · utilización por ingeniero · % de consumo fuera de horario en 8x5 · cumplimiento de SLA, también por cliente con los de más incumplimientos primero (`slaByCustomer`, decisión 2026-12-09), sus causas de incumplimiento (`slaBreachCauses`), el uso de la espera del cliente con sus pausas en riesgo (`summarizeCustomerWait`) y los tickets abiertos por vencer o vencidos, como foto de hoy (`toSlaWatchlist`; decisión 2026-12-12) · **flujo de tickets** (decisión 2026-12-12): los tickets que entraron en el periodo, el % de ellos ya resuelto o cerrado (sin los cancelados) y los tiempos promedio de primera respuesta y de resolución de lo ocurrido en el periodo, en tiempo de calendario como la mediana (resolver sin respuesta previa cuenta como primera respuesta, §2.7); en total y por cliente en «Tickets y SLA por cliente» (`summarizeTicketFlow`, `ticketFlowByCustomer`) · tickets abiertos y mediana de resolución · % de registros tardíos · valor y rotación de inventario, traspasos en tránsito. **Trabajo previo cargado** (decisión 2026-12-31): en un ticket histórico (§2.6) la duración, la mediana y el promedio de resolución cuentan desde el inicio de su primer tramo, no desde su apertura, porque se coordina días antes de la sesión (`toResolutionStart`); no entra al promedio de primera respuesta. Un ticket programado (§2.6) cuenta desde su fecha. **Periodo de cada cifra** (decisión 2026-12-10): lo descontado de un ticket (consumos y reversos) cuenta en el periodo en que se cerró el ticket, como su tiempo real y el descuento por ingeniero, aunque el movimiento se registrara después (carga histórica); apertura, ajustes y vencimientos, por su fecha; el SLA, la mediana de resolución y las resoluciones sin respuesta, por la resolución del ticket; con el filtro de ciudad, una bolsa es de la ciudad de su CV. **Uso de las horas vendidas** (decisión 2026-11-05): de las bolsas de horas activas en el periodo, por cliente, tecnología y área de su línea, vendido, descontado, % de uso y vencido sin usar (con `summarizeBag`), y por cliente lo pendiente sin bolsa, la señal de que se cotiza de menos (`hoursUsageBreakdown`). **Satisfacción del cliente:** % conforme y nota media de las respuestas de conformidad del periodo (§2.11); aparte, las resoluciones del periodo sin respuesta del cliente (`SIN_RESPUESTA`) y el % de respuesta, que nunca cuentan como conformes (decisión 2026-12-09; también por ingeniero, sobre sus tickets a cargo).

En v1 no hay vistas `dash.*`: cada indicador es una función pura de `src/domain/dashboards` sobre filas que cargan queries con alcance (`scopeSalesLineQuery` por línea, `scopeEngineerQuery`, `scopeGoalQuery` y los alcances existentes), porque los montos de línea ya tienen su única definición en `src/domain/pricing`. Una vista se crea, y se materializa, solo si una consulta lo exige. La venta del periodo es la versión aprobada vigente fechada en la primera aprobación del CV; con varios vendedores se acredita en partes iguales (decisión 2026-10-22). Las metas son mensuales (`dash.meta`); un quarter (Q1–Q4) o un año suma sus meses.

---

## 7. Contratos internos

No hay API pública. Las mutaciones son Server Actions. Los route handlers existen solo para descargas, salud y autenticación.

```ts
// src/features/sales-control/actions/submit-cv-version.ts
// Envía una versión en borrador a aprobación: genera solicitudes por área (+GG si supera el umbral).
"use server";
export async function submitCvVersion(input: SubmitCvVersionInput): Promise<ActionResult<{ requests: number }>> {
  const user = await requireUser();
  const data = submitCvVersionSchema.parse(input);
  await assertCan(user, "submit", { type: "CvVersion", id: data.versionId });
  return runInTransaction(async (tx) => { /* reglas de 2.3 */ });
}

type ActionResult<T> = { ok: true; data: T } | { ok: false; error: { code: ErrorCode; message: string } };
```

**Actions:**
- CV: `createCv`, `duplicateCv`, `createRenewalCv`, `updateCvHeader`, `upsertCvLines`, `upsertCvLeasing`, `submitCvVersion`, `decideApproval`, `createCvVersion`, `voidCv`, `updatePostSaleDetails` (datos posventa, §2.3), `updateCvWithholdings` (GROSS UP y RET DIMA, §2.3), `updateCvActivation` (rango de activación, §2.3), `updateCvLineMarks` (color de fila y seriales, §2.3), `updateCvBilling` (N° de factura y cobro, §2.3), `setCvFinalPrice` (precio final, §2.3), `uploadCvAttachment`, `deleteCvAttachment`. El factor por lote o tecnología se aplica en el editor (`applyFactorToDrafts`) y lo recalcula y valida `upsertCvLines` al guardar.
- Horas: `adjustHourBag`, `closeHourBag`, `renameHourBag`, `applyPendingHours`
- Tickets: `createTicket`, `upsertTicketTemplate`, `setTicketTemplateActive` (plantillas, §2.6), `upsertCannedResponse`, `setCannedResponseActive` (respuestas predefinidas, §2.6), `assignOwner`, `setTicketSchedule` (fecha programada, §2.6), `setTicketBags`, `createSubtask`, `updateSubtask`, `addComment`, `createProject`, `startTimer`, `pauseTimer`, `resumeTimer`, `stopTimer`, `addManualTimeEntry`, `deleteTimeEntry`, `changeTicketStatus`, `closeTicket`, `reopenTicket`, `setProjectStatus`, `uploadTicketAttachment`, `uploadTicketRequestAttachment`, `deleteTicketAttachment`, `setTicketAttachmentVisibility`, `setSlaBreachCause` (motivo del incumplimiento, §2.7), `answerTicketConformity` y `changeOwnPassword` (cliente, §2.11); segundo factor: `startTwoFactorDevice`, `confirmTwoFactorDevice`, `removeOwnTwoFactorDevice`, `forgetTrustedBrowsers` (cuentas con contraseña, ADR-05); solicitudes: `createTicketRequest`, `discardTicketRequest`, `withdrawTicketRequest` (`createTicket` recibe `requestId` y la enlaza); carga histórica: `importHistoricalTickets`; incidente mayor (§2.6): `createMajorIncident`, `updateMajorIncident`, `linkTicketToIncident`, `unlinkTicketFromIncident`, `createIncidentTickets`, `postIncidentUpdate`, `resolveMajorIncident`
- Inventario: `registerReceipt`, `dispatchItems`, `returnItems`, `findDispatchTicket`, `createTransfer`, `sendTransfer`, `receiveTransfer`, `cancelTransfer`, `requestAdjustment`, `requestManualAdjustment`, `decideAdjustment`, `submitInventoryCount`; almacenes: `upsertWarehouse`, `setWarehouseActive`
- Administración: CRUD de catálogos (`upsertSimpleCatalogItem` y `setSimpleCatalogItemActive` para áreas, ciudades, tecnologías, unidades, tipos de servicio y proveedores; `upsertCustomer`, `createCustomerGroup`, `upsertCustomerBranch`, `setCustomerBranchActive`, `upsertCustomerContact`, `shareCustomerContact`, `findContactDuplicates`, `transferCustomerContact`, `updateContactPersonPersonal` (correos y teléfonos personales de la persona, solo `canManageCommercialCatalogs`), `upsertProduct`, `markProductReviewed` y sus bajas), usuarios (`updateUserProfile`, `setUserActive`, `grantUserRole`, `revokeUserRole`), cuentas de clientes (`createCustomerAccount`, `updateCustomerAccount`, `removeCustomerTwoFactorDevice`, §2.11), `mapEntraGroup`, `unmapEntraGroup`, `changeCvCustomer` (§2.3, solo el administrador del sistema), `setParameter`, `setManualFxRate`, `sendTestMail`, `retryOutboxMessage`, `upsertSlaPolicy`
- Activos (§2.12): `registerAsset`, `registerAssetIntake` (varios con el escáner, §2.12), `findAssetBySerial` (antes de llenar el alta desde el QR del script), `registerComponent`, `assignAsset`, `returnAsset`, `confirmAssetReceipt`, `updateAssetItProfile`, `submitWorkshopOperation`, `createAssetRequest`, `decideAssetRequest`, `withdrawAssetRequest`, `fulfillAssetRequest`, `createAssetTransfer`, `sendAssetTransfer`, `receiveAssetTransfer`, `requestAssetDisposal`, `decideAssetDisposal`, `registerAccessoryMove` (ingreso, entrega o devolución de un accesorio por cantidad), `changeAssetCondition` (condición de un activo o pieza, §2.12), `changeAssetTag` (corregir la etiqueta, §2.12), `syncDevicesNow` (TI corre al momento la sincronización con Intune y Entra; una sola pasada a la vez); almacenes: `upsertAssetWarehouse`, `setAssetWarehouseActive`
- Notificaciones: `markInboxRead`, `subscribePush`, `unsubscribePush` (push por dispositivo, solo las propias)
- Tableros: `upsertGoal` (meta mensual por área o de la empresa; vacía la quita)
- Documentación: `createDocProject`, `updateDocProjectHeader`, `uploadDocument`, `deleteDocument`, `createDocLesson`, `updateDocLesson`; desde un ticket: `linkTicketDocProject`, `unlinkTicketDocProject`, `createTicketLesson`; desde un proyecto de tickets: `linkProjectDocProject`, `unlinkProjectDocProject`; fases: `upsertDocPhase`, `setDocPhaseActive`, `moveDocPhase`

**Route handlers:** `GET /api/cv/[versionId]/export.xlsx` (con authz) · `GET /api/cv/export.xlsx` (consolidado del listado de CV con sus filtros y orden; `canListCvs` y `scopeCvQuery`, decisión 2026-12-31) · `GET /api/tickets/attachments/[id]` (con authz) · `GET /api/cv/attachments/[id]` (con `canSeeCvAttachments`: quien ve costos del CV) · `GET /api/documentation/documents/[id]` (con authz) · `GET /api/inventory/receipts/[id].pdf` (con authz; carpeta `[file]`; con `?acta=1`, el acta de entrega de una salida a un CV con el cliente y los datos de quien recibe, decisión 2026-11-05) · `GET /api/dashboards/[board]/export.xlsx` (ventas, operación o inventario, con los filtros y la authz del tablero) · `GET /api/tickets/export.xlsx` (la lista de tickets con los filtros y el orden de la pantalla y, con `proyecto`, los de un proyecto; `canSeeTickets` y `scopeTicketQuery`) · `GET /api/customers/[id]/sla-report.xlsx` (informe mensual de SLA de un cliente, `canSeeTickets` y `scopeTicketQuery`, §2.7, decisión 2026-12-12) · `GET /api/customers/contacts.xlsx` (directorio de contactos con los filtros de la pantalla, `canBrowseContacts`, decisión 2026-11-06) · `GET /api/admin/access-review.xlsx` (revisión de accesos: cuentas, roles, último inicio de sesión, sin uso en 90 días y roles a mano; solo el administrador del sistema; ISO 27001 A.5.18, decisión 2026-11-04) · `GET /api/assets/handover/[operationId].pdf` (acta de entrega, con authz) · `GET /api/health/live` · `GET /api/health/ready` (BD y, si los adjuntos van a `FILES_ROOT`, su carpeta; HAProxy saca el nodo si falla) · `/api/auth/*`.

**Jobs:**
| Job | Cuándo | Qué hace |
|---|---|---|
| `fx.fetch-official` | Cada hora a los 15 min (el primero a las 00:15) mientras falte el TC de hoy | API de CUCU → `fx.tipo_cambio`, el vigente y el de mañana si ya se publicó; régimen flexible: compra = venta (implementado) |
| `mail.dispatch` | Cada minuto | Envía `notif.salida` (lotes de 50 con `SKIP LOCKED`) por Graph, o por Mailpit en desarrollo; reintento exponencial con tope de 6 h; tras 10 fallos o uno permanente lo marca fallido y avisa al administrador en la bandeja (implementado; ver `/admin/correo`) |
| `bags.check-thresholds` | Cada 30 min | Consumo proyectado de un ticket abierto mayor al saldo, una vez por ticket y bolsa (implementado; cada 30 min y no «tras cada cierre» para no acoplar la app a pg-boss). Los avisos de 80% y 100% no son job: se emiten en la transacción del movimiento que cruza el umbral (F2) |
| `bags.expire` | 00:05 diario (America/La_Paz) | Vence bolsas, registra `VENCIMIENTO` sin actor, avisa N días antes y el día del vencimiento, una vez cada aviso (implementado) |
| `sla.evaluate` | Cada 5 min | Recalcula el SLA de los tickets abiertos, avisa al 75% y escala a la gerencia al incumplir (implementado) |
| `timers.stale` | Cada 30 min | Contadores abiertos más de 10 h, un aviso por registro al ingeniero y al encargado (implementado) |
| `approvals.reminder` | 09:00 de lunes a viernes, salvo feriado nacional | Un aviso por aprobador con sus solicitudes pendientes de más de 24 h y la antigüedad de la más vieja; una vez por día (`recordado_en`) (implementado) |
| `renewals.notify` | 07:00 diario (America/La_Paz) | Líneas de versiones aprobadas vigentes (sin saldo inicial ni anulados) cuya vigencia cruza un umbral de `cv.aviso_renovacion_dias`: un aviso por CV a vendedores y gerentes del área; `cv.aviso_renovacion` evita repetirlo por linaje (implementado) |
| `security.watch` | Cada 5 min | Sobre el tramo de 5 min cerrado: avisa a los administradores del sistema (bandeja y correo) cuando una cuenta cruza 5 contraseñas fallidas en 15 min y de cada inicio de sesión con contraseña de la cuenta de emergencia; lee `audit.evento` (ISO 27001 A.8.16, decisión 2026-11-04; implementado) |
| `push.dispatch` | Cada minuto | Envía como push las entradas de la bandeja con `push_pendiente` (las marca `notify()` en la transacción del aviso, solo para los eventos de `PUSH_EVENTS` y usuarios con un dispositivo suscrito): reclama un lote con `SKIP LOCKED` y apaga la marca, envía a cada suscripción de un perfil activo y borra las que el servicio da por retiradas (404 o 410). El dispositivo muestra solo la etiqueta genérica del evento y abre su enlace interno, nunca el texto del aviso (regla 12). Mejor esfuerzo: sin reintentos, y lo de más de 24 h no sale. Sin llaves VAPID no envía (decisión 2026-12-09) |
| `assets.sync-devices` | 03:00 diario (America/La_Paz) | Lee los equipos de Intune y de Entra por Graph, los enlaza con los activos y actualiza su ficha de TI con un `CAMBIO_FICHA` por equipo que cambió; reemplaza la lista de dispositivos sin enlazar y deja la pasada en `activos.sincronizacion`; avisa a TI si el usuario principal de Intune no es el custodio. Sin `DEVICES_CLIENT_ID` no corre (§2.12) |
| `assets.warranty-notify` | 07:15 diario (America/La_Paz) | Activos fuera de `BAJA` cuya garantía cruza un umbral de `activos.aviso_garantia_dias`: un aviso por persona de `TI_ACTIVOS` con la lista; `activos.aviso_garantia` evita repetirlo por activo, umbral y fecha de fin (§2.12, decisión 2026-12-10; implementado) |
| `tickets.conformity-overdue` | 08:00 de lunes a viernes, salvo feriado nacional | Tickets `RESUELTO` con la conformidad `PENDIENTE` cuyo plazo (`tickets.conformidad_plazo_dias` días hábiles de su ciudad) venció: pasan a `SIN_RESPUESTA` con un UPDATE condicionado (reclamo idempotente) y un aviso agrupado por destinatario a quienes cierran (coordinadores del área; si no, gerentes; si no, el GG) con la lista «Listos para cerrar». Nunca cierra (§2.6, §2.11, decisión 2026-12-09) |

**Códigos de error:** `UNAUTHENTICATED`, `FORBIDDEN`, `VALIDATION`, `NOT_FOUND`, `CONFLICT`, `INVALID_STATE`, `INSUFFICIENT_BALANCE`, `INSUFFICIENT_STOCK`, `EXTERNAL_UNAVAILABLE`, `INTERNAL`. La interfaz traduce cada código a un mensaje que dice qué hacer.

---

## 8. Máquinas de estado

Viven en `src/domain/*/state-machine.ts`. La interfaz muestra solo las transiciones permitidas; el servidor vuelve a validar.

- **Versión de CV:** `BORRADOR → EN_APROBACION` (enviar) · `EN_APROBACION → APROBADA` (todas las áreas +GG aprueban) · `EN_APROBACION → OBSERVADA` (un rechazo; luego se crea una versión nueva en BORRADOR) · `APROBADA → REEMPLAZADA` (se aprueba una versión posterior) · `BORRADOR → ANULADA` · `APROBADA → ANULADA` (solo sin consumos ni despachos).
- **Solicitud de aprobación:** `PENDIENTE → APROBADA | RECHAZADA | CERRADA` (CERRADA si otra solicitud de la ronda fue rechazada).
- **Ticket:** `NUEVO → ASIGNADO → EN_PROGRESO ⇄ EN_ESPERA_CLIENTE` (SLA en pausa) · `EN_PROGRESO → RESUELTO` · `RESUELTO → EN_PROGRESO` (no conforme: el encargado o el cliente con su motivo, §2.11) · `RESUELTO → CERRADO` (descuento de horas; siempre por DIMA, decisión 2026-12-09; un «no conforme» del cliente sobre un `CERRADO` no cambia el estado) · `CERRADO → EN_PROGRESO` (reabrir con motivo; lo descontado queda firme) · `NUEVO | ASIGNADO → CANCELADO`.
- **Solicitud de ticket:** `PENDIENTE → ATENDIDA | DESCARTADA | RETIRADA` (descartar exige motivo; retira solo quien la pidió); todos terminales.
- **Incidente mayor:** `ACTIVO → RESUELTO` (con resumen; lleva sus tickets elegibles a `RESUELTO`, nunca a `CERRADO`); `RESUELTO` es terminal.
- **Contador:** `CORRIENDO ⇄ PAUSADO` · `CORRIENDO | PAUSADO → TERMINADO`. Cada transición se guarda en `tickets.evento_contador` con hora del servidor.
- **Bolsa:** `ACTIVA → AGOTADA` (saldo 0) · `AGOTADA → ACTIVA` (ajuste o versión con más horas) · `ACTIVA | AGOTADA → VENCIDA` · `ACTIVA | AGOTADA → CERRADA` (manual o línea quitada en una versión). `VENCIDA` y `CERRADA` son terminales. Un contrato por vigencia sin tope nunca pasa a `AGOTADA`.
- **Traspaso:** `BORRADOR → EN_TRANSITO → RECIBIDO | RECIBIDO_CON_DIFERENCIAS` · `RECIBIDO_CON_DIFERENCIAS → RECIBIDO` (llega lo que faltaba o se da de baja) · `BORRADOR → CANCELADO`.
- **Reserva:** `ACTIVA ⇄ CONSUMIDA` (despacho o devolución, ajuste por versión) · `ACTIVA → LIBERADA` (línea quitada, otro producto o CV anulado); con despachos, liberar recorta a lo despachado (`CONSUMIDA`).
- **Solicitud de ajuste:** `PENDIENTE → APROBADO | RECHAZADO` (rechazar exige comentario).
- **Activo (§2.12):** `EN_ALMACEN ⇄ ASIGNADO` (asignar, devolver) · `EN_ALMACEN → EN_TRANSITO → EN_ALMACEN` (traspaso) · `EN_ALMACEN | ASIGNADO → EN_REPARACION → EN_ALMACEN | ASIGNADO` · `EN_ALMACEN → BAJA` (aprobada). `BAJA` es terminal. La condición (`BUENO`, `DANO_LEVE`, `DANO_MODERADO`, `DANO_GRAVE`, `INOPERATIVO`) cambia libremente entre sus valores salvo en `BAJA`; no es un estado.
- **Componente:** `INSTALADO ⇄ SUELTO` (operación de taller) · `SUELTO → EN_TRANSITO → SUELTO` · `SUELTO → BAJA`.
- **Solicitud de activo:** `PENDIENTE → APROBADA → ATENDIDA` · `PENDIENTE → RECHAZADA | RETIRADA` · `APROBADA → RECHAZADA` (TI no puede atenderla, con motivo).
- **Traspaso de activos:** `EN_TRANSITO → RECIBIDO`; nace enviado, sin borrador, porque TI opera los dos extremos (decisión 2026-12-03).
- **Solicitud de baja:** `PENDIENTE → APROBADA | RECHAZADA`.

---

## 9. Principios y reglas de código

### SOLID aplicado
- **S:** una action por archivo; `split-by-business-hours.ts` solo parte intervalos.
- **O:** alertas, KPIs y tipos de job se registran en `*-registry.ts` sin tocar el motor que los ejecuta.
- **L:** `FileStore`, `MailSender` y `FxRateProvider` son intercambiables (misma firma, mismos errores).
- **I:** los componentes reciben tipos de presentación pequeños definidos en `types.ts`.
- **D:** `src/domain` recibe datos y un `Clock`; los servicios inyectan repositorios y proveedores.

### KISS / YAGNI / DRY
- KISS: monolito, pg-boss, Docker Compose, SharePoint para adjuntos.
- YAGNI: sin portal de clientes, ERP, multimoneda, delegación ni vistas materializadas prematuras.
- DRY con criterio: el mismo zod para formulario y action; la misma función de asignación para proyección y cierre. Se permite duplicar dos veces antes de abstraer.

### Patrones autorizados (otro patrón requiere justificación en el PR)
| Patrón | Dónde |
|---|---|
| Ledger (libro mayor) | `horas.movimiento`, `inv.movimiento` |
| State machine | CV, aprobación, ticket, contador, bolsa, traspaso |
| Strategy | Ponderación por modalidad, reloj de SLA, valoración de inventario |
| Policy / Specification | `src/server/authz` |
| Transactional outbox | `notif.salida` + `mail.dispatch` |
| Adapter | `GraphMailSender`, `CucuFxRateProvider`, `NfsFileStore`, `ExcelCvExporter` |
| Snapshot | Versiones de CV con datos de cliente congelados |
| Registry | Alertas, KPIs, jobs |
| Unit of Work | `runInTransaction()` |

**Anti-patrones prohibidos:** saldo sin su movimiento · `number` para dinero o factor · fechas sin zona horaria en la lógica de calendario · condiciones de visibilidad escritas a mano · lógica de negocio en componentes · Prisma en componentes o en `src/domain` · `utils.ts` cajón de sastre · barrels que re-exportan medio proyecto.

### Naming
| Elemento | Convención | Ejemplos |
|---|---|---|
| Archivos y carpetas | `kebab-case`, por lo que contienen | `allocate-ticket-hours.ts`, `cv-line-grid.tsx` |
| Componentes | `PascalCase` | `ApprovalInbox`, `HourBagRing` |
| Server Actions | verbo + objeto | `submitCvVersion`, `closeTicket` |
| Funciones puras de dominio | `compute*`, `to*`, `split*`, `allocate*` | `computeSaleFromFactor`, `splitByBusinessHours` |
| Booleanos | `is/has/can/should` | `isWithinBusinessHours`, `canApprove` |
| Unidades | sufijo obligatorio | `totalSaleUsd`, `balanceMinutes`, `saleFxRate` |
| Tablas y columnas | español `snake_case` vía `@@map`/`@map` | `horas.movimiento`, `tc_venta` |
| Enums | MAYÚSCULAS en español | `EN_APROBACION`, `STOCK_DIMA` |

Orden interno de un archivo: cabecera → imports (externos, `@/`, del propio módulo) → constantes → tipos locales → export principal → helpers privados. Un export principal por archivo. Al superar el límite, `actions.ts` pasa a `actions/` con un archivo por action y un `index.ts` que solo re-exporta.

### Cabecera
```ts
// src/domain/hours/allocate-ticket-hours.ts
// Asigna los intervalos de un ticket a sus bolsas por jerarquía, pondera por modalidad
// y redondea el total a 30 min. Regla normativa: AGENTS.md 2.6 y caso HORAS-01.
```

### Comentarios
```ts
// ❌ Calcula el factor                     ← repite el código
// ❌ Se corrigió el bug del redondeo       ← historia; va en git
// ❌ TODO: mejorar                         ← sin dueño ni issue
// ✅ POR QUÉ: en modo PRECIO guardamos el precio ingresado; el factor redondeado
//    puede no reproducirlo (caso PRECIO-01).
// ✅ TRAMPA: el feriado se evalúa en la ciudad del ticket, no la del ingeniero.
// ✅ REGLA: el redondeo a 30 min se aplica al total del ticket, nunca por intervalo (2.6).
```

### Herramientas
- **Biome**: única herramienta de lint y formato; `biome check` en CI y pre-commit (lefthook); `noExplicitAny` como error.
- **TypeScript**: strict, sin `any` (`unknown` + narrowing), tipos con `z.infer`, imports `@/`, sin `enum` de TS (uniones o enums de Prisma).
- **Fronteras**: `src/domain` no importa `src/server`, `src/features` ni `@prisma/client`. Un módulo de `features` no importa internals de otro; usa sus `queries/`.
- **Errores**: ninguna excepción silenciada; las actions devuelven `ActionResult`.
- **Migraciones**: solo con `prisma migrate`; el SQL adicional va en la misma migración; siempre compatibles hacia atrás con la versión anterior de la app (despliegue nodo a nodo).
- **Git**: trunk-based, ramas `feat/…` y `fix/…`, Conventional Commits, PRs < 400 líneas netas. Cada rama corre CI al subirla y entra a `main` por fast-forward solo con el CI en verde; nunca force push.
- **Dependencias**: justificadas en el PR; versiones fijadas con el lockfile de pnpm.

### Checklist antes de entregar
- [ ] Cabecera presente y veraz
- [ ] Límites de tamaño y fronteras de importación respetados
- [ ] `Decimal` para dinero, minutos enteros para tiempo
- [ ] Listados con `scope*Query`
- [ ] Cambios de saldo con su movimiento en la misma transacción
- [ ] Comentarios pasan el filtro
- [ ] Sin helpers, abstracciones ni dependencias no pedidas
- [ ] Tests de la regla tocada, con referencia al caso canónico
- [ ] Supuestos y dudas listados

---

## 10. Infraestructura y DevOps

Operación conjunta: **DIMANET** (virtualización, red, seguridad perimetral, NAS, respaldos) y **DIMASOFT** (aplicación, base de datos, CI/CD). Objetivo no negociable: **ninguna pérdida de información**.

> **Limitación actual:** un solo host ESXi y un solo NAS (con RAID, nivel por confirmar). No hay alta disponibilidad real ante la caída del host o del NAS. La redundancia interna protege contra fallas de VM, sistema operativo o proceso, y permite actualizar sin cortar el servicio. **La garantía de no perder datos es el respaldo continuo e inmutable en Azure desde el primer día.** Primera mejora recomendada: un segundo host.

### Topología (infraestructura real)
Ubuntu Server 26.04 en todas las VMs, red `172.22.12.0/24`, relojes en UTC. Docker usa `10.250.0.0/24` (docker0) y `10.251.0.0/16` (redes de compose). Dominio `kraken.dima.com.bo`; staging `stg-kraken.dima.com.bo` (solo red interna). Runbook y plantillas en `deploy/` (`deploy/README.md`).

| VM | IP | Contenido |
|---|---|---|
| `lpzvmkrkapp01` | 172.22.12.112 | Docker Compose (`deploy/app/compose.yml`): Next.js, worker, HAProxy (TLS en :443, base por :5000), keepalived en el sistema. Aún no creada |
| `lpzvmkrkapp02` | 172.22.12.113 (reservada) | Igual que app01; después |
| IP virtual | 172.22.12.206 | keepalived entre los nodos de app |
| `lpzvmkrkdb01` | 172.22.12.114 | PostgreSQL 18.6 **nativo** con Patroni 4.1.5 y etcd, clúster `kraken`; API de Patroni en :8008 |
| `lpzvmkrkdb02` | por definir | Réplica del clúster; después. No habrá db03 por ahora |
| `lpzvmkrkops01` | 172.22.12.116 | pgBackRest por SSH con cron, monitoreo propio en `/opt/monitoring` (Prometheus, Alertmanager, Grafana), runner de GitHub |
| `lpzvmkrkstg01` | 172.22.12.117 | Staging en un solo nodo (`deploy/staging/compose.yml`): mismas imágenes, Postgres 18 propio |

- Base `kraken`: `kraken_migrator` es el dueño (DDL; solo lo usa el servicio `migrate`) y `kraken_app` solo DML; `kraken_lectura` es opcional. `btree_gist` y `pg_stat_statements` ya están en `public`.
- Aplicación activo-activo cuando exista app02; HAProxy revisa `/api/health/ready`. Los nombres de los servidores del backend `app` son los de `deploy/hosts/production` (el despliegue los drena por nombre).
- Patroni elige y cambia el primario; la aplicación siempre se conecta por el HAProxy del nodo (`:5000`, chequeo `/primary` en :8008).
- Internet: el FortiGate publica solo el 443 hacia la IP virtual y el HAProxy del nodo termina TLS (`/etc/kraken/tls/kraken.pem`). BD y operaciones no están expuestas. Acceso condicional de Entra con MFA fuera de la red.
- Logs: Alloy está en el perfil `logs` de los compose hasta que Loki tenga destino.

### Respaldos
> **Pendiente de adaptar:** la infraestructura real usa pgBackRest por SSH con cron desde `lpzvmkrkops01`; `deploy/backup/`, `deploy/scripts/restore-test.sh` y la recuperación en Azure (`deploy/azure/dr*`, `deploy/dr/`) se escribieron para TLS, timers de systemd y Postgres 16. Las metas de abajo siguen vigentes.

| Mecanismo | Frecuencia | Destino | Retención |
|---|---|---|---|
| WAL continuo (pgBackRest `archive-async`) | Segundos | NAS + Azure Blob | Toda la ventana de retención (PITR) |
| Completo | Semanal, domingo 02:00 | NAS + Azure | 8 semanas local · 12 meses Azure |
| Diferencial | Diario 02:00 | NAS + Azure | 14 días |
| Adjuntos (SharePoint) | Versionado y retención de M365 | SharePoint | Según la política de retención de DIMA |
| Snapshot de VMware | Antes de cada actualización | Datastore | Se borra tras validar (no es respaldo) |

- Azure Blob con **inmutabilidad por versión** (`deploy/azure/backup.bicep`): pgBackRest reescribe sus índices y su `expire` borra, y cada versión anterior queda protegida 12 meses; credencial de escritura solo en `ops-01`, sin permiso de borrar versiones.
- Respaldos cifrados (clave fuera del NAS). Las claves de cifrado, las SAS y los env de la app se **custodian en un Key Vault** con protección de purga (`deploy/scripts/escrow-secrets.sh`): sin ellos, el respaldo en Azure no se puede usar si se pierde el host.
- **Restauración de prueba mensual** automatizada en `stg-01` desde el NAS y desde Azure, verificando conteos y el último movimiento, y midiendo cuánto tarda.

| Escenario | RPO | RTO |
|---|---|---|
| Cae una VM de app | 0 | Segundos |
| Cae el primario de BD | 0 (réplica síncrona) | < 1 min |
| Corrupción o borrado por error | 0 (PITR) | 1–2 h |
| Cae el host o el NAS | Segundos (último WAL en Azure) | 4 h (levantar en Azure) |

**DR en Azure (en frío):** procedimiento ensayado con Bicep y un script (`deploy/azure/dr.bicep`, `deploy/scripts/dr-restore.sh`; runbook en `deploy/README.md`): crear la VM, traer los secretos del Key Vault, restaurar el repo2 al último WAL, levantar la app de un nodo con las mismas imágenes y cambiar el DNS; el script deja un informe con la duración de cada paso. Se ensaya dos veces al año en modo `ensayo` (sin archivar WAL ni correr el worker, para no tocar producción).

### CI/CD
PR → biome · typecheck · tests de dominio · integración con Postgres · build · E2E (`.github/workflows/ci.yml`) → merge a `main` (rama troncal) → imágenes `app` y `worker` en GHCR etiquetadas con el commit → staging (`pnpm migrate:deploy` + nodo) → aprobación manual del entorno `production` → producción: `haproxy.cfg` validado en todos los nodos y recargado con HUP si cambió → migración compatible hacia atrás → drenar `app-01`, actualizar, verificar → drenar `app-02`, actualizar, verificar (`.github/workflows/deploy.yml` y `deploy/scripts/deploy.sh`). Ganchos locales con lefthook: Biome antes de cada commit; tipos y tests antes de cada push. **Limitación actual:** hasta que exista el runner de `ops-01`, `deploy.yml` solo corre a mano (`workflow_dispatch`); CI corre en cada PR y en cada push a `main`.
- Runner autoalojado en `lpzvmkrkops01` con la etiqueta `ops-01` (sin puertos de entrada). `deploy.sh` entra por SSH a los nombres de `deploy/hosts/<entorno>`; el `~/.ssh/config` del usuario `deploy` en ops01 los resuelve a su IP.
- Entornos: desarrollo (Compose local con Postgres y correo falso), staging y producción.
- Observabilidad: logs JSON con `requestId` (a Loki cuando tenga destino); métricas de HAProxy en `:8404/metrics` para el Prometheus de `/opt/monitoring`.

### Secretos
| Variable | Uso |
|---|---|
| `DATABASE_URL`, `MIGRATION_DATABASE_URL` | Usuario de la app (sin DDL) y usuario de migraciones |
| `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL` | Sesiones |
| `TRUSTED_PROXIES` | IP o rangos CIDR de los proxies propios: la IP del FortiGate, las IPs de los nodos de app y los rangos de Docker `10.250.0.0/24` y `10.251.0.0/16` (el HAProxy local llega al contenedor desde la red de Docker). Da la IP real del cliente para el límite de intentos de login (guardado en `auth.rate_limit`, compartido entre nodos) y la auditoría |
| `ENTRA_TENANT_ID`, `ENTRA_CLIENT_ID`, `ENTRA_CLIENT_SECRET` | Inicio de sesión (permisos delegados). URI de redirección en Entra: `{BETTER_AUTH_URL}/api/auth/callback/microsoft`. Configuración de token: notificación `groups` (grupos de seguridad, token de id, Id. de grupo); cada grupo se mapea a rol + área en `/admin/grupos-entra` y los roles de origen ENTRA se recalculan en cada inicio de sesión (`src/server/entra/sync-entra-roles.ts`) |
| `SUPERADMIN_EMAIL`, `SUPERADMIN_PASSWORD` | Solo los lee `pnpm db:seed:admin` (contraseña de 12+ caracteres); la app nunca los usa |
| `GRAPH_CLIENT_ID`, `GRAPH_CLIENT_SECRET`, `MAIL_SENDER` | Correo (registro de app separado, solo `Mail.Send`, limitado al buzón) |
| `FX_API_URL` | API del tipo de cambio |
| `APP_ENV` | `production` (por defecto, también si falta o tiene otro valor) o `staging`. Las dos imágenes corren con `NODE_ENV=production`; solo con `staging` el correo va a Mailpit (`MAILPIT_URL`) y los adjuntos a `FILES_ROOT` aunque haya Graph o SharePoint configurados, y la interfaz muestra «Entorno de pruebas» (`src/server/app-env.ts`). En producción nada cambia: sin Graph el worker no arranca |
| `MAILPIT_URL` | Desarrollo: Mailpit (por defecto `http://localhost:8025`) cuando Graph no está configurado. Staging: el servicio `mailpit` del compose (`http://mailpit:8025`) |
| `E2E_BASE_URL` | Solo pruebas: servidor bajo prueba de Playwright (por defecto `http://localhost:3100`) |
| `SHAREPOINT_CLIENT_ID`, `SHAREPOINT_CLIENT_SECRET`, `SHAREPOINT_DRIVE_ID`, `SHAREPOINT_FOLDER` | Adjuntos en SharePoint (registro de app separado con `Sites.Selected`, escritura solo sobre el sitio de Kraken; usa `ENTRA_TENANT_ID`) |
| `DEVICES_CLIENT_ID`, `DEVICES_CLIENT_SECRET` | Sincronización de la ficha de TI (§2.12): registro de app separado, solo lectura, con `DeviceManagementManagedDevices.Read.All` y `Device.Read.All` y consentimiento de administrador (lo administra DIMASOFT; usa `ENTRA_TENANT_ID`). Sin ellos el job `assets.sync-devices` no corre |
| `VAPID_SUBJECT`, `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY` | Push de la bandeja (decisión 2026-12-09): `mailto:` del buzón de servicio y el par de llaves (`pnpm exec web-push generate-vapid-keys`), uno por entorno. La pública llega al navegador desde el servidor, no como `NEXT_PUBLIC_*`, porque staging y producción usan la misma imagen. Cambiar las llaves invalida las suscripciones. Sin ellas no hay push |
| `FILES_ROOT` | Alternativa a SharePoint: carpeta o montaje de adjuntos; en staging, el volumen `files` del compose (`/var/lib/kraken/files`); en desarrollo, sin nada configurado, `./.files` |

Nunca en el repositorio (`.env.example` documentado). En los servidores: `/etc/kraken/*.env`, fuera del proyecto, con dueño `root:deploy` y permisos 640 (`deploy.sh` corre `docker compose` como `deploy`, que lee los `env_file`); el certificado `/etc/kraken/tls/kraken.pem`, `root` y 600. `deploy.sh` copia a `/opt/kraken/` solo los archivos del compose del entorno y escribe `KRAKEN_TAG` en `/opt/kraken/.env`; nunca toca `/etc/kraken`. Los secretos de Entra se rotan con una alerta 30 días antes de vencer.

---

## 11. Testing

| Nivel | Herramienta | Cubre |
|---|---|---|
| Dominio | Vitest | Precio y factor, partición por horario y feriados, ponderación, asignación y redondeo, aprobadores, SLA, máquinas de estado. **Mínimo 95% en `src/domain`.** |
| Propiedades | fast-check | Consumos ≤ saldo; partir y volver a sumar conserva los minutos; el redondeo nunca reduce el total. |
| Integración | Vitest + Testcontainers | Actions con authz, triggers, CHECK, exclusión de solapamientos, outbox. |
| Concurrencia | Testcontainers | Dos cierres simultáneos sobre la misma bolsa: uno gana; nunca saldo negativo. |
| Autorización | Vitest (tabla de casos) | Cada fila de 2.9. |
| Golden | Vitest + ExcelJS | Exportación celda por celda. |
| E2E | Playwright | CV → aprobación en paralelo → bolsa → ticket con contador → cierre con descuento. OIDC de prueba en CI. |
| Recuperación | Script mensual | Restaurar el respaldo en staging y verificar. |

---

## 12. Roadmap

Duraciones estimadas para un desarrollador asistido por Claude; DIMANET prepara la infraestructura en paralelo durante F0. [OPUS] = diseño o lógica delicada; [SONNET] = implementación sobre un patrón existente.

**F0 · Fundaciones e infraestructura (~3 semanas)**
- VMs, VLANs, Patroni + etcd, HAProxy + keepalived, pgBackRest a NAS y Azure, publicación por FortiGate/Radware [OPUS diseño, SONNET archivos] — plantillas y runbook en `deploy/` (sin validar en VMs: ver `deploy/README.md`)
- Repositorio, tooling (Biome, lefthook, Vitest, Playwright), CI con runner, Compose de desarrollo [SONNET] — hecho; CI en GitHub Actions con `vars.CI_RUNNER`
- Esquemas `auth` y `core`, Better Auth + Entra, grupos → roles, authz con los tests de 2.9 [OPUS] — hecho; sesión de 12 h
- Auditoría, outbox + Graph, job de TC y panel [SONNET] — hecho (`/admin/auditoria`, `/admin/correo`, `/admin/tipo-cambio`)
- Catálogos base con carga inicial desde la hoja "Listas" de las plantillas [SONNET] — `pnpm db:seed:base` (unidades, áreas, tecnologías y tipos de servicio; sin "Ninguno", sin el área "Otro / Externo" y sin las listas de personas, que entran por Entra ID)
- *Sale cuando:* login con cuenta de DIMA, TC del día visible, correo de prueba recibido y restauración en staging funcionando.

**F1 · Control de Venta (~4 semanas) · primera salida a producción**
- `src/domain/pricing` con PRECIO-01 y redondeos [OPUS]
- Esquema `cv`, numerador, triggers [OPUS]
- Editor: cabecera, grilla con lotes, pegar desde Excel, totales, duplicar, leasing [SONNET]
- Versiones, comparador, aprobación en paralelo con umbral (APROB-01) [OPUS reglas, SONNET UI]
- Exportación a Excel con test golden [SONNET]
- Listados con alcance, bandeja de aprobaciones, notificaciones [SONNET]
- *Sale cuando:* los comerciales crean CV reales, los gerentes los aprueban y administración acepta el Excel. Se deja de crear CV en Excel.

**F2 · Bolsas de horas y calendario (~2 semanas)**
- `src/domain/calendar` con pruebas de propiedades [OPUS]
- Esquema `horas`, libro, bolsas al aprobar, ajustes por versión [OPUS]
- Catálogos de horarios y feriados, vistas de bolsas, alertas [SONNET]
- Carga de bolsas vigentes al arranque [SONNET]
- *Sale cuando:* cada CV aprobado con horas tiene su bolsa con saldo y alertas, y las bolsas vigentes están cargadas.

**F3 · Tickets, tiempos y SLA (~4 semanas) · segunda salida a producción**
- `allocateTicketHours` (HORAS-01 + propiedades) [OPUS] — hecho (`src/domain/hours/allocate-ticket-hours.ts`)
- Cierre transaccional con bloqueo, test de concurrencia, reapertura con reversos [OPUS] — hecho (`closeTicket`, `reopenTicket`, con sus diálogos en el detalle)
- Tickets, proyectos, subtareas, kanban, detalle, jerarquía arrastrable [SONNET] — hecho (`/tickets`, `/tickets/[id]`, `/tickets/proyectos`; adjuntos en SharePoint con `FileStore`; vista de horas del CV para el ingeniero)
- Contador por eventos, registros manuales, contadores olvidados [SONNET] — hecho
- SLA: políticas, reloj, pausas y alertas [OPUS reloj, SONNET UI] — hecho (`computeSla`, `/admin/sla`, semáforo)
- E2E del recorrido bolsa → ticket → contador → cierre con descuento (`tests/e2e/tickets.spec.ts`) — hecho
- Solicitudes de ticket: cualquier usuario pide, el coordinador crea el ticket o descarta, el solicitante sigue el estado (§2.6) [SONNET] — hecho (`/solicitudes`, `/tickets/solicitudes`, avisos desde `applyStatusChange`, E2E `tests/e2e/ticket-requests.spec.ts`)
- Gestión de proyectos (decisión 2026-11-19): detalle del proyecto con alta de ticket prellenada y sus bolsas [SONNET] — hecho, con su resumen y la vista de lista de tickets (E2E `tests/e2e/projects.spec.ts`); exportar la lista a Excel (`/api/tickets/export.xlsx`, botón «Excel» en la vista de lista) — hecho; carga histórica de trabajo previo en una grilla — hecho (ver abajo)
- Carga histórica de trabajo previo (decisión 2026-11-19): `tickets.ticket.es_historico` y `ref_anterior` (única, hace idempotente la carga) y la validación pura de las filas (`parseHistoricalRows`: una fila por tramo, filas con la misma referencia son un ticket) [OPUS] — hecho; `importHistoricalTickets` (cada ticket en su transacción, idempotente por referencia; con fechas reales, tramos manuales a nombre del ejecutor sin marca de tardío, sin SLA ni avisos, y el cierre normal que descuenta de la bolsa) — hecho; grilla `/tickets/carga-historica` (E2E `tests/e2e/historical-load.spec.ts`) — hecho
- Documentación desde el ticket (M2, decisión 2026-12-09): enlace con proyectos de documentación del cliente y lecciones escritas desde el ticket (`tickets.ticket_documentacion`, pestaña Documentación, «Desde el ticket» con su código, grupo «Lecciones» de la búsqueda global; E2E `tests/e2e/ticket-docs.spec.ts`) [SONNET] — hecho; el proyecto de tickets enlaza su documentación y sus tickets la heredan (decisión 2026-12-10; `tickets.proyecto_documentacion`, pestaña Documentación del proyecto, «Proyectos de tickets» en la documentación, `LinkedItems`; E2E `tests/e2e/project-docs.spec.ts`) — hecho; lecciones relacionadas en el ticket (decisión 2026-12-10; `rankRelatedLessons`, `getRelatedLessons`; E2E `tests/e2e/related-lessons.spec.ts`) — hecho
- Plantillas de ticket por área con sus subtareas (decisión 2026-12-09): datos, permisos y actions [SONNET] — hecho; gestión en `/admin/plantillas-ticket` — hecho; uso al crear el ticket (`loadTemplateSubtasks`, «Plantilla (opcional)» en el alta, E2E `tests/e2e/ticket-templates.spec.ts`) — hecho
- SLA propio por cliente (decisión 2026-12-12): `sla_politica.cliente_id`, `resolveSlaPolicy`, pestaña «SLA» en la ficha del cliente y lista en `/admin/sla` (integración en `tests/integration/ticket-sla.int.test.ts`) [SONNET] — hecho
- Motivo del incumplimiento del SLA (decisión 2026-12-12): `sla_medicion.causa_incumplimiento`, «Indicar motivo» en el detalle del ticket y «Causas de incumplimiento» en el tablero de operación y su Excel (`slaBreachCauses`; integración en `tests/integration/operations-dashboard.int.test.ts`) [SONNET] — hecho
- «SLA por vencer» en el tablero de operación (decisión 2026-12-12): `toSlaWatchlist`, `loadSlaWatchlist` y su panel (integración en `tests/integration/ticket-sla.int.test.ts`) [SONNET] — hecho
- Uso de la espera del cliente en el tablero de operación (decisión 2026-12-12): `toCustomerWait`, `summarizeCustomerWait`, `loadCustomerWait`, su panel y su hoja (integración en `tests/integration/operations-dashboard.int.test.ts`) [SONNET] — hecho
- Informe mensual de SLA por cliente (decisión 2026-12-12): `summarizeSlaReport`, `getCustomerSlaReport`, `/api/customers/[id]/sla-report.xlsx` y «Informe mensual» en la pestaña «SLA» del cliente (integración en `tests/integration/customer-sla-report.int.test.ts`) [SONNET] — hecho
- Respuestas predefinidas por área para los comentarios (decisión 2026-12-10): `tickets.respuesta_predefinida`, variables con `fillCannedResponse`, gestión en `/admin/respuestas-predefinidas` y «Respuesta predefinida» en la pestaña Comentarios (E2E `tests/e2e/canned-responses.spec.ts`) [SONNET] — hecho
- Incidente mayor liviano (decisión 2026-12-10): `tickets.incidente_mayor`, `planIncidentResolution`, permisos con su tabla, tickets por cliente, actualizaciones replicadas como comentario público con aviso al portal, resolución en bloque sin cerrar, `/tickets/incidentes` y aviso en el Inicio del portal (integración `tests/integration/major-incidents.int.test.ts`, E2E `tests/e2e/major-incident.spec.ts`) [OPUS] — hecho
- «Programado para» (decisión 2026-12-31): `ticket.programado_para`, reloj del SLA y duración desde esa fecha, campo en el alta y «Programar» en el detalle (integración en `tests/integration/ticket-sla.int.test.ts`, E2E `tests/e2e/ticket-schedule.spec.ts`) [OPUS] — hecho
- *Sale cuando:* los ingenieros registran todo en tickets y gerencia valida el descuento contra un cálculo manual en al menos 10 tickets reales.

**F4 · Inventario y POS (~3–4 semanas)**
- Esquema `inv`, libro, costo promedio, seriales, reservas [OPUS] — hecho (valor total + promedio derivado; libro de reservas; `lockStocks` en un solo orden)
- Ingresos, salidas, traspasos en dos pasos, ajustes con aprobación, kardex [SONNET] — hecho (`/inventario`, kardex, `/inventario/ingresos/nuevo` con pegar desde Excel, traspasos, ajustes, devoluciones, `/admin/almacenes`)
- POS para tablet con mosaicos de productos, lector o cámara y comprobante PDF [SONNET] — hecho (`/inventario/pos`, `/api/inventory/receipts/{id}.pdf`; la cámara exige https y `Permissions-Policy: camera=(self)`; marco `pos-workspace.tsx` y mosaicos `product-tile-grid.tsx`, compartidos con traspaso, ingreso y conteo)
- Toma de inventario inicial [operación] — herramientas listas: ingreso de origen «inventario inicial» y conteo físico (`/inventario/conteo`); el inventario real se carga al desplegar en producción
- E2E del recorrido ingreso → traspaso → reserva → POS → comprobante (`tests/e2e/inventory.spec.ts`, proyecto tablet) — hecho
- *Sale cuando:* el stock del sistema coincide con el conteo físico en los tres almacenes.

**F5 · Tableros y KPIs (~2–3 semanas)**
- Taller con gerencia: KPIs, KGIs y metas [negocio] — gerencia dejó la definición al equipo (2026-10-22): v1 con la propuesta de §6, se ajusta con el uso
- Vistas `dash.*` con tests de cálculo [OPUS] — hecho como funciones puras (`src/domain/dashboards`) sobre queries con alcance, sin vistas (§6); `dash.meta` para las metas
- Tableros por rol, filtros, exportación [SONNET] — hecho (`/tableros/ventas`, `/tableros/operacion`, `/tableros/inventario`, `/tableros/metas`, franja «Este mes» en `/inicio`, exportación a Excel; Recharts; datos demo en `db:seed:dev`; E2E `tests/e2e/dashboards.spec.ts`)
- Desempeño por ingeniero: listado ordenable por columna y detalle con sus tickets, exportación a Excel del listado y del detalle (`?ingeniero=`), enlace «Mi desempeño» en el Inicio del ingeniero (`/tableros/ingenieros`, decisión 2026-11-03) [SONNET] — hecho; atenciones del ingeniero y del equipo y pestaña «Carga de la semana» con el calendario de tickets por día (decisión 2026-12-10; `toAttentionDays`, `getTeamActivity`, `getWeeklyLoad`, E2E `tests/e2e/engineer-workload.spec.ts`) — hecho
- *Sale cuando:* cada gerente usa su tablero en la reunión semanal.

**F6 · Endurecimiento y continuidad (~2 semanas)**
- Revisión de seguridad (authz, cabeceras, sesiones, permisos de Graph y de BD) [OPUS] — hecho (límite de login por IP real detrás de los proxies y guardado en la base, tokens OAuth cifrados y alcances mínimos, CSP y cabeceras, bordes de authz de Administración y adjuntos, `migrate.env` separado, `kraken_lectura` sin `auth`, Patroni con autenticación y réplica síncrona estricta, `pnpm audit` sin avisos altos en runtime salvo los aceptados en `pnpm-workspace.yaml`)
- Ensayo completo de DR en Azure midiendo el RTO real [OPUS + DIMANET] — herramientas listas (`deploy/azure/*.bicep`, `deploy/scripts/dr-restore.sh` con informe de RTO, custodia de secretos en Key Vault, prueba mensual también desde Azure); el ensayo lo ejecuta DIMANET
- Manuales cortos por rol y videos [SONNET] — manuales hechos dentro de la app (`/ayuda`, uno por rol en `src/features/help/manuals`); los videos se graban con los datos demo cuando gerencia valide los manuales
- *Sale cuando:* el sistema se recupera en Azure dentro del RTO y gerencia firma la aceptación.

**PWA (decisión 2026-12-07)**
- Kraken instalable: manifiesto, íconos, service worker solo de estáticos, página sin conexión, áreas seguras y «Instalar Kraken» [SONNET] — hecho (E2E `tests/e2e/pwa.spec.ts`)
- Notificaciones push desde la bandeja (`notif.suscripcion_push`, llaves VAPID, `web-push`; en iOS solo con la app instalada, 16.4+) [OPUS diseño, SONNET UI] — hecho (job `push.dispatch`, «Recibir avisos en este dispositivo» en la campana, E2E en `tests/e2e/pwa.spec.ts`); falta probar la entrega en Android y iPhone desde staging
- *Sale cuando:* se instala desde staging en Android, iOS, Windows y Linux y el inicio de sesión con Entra vuelve a la app instalada en iPhone.

**F7 · Documentación por proyecto (~1 semana)**
- Esquema `doc`, permisos y catálogo de fases en `/admin/fases-documentacion` [SONNET] — hecho
- Proyectos con su cabecera: listado, alta y edición (`/documentacion`) [SONNET] — hecho
- Documentos por fase en SharePoint: subir, descargar y quitar [SONNET] — hecho (E2E `tests/e2e/documentation.spec.ts`)
- Lecciones aprendidas por fase como `.txt` con editor enriquecido [SONNET] — hecho (botón «Lección aprendida» en cada fase, editor con barra de formato, E2E en `tests/e2e/documentation.spec.ts`)
- Credenciales de SharePoint (registro de app con `Sites.Selected`, permiso de escritura sobre el sitio, id de la biblioteca): guía en `deploy/README.md` («SharePoint para adjuntos y documentación») [DIMASOFT]
- *Sale cuando:* los proyectos en curso tienen su documentación por fase en Kraken y se ve en la biblioteca de SharePoint.

**F8 · Portal de clientes (§2.11, ~2 semanas)**
- Rol `CLIENTE`, empresa en el perfil, configuración del portal por cliente, sesión aislada y acceso con contraseña [OPUS] — hecho
- Alta y edición de la cuenta del cliente en `/admin/usuarios` con su contraseña y su configuración [SONNET] — hecho (`/admin/usuarios/clientes/nueva`; el rol `CLIENTE` no se asigna a mano ni por Entra)
- Navegación del cliente (Inicio y Tickets), listado y detalle de sus tickets con horas descontadas [SONNET] — hecho (`/cliente`, `/cliente/tickets`; `scopeCustomerTicketQuery`; `/inicio` lo redirige)
- Bolsas, solicitudes, comentarios y adjuntos según la configuración de su empresa [SONNET] — bolsas hechas (`/cliente/bolsas`, `scopeCustomerHourBagQuery`); solicitudes hechas (`/cliente/solicitudes`, `tickets.solicitud.cliente_id`; su ticket debe ser de esa empresa); comentarios y adjuntos hechos (`canCommentTicket` con la empresa del ticket; lo que escribe el cliente es público)
- *Sale cuando:* un cliente piloto sigue sus tickets en Kraken sin ver nada interno.

**F9 · Inventario de activos (§2.12, ~4 semanas)**
- Especificación en este archivo y caso ACTIVOS-01 (§15.6) [OPUS]
- Esquema `activos`, triggers y `CHECK` de ubicación, rol `TI_ACTIVOS`, catálogos base (categorías con ranuras, tipos de componente) [OPUS] — hecho (`prisma/schema/assets.prisma`, `prisma/sql/assets.sql`, `prisma/seed/asset-catalogs.ts`; solicitudes, traspasos y bajas entran con su entrega)
- Dominio `src/domain/assets`: máquinas de estado, `validateWorkshopOperation`, `toConfigurationSummary`, `buildTrajectory` [OPUS] — hecho, con ACTIVOS-01 en `tests/canon/activos-01.test.ts`
- Authz: `canOperateAssets`, `canSeeAssetCosts`, `canDecideAssetRequest`, `scopeAssetQuery`, `scopeAssetRequestQuery` con su tabla de tests [OPUS] — hecho (`asset-permissions.ts`, `scope-asset-query.ts`, `tests/authz/asset-permissions.test.ts`; `scopeAssetRequestQuery` hecho con las solicitudes)
- Almacenes de activos en `/admin/almacenes-activos`; alta de activos y componentes (formulario, lector o cámara, pegar desde Excel para la carga inicial) [SONNET] — alta hecha (`/activos/nuevo`, `registerAsset`; listado con alcance en `/activos`); almacenes en `/admin/almacenes-activos` y tipos de equipo, ranuras y tipos de pieza en `/activos/catalogo` (TI) hechos; carga inicial pegando desde Excel (`/activos/carga`, `parseAssetImportRows`, `importAssetRows`) y cámara para leer etiqueta o serial en el buscador y en el alta hechos
- Asignar y devolver con acta PDF, confirmación de recepción y «Mis activos» (`/mis-activos`) [SONNET] — entregar, devolver y confirmar hechos desde la ficha (`assignAsset`, `returnAsset`, `confirmAssetReceipt`; la persona ve sus equipos en `/activos` y quien ve los de otros, TI, gerencia, Administración o gerente de área, los suyos y sus accesorios en la pestaña «Mis activos», `/activos/mios`, decisión 2026-12-05); acta PDF hecha (`/api/assets/handover/{operationId}.pdf`, desde el historial de la ficha)
- Ficha del activo (`/activos/[id]`): anatomía del equipo en SVG con sus ranuras, ficha de TI con semáforos (fuera de dominio, sin cifrar) y línea de tiempo [SONNET] — hecho (anatomía con una casilla por ranura, ficha de TI con semáforo, datos del equipo con el costo solo para quien lo ve y el historial del libro con el alta y sus piezas en una línea; `getAssetDetail`, `describeMovement`); TI edita la ficha de TI y cada cambio es un `CAMBIO_FICHA` con solo lo que cambió (`updateAssetItProfile`)
- Mesa de taller (arrastrar piezas entre dos equipos y la bandeja del almacén, con antes y después) y recorrido de una pieza en carriles [OPUS validación, SONNET UI] — hecho (`/activos/taller` con `submitWorkshopOperation`; `/activos/piezas/[id]`, que se abre desde cada pieza de la anatomía)
- Solicitudes con aprobación del gerente y atención de TI; traspasos entre almacenes; bajas [SONNET] — hecho (`/activos/solicitudes`, `/activos/traspasos`, `/activos/bajas`; accesorios por cantidad en `/activos/accesorios`)
- Tablero de activos (`/tableros/activos`) y búsqueda global por etiqueta y serial [SONNET] — tablero hecho (`summarizeAssetFleet`, foto de hoy: estados, tipo, ciudad, dominio, cifrado, garantías, antigüedad, recepciones y solicitudes pendientes; lo ven quienes ven todos los activos); búsqueda global hecha (`searchAssets`: grupos Activos y Piezas, cada quien encuentra lo que ve)
- Sincronización de la ficha de TI con Intune y Entra (decisión 2026-12-03): esquema, `matchDevices` y `diffItProfile` [OPUS] — hecho; adaptador de Graph, job `assets.sync-devices`, movimientos y avisos [SONNET] — hecho (`src/server/assets/device-sync/`); fuente en la ficha, «Sin enlazar» con enlace a mano y cobertura en el tablero [SONNET] — hecho (`/activos/sin-enlazar`, `linkUnlinkedDevice`, campos del directorio de solo lectura); «Sincronizar ahora» para TI — hecho (`syncDevicesNow`)
- Aviso a TI de garantías por vencer (decisión 2026-12-10): `dueWarrantyNotices`, job `assets.warranty-notify`, `activos.aviso_garantia` y el parámetro `activos.aviso_garantia_dias` [SONNET] — hecho
- E2E: alta → asignación → confirmación → intercambio de RAM → historial de ambos equipos [SONNET] — hecho (`tests/e2e/assets.spec.ts`)
- Registro de laptops y desktops con un script de PowerShell y su QR (decisión 2026-12-05) [SONNET] — hecho (`public/scripts/registrar-equipo.ps1`, `src/domain/assets/device-scan/`, «Leer QR» y «Pegar datos» en `/activos/nuevo`, serial único en el alta; E2E `tests/e2e/asset-device-scan.spec.ts`)
- *Sale cuando:* todo el parque de laptops está cargado con sus piezas, cada persona confirmó sus activos y TI registra los intercambios en Kraken.

---

## 13. Cómo trabajar en este repositorio (agentes)

- Antes de una tarea, ubica su fase y tarea en la sección 12 y lee las secciones de reglas que aplican.
- Una tarea del roadmap por sesión. Si la tarea toca otra fase, detente y avisa.
- Las tareas [OPUS] tocan lógica delicada: propón primero el diseño, las interfaces y los tests; implementa tras la confirmación.
- Nunca fusiones código de `src/domain` sin sus casos canónicos pasando.
- Ante un bug: primero un test que lo reproduzca, después el arreglo.
- Entrega: archivos completos + tests + supuestos tomados + dudas abiertas.
- Si una decisión contradice este archivo, propón el cambio a este archivo en el mismo PR.

---

## 14. Riesgos y decisiones abiertas

| Riesgo | Impacto | Mitigación |
|---|---|---|
| Un solo host y un solo NAS | ALTO | Respaldo continuo e inmutable en Azure desde F0, DR ensayado, discos de BD separados, propuesta de un segundo host |
| Reglas de horas mal entendidas | ALTO | Casos canónicos validados por gerencia antes de F3; validación manual en tickets reales |
| Resistencia a dejar el Excel | ALTO | Grilla tipo planilla, pegar desde Excel, duplicar CV, exportación idéntica; un comercial piloto en F1 |
| Registro tardío de tiempos | MEDIO | Contador visible, alerta de contadores olvidados, indicador de registros tardíos |
| Catálogos sucios | MEDIO | Proveedor separado de modalidad, marca "creado desde CV", revisión periódica |
| Crecimiento del alcance | MEDIO | Fases con criterio de salida; lo nuevo entra al roadmap |
| Permiso de correo demasiado amplio | MEDIO | RBAC de Exchange limitado al buzón; registro de app separado |
| Inicio de sesión con Entra en la PWA instalada en iOS (la redirección OIDC sale del scope) | MEDIO | Probarlo en un iPhone real en staging; si la sesión no vuelve a la app, documentar entrar desde Safari |
| Caída o cambio de la API de TC | BAJO | TC guardado, carga manual, interfaz `FxRateProvider` |

**Decisiones abiertas (no implementar como definitivas; aislarlas en parámetros):**
- **F0:** nivel de RAID del NAS. Repositorio: GitHub (`AdheStern/kraken`, rama troncal `main`); confirmar si pasa a una organización de DIMA. Validar en las VMs las plantillas de `deploy/` (Patroni, pgBackRest, keepalived, despliegue nodo por nodo, restauración en staging, DR en Azure). Registro de app de Graph con `Mail.Send` y RBAC de Exchange para el buzón. El BCB pasó al régimen flexible (RD 142/2026: compra = venta = TCO); los TC de costo y de venta del CV siguen siendo manuales (§2.2). Qué roles operativos llevan área (`role-area-rules.ts`: el gerente de área la exige; comercial, preventa, ingeniero y coordinador la admiten). Los roles de Entra se recalculan al iniciar sesión y la sesión dura 12 h sin extenderse: la baja en Entra rige el mismo día. Recomendación a DIMASOFT: el acceso condicional de Entra debe exigir MFA siempre a quienes usan Kraken, también dentro de la red, porque el personal (Administración incluida) entra solo por Entra.
- **F1:** significado del sufijo `-DS`; confirmar que un rechazo cierra la ronda; valor inicial del umbral del GG; % de desvío del TC que dispara la advertencia.
- **F2:** horario real de cada ciudad (¿con pausa de mediodía?) y feriados departamentales y de traslado: los carga el administrador en `/admin/calendario`. *Confirmado por DIMA (2026-10-14):* multiplicador 2 fuera de horario en 8x5, umbrales de alerta 80% y 100%, aviso de vencimiento a 30 días, y los miembros de un área ven todas sus bolsas. *Resuelto:* las bolsas vigentes se cargan con un "CV de saldo inicial" por cliente (`es_saldo_inicial`, solo horas de servicio con costo y venta 0), aprobado por su gerente.
- **F3:** *Resuelto (2026-10-19):* el redondeo que no cabe en ninguna bolsa se perdona; al reabrir, el consumo en bolsas vencidas o cerradas queda firme (*ampliado el 2026-10-29:* todo lo descontado queda firme y el recierre cobra solo la diferencia); cierran y reabren coordinador, gerente de área y GG. *Resuelto (2026-10-19, tareas 3–5):* crean tickets coordinador, gerente de área y GG; historial inmutable de estados como base del SLA; el paso de redondeo es el parámetro `horas.redondeo_minutos`; adjuntos en SharePoint (ADR-16; faltan las credenciales del registro de app y el id de la biblioteca). *Decidido (2026-10-28):* solicitudes de ticket (§2.6): las pide cualquier usuario con rol; cliente, ciudad, prioridad y encargado los elige quien atiende; se descartan con motivo; el solicitante ve solo el estado. *Decidido (2026-10-29):* el solicitante retira su solicitud pendiente; avisan coordinadores y gerentes del área a la vez. *Confirmado por DIMA (2026-10-20):* el redondeo es siempre hacia arriba, los tiempos de SLA de §2.7 y que el tiempo de personas distintas en paralelo se suma.
- **F4:** *Confirmado por DIMA (2026-10-22):* costo promedio ponderado como cantidad + valor total; el inventario real se carga al desplegar. Qué productos exigen serial (se marca en el catálogo) y si se usan almacenes de demostración o repuestos (se crean en `/admin/almacenes`): los define DIMA. *Decidido (2026-10-21):* sobre-reservar con aviso si falta stock; el rol Almacén opera todos los almacenes; las diferencias de traspaso quedan en `TRANSITO` valorizadas por traspaso; carga inicial por ingreso pegado desde Excel más conteo físico (completo o parcial) que ajusta por delta; costos visibles para Almacén, Administración, GG y gerente de área; devolución de una salida al costo de esa salida; el costo del ingreso es obligatorio y admite 0; un código desconocido en un ingreso crea el producto por revisar; PDF con pdf-lib; el ticket muestra sus materiales despachados con el alcance del ticket.
- **F5:** *Decidido (2026-10-22/23):* KPIs y metas a criterio del equipo sobre la propuesta de §6, ajustables con el uso; venta fechada en la primera aprobación del CV con los montos de la versión vigente; varios vendedores en partes iguales; metas mensuales por área o de la empresa, las define el GG (todas) y el gerente de área (las suyas); Inicio conserva su red y suma la franja «Este mes»; gráficos con Recharts. *Abierto:* validar con gerencia el set definitivo de indicadores tras las primeras reuniones semanales.
- **F7:** *Decidido (2026-10-26):* las fases son carpetas del proyecto (no etapas), administrables y sin carga inicial; el proyecto de documentación es una entidad propia (`doc.proyecto`) con cliente, contacto, tecnologías y encargado; la documentación es pública para todo usuario con rol y quitar es de quien subió o del administrador del sistema. *Supuestos a validar:* nombre obligatorio del proyecto sin estado ni correlativo; el administrador del sistema gestiona las fases. *Decidido (2026-10-27):* lecciones aprendidas por fase con editor Tiptap, guardadas como `.txt` con marcado Markdown, editables por cualquier usuario con rol y quitadas por su autor o el administrador del sistema. *Abierto:* nombres de las 4 fases; si más adelante hace falta restringir la visibilidad (cambia solo `scopeDocProjectQuery`).
- **F6:** *Decidido (2026-10-24):* el gerente de área ve los costos de todo el CV si tiene una línea de su área; la infraestructura de DR se escribe en Bicep; los manuales viven dentro de la app. *Abierto (DIMANET):* desplegar `backup.bicep` y custodiar los secretos, primer ensayo de DR con su RTO medido, bloquear la política de inmutabilidad tras el ensayo, TLS y autenticación de etcd.
- **F9:** *Decidido (2026-12-02):* módulo aparte de `inv`; rol nuevo `TI_ACTIVOS`; aprueban las solicitudes el gerente del área del beneficiario (o el GG) y las bajas Administración; TI registra los intercambios de piezas sin aprobación; las piezas tienen identidad propia; TI no ve costos de compra; cables y accesorios sin serial por cantidad. *Decidido (2026-12-03):* etiqueta `DIMA-nnnnn` única de la empresa; un clic en «Lo recibí» basta; las bajas las aprueba solo Administración; ranuras como máximo por categoría (Laptop: 1 procesador, 2 RAM, 2 discos, 1 batería, 1 cargador; Desktop: 1 procesador, 4 RAM, 4 discos, 1 tarjeta de video), editables por TI. *Decidido (2026-12-03):* antes de Kraken no había etiquetas físicas: todo equipo recibe `DIMA-nnnnn` en la carga inicial; la ficha de TI se sincroniza con Intune y Entra (§2.12); los registros de app y sus consentimientos (correo, SharePoint, dispositivos) los administra DIMASOFT. *Decidido (2026-12-04):* condición física aparte de la ubicación (Bueno, daño leve, moderado y grave, inoperativo), solo en activos con etiqueta y piezas, la cambia TI con motivo y un inoperativo no se entrega; categorías nuevas por cantidad (cable HDMI, USB y de red, fuente de poder) y por unidad con etiqueta (memoria USB, disco externo). *Decidido (2026-12-07):* categorías nuevas: Celular (por unidad, con etiqueta y ficha de TI; el IMEI va como serial) y Audífonos (por cantidad; desde el 2026-12-28, por unidad con etiqueta y serial); «Teléfono» sigue aparte. *Decidido (2026-12-04):* todos los equipos usan Microsoft Defender; su estado viene de Intune, sin Defender for Endpoint. *Abierto:* aviso a TI cuando una persona con activos se da de baja en Entra.

---

## 15. Especificaciones cerradas (casos canónicos → `tests/canon/`)

### 15.1 PRECIO-01 — factor y precio final
TC de costo 6.97, TC de venta 6.96. Cantidad 1.

| Línea | Entrada | Costo unit. USD | Factor | Venta unit. USD | Venta unit. Bs | Costo unit. Bs |
|---|---|---|---|---|---|---|
| L1 (FACTOR) | factor 2.92 | 337.59 | 2.92 | 985.76 | 6,860.89 | 2,353.00 |
| L2 (PRECIO) | precio 130.80 | 45.22 | 2.89 | 130.80 | 910.37 | 315.18 |
| L3 (servicio propio) | precio 269.12 | 0.00 | null | 269.12 | 1,873.08 | 0.00 |

```
L1  337.59 × 2.92 = 985.7628 → 985.76
    985.76 × 6.96 = 6,860.8896 → 6,860.89     337.59 × 6.97 = 2,353.0023 → 2,353.00
L2  130.80 / 45.22 = 2.89252… → 2.89
    comprobación 45.22 × 2.89 = 130.69 ≠ 130.80 → se guarda 130.80
    UI: "Precio ingresado; el factor 2.89 es aproximado"
L3  costo 0 → factor null; no participa del factor global; margen como servicio propio
Factor global (L1 + L2) = 1,116.56 / 382.81 = 2.9167 → 2.92
```

### 15.2 HORAS-01 — ticket nocturno con dos bolsas
Ticket de un cliente en La Paz. Horario de ejemplo: lunes a viernes 08:30–18:30, sin franja el fin de semana. Jerarquía: P1 = bolsa 8x5 de `132LP-25` con 180 min; P2 = bolsa 8x5 de `041LP-26` con 600 min.

| Quién | Registro | Partición | Reales | Ponderados |
|---|---|---|---|---|
| Ing. A (encargado) | Vie 16/10/2026: inicia 17:30, pausa 18:00, reanuda 18:15, termina 19:30 | 17:30–18:00 dentro · 18:15–18:30 dentro · 18:30–19:30 fuera | 105 | 30 + 15 + 120 = 165 |
| Ing. B (subtarea) | Sáb 17/10/2026: 10:00–10:40 | todo fuera | 40 | 80 |
| **Total** | | | **145** | **245** |

Asignación cronológica:
1. 17:30–18:00 → P1: 30 (quedan 150)
2. 18:15–18:30 → P1: 15 (quedan 135)
3. 18:30–19:30 → P1: 120 (quedan 15)
4. Sábado 10:00–10:40 (80 ponderados) → P1 toma 15 (queda en 0); los 65 restantes van a P2

Redondeo: 245 → **270** (múltiplo de 30 hacia arriba); la diferencia de 25 se carga a la última bolsa usada (P2).

| Bolsa | Movimiento | Saldo final | Efecto |
|---|---|---|---|
| `132LP-25` (P1) | CONSUMO −180 | 0 | AGOTADA, alerta de 100% |
| `041LP-26` (P2) | CONSUMO −90 | 510 | — |

Total descontado: 270 min (4.5 h) por 145 min reales.

**Modalidades mezcladas:** la asignación avanza sobre minutos **reales** y pondera con la modalidad de la bolsa que los recibe. Si P2 fuera 24x7: al agotarse P1 quedan 32.5 min reales del sábado (65 ponderados ÷ 2), que en 24x7 valen 32.5 → 33 (hacia arriba al minuto). El redondeo a 30 se aplica una sola vez, sobre el total del ticket.

### 15.3 APROB-01 — aprobación en paralelo con umbral
Umbral del GG = 50,000 USD.

| Versión | Líneas | Total | Solicitudes | Resultado |
|---|---|---|---|---|
| `210LP-26 v1` | DIMANET 38,000 · DIMATEL 24,500 | 62,500 | Gte. DIMANET · Gte. DIMATEL · GG | DIMANET aprueba, GG aprueba, DIMATEL rechaza → v1 `OBSERVADA`; las decisiones previas se conservan y ninguna queda pendiente |
| `210LP-26 v2` | DIMANET 38,000 · DIMATEL 10,000 | 48,000 | Gte. DIMANET · Gte. DIMATEL (sin GG) | Ambos aprueban → v2 `APROBADA`; v1 queda en el historial |

DIMANET vuelve a aprobar en la v2: cada versión tiene su ciclo completo. El umbral se evalúa por versión.

### 15.4 Redondeos y precisión (normativo)
| Magnitud | Almacenamiento | Regla |
|---|---|---|
| Montos USD y Bs | `NUMERIC(18,2)` | Half-up a 2 decimales **por línea**; los totales son la suma de las líneas ya redondeadas. El precio final (§2.3) solo se presenta en lugar del total; todo cálculo sigue sobre la suma |
| Factor | `NUMERIC(8,2)` | Máximo 2 decimales; en modo PRECIO, half-up del cociente |
| Tipo de cambio | `NUMERIC(12,4)` | Se guarda como se ingresa (hasta 4 decimales); se muestra con 2 salvo que tenga más |
| Cantidad | `NUMERIC(14,2)` | Hasta 2 decimales |
| Tiempo | Minutos enteros | Fracción de minuto ponderado → hacia arriba; total del ticket → hacia arriba a múltiplo de 30 |
| Horas de una bolsa | Minutos enteros | 20 horas = 1,200 minutos |

### 15.5 VIGENCIA-01 — contrato por vigencia en la jerarquía
El ticket de HORAS-01 (245 ponderados, 270 con el redondeo) con P1 = contrato por vigencia 8x5 y P2 = bolsa 8x5 de `041LP-26` con 600 min.

| Contrato P1 | P1 | P2 | Por qué |
|---|---|---|---|
| Sin tope | −270 | — | Recibe todo; su saldo queda en −270 (lo usado) |
| Tope 120 min | −120 (AGOTADA) | −150 | 120 llenan el tope; 125 ponderados pasan a P2, que también absorbe los 25 del redondeo (última bolsa usada) |
| Sin tope, vigente desde el sábado 17/10 | −80 | −190 | El viernes (165) es anterior al inicio y va a P2; el sábado (80) al contrato; el redondeo, a P2 (la de mayor índice con uso) |

### 15.6 ACTIVOS-01 — intercambio de RAM entre dos laptops
Ranuras de la categoría Laptop: 1 CPU, 2 RAM, 2 discos, 1 batería. Antes de la operación:

| Lugar | Custodio | Piezas | Configuración |
|---|---|---|---|
| `DIMA-00001` (A) | Ing. A | C1 i5-1135G7 · R1 RAM 8 GB · D1 SSD 256 GB | i5-1135G7 · 8 GB · Disco 256 GB |
| `DIMA-00002` (B) | Ing. B | C2 i7-1255U · R2 RAM 16 GB · R3 RAM 16 GB · D2 SSD 512 GB | i7-1255U · 32 GB · Disco 512 GB |
| Almacén general LP | — | R4 RAM 8 GB (suelta) | — |

**Operación válida** (TI, 10/12/2026, motivo «A necesita más memoria»): R2 de B → A; R1 de A → almacén LP. Una operación, dos movimientos (`INSTALACION` R2 B→A, `RETIRO` R1 A→almacén LP).

| Lugar | Piezas después | Configuración después |
|---|---|---|
| A | C1 · R2 · D1 | i5-1135G7 · 16 GB · Disco 256 GB |
| B | C2 · R3 · D2 | i7-1255U · 16 GB · Disco 512 GB |
| Almacén general LP | R1, R4 | — |

Recorrido de R2: B (desde su alta) hasta el 10/12/2026 → A desde el 10/12/2026. Recorrido de R1: A hasta el 10/12/2026 → almacén LP. Se avisa a Ing. A e Ing. B.

**Operación inválida:** instalar R4 en B (quedarían 3 RAM con 2 ranuras) → se rechaza entera (`VALIDATION`, «DIMA-00002: ranura RAM excedida (3 de 2).») y no se registra ningún movimiento. Mover R3 «desde A» (está en B) → se rechaza igual.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
