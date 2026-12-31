// src/features/help/manuals/administration.ts
// Manual de Administración (AGENTS.md §2.9: CV en cualquier estado, catálogo comercial, inventario y tableros).
import type { Manual } from "../types";

export const ADMINISTRATION_MANUAL: Manual = {
  title: "Administración",
  summary:
    "Consultas y exportas los CV, mantienes clientes, proveedores y productos, y controlas el inventario.",
  sections: [
    {
      heading: "Control de Venta",
      steps: [
        "Control de Venta lista todos los CV, en cualquier estado; en cada versión ves sus costos y su margen. «Exportar Excel» descarga un consolidado con las columnas de la tabla y todos los CV que cumplen tus filtros.",
        "Editas el borrador de cualquier CV (cabecera, TC, líneas y leasing); enviarlo a aprobación, anularlo o crear una versión nueva lo hacen el comercial y las gerencias.",
        "Ajustas el TC de costo y el de venta en cualquier versión y estado, salvo anulada, desde la cabecera: fuera del borrador cambian sus montos en Bs y el ajuste queda con tu nombre y la hora bajo el TC.",
        "En la versión aprobada vigente completas observaciones, PO#, rango de activación y seriales de las líneas, y notas, seriales y PO# del leasing; guarda con el botón de la grilla o Ctrl+S. Para cargar muchos seriales, marca la columna «Seriales» en «Columnas opcionales»: uno por renglón (Alt+Enter), o pega la columna desde Excel. GROSS UP y RET DIMA (también en «Columnas opcionales») los corriges en cualquier versión y estado; la tarjeta de totales muestra su suma. El color de las filas y los seriales también los cambias en cualquier estado, salvo en un CV anulado.",
        "Facturación: en «Columnas opcionales» marca «N° factura» y «Cobrado». En cualquier versión y estado, salvo anulada, escribes el número de factura y marcas cada ítem cobrado; queda con tu nombre y la hora. En el panel de totales, «Cobro» muestra cuántos ítems faltan y «Cobrar» marca de una vez todo el CV, ítems por número (por ejemplo 1-3, 5, 7.1), un lote, una tecnología, un proveedor o un área.",
        "Exporta cada versión al Excel de la plantilla oficial PA-PR-03-RE-01. GROSS UP y RET DIMA no salen por defecto: en el botón «Excel» elige «Excel con GROSS UP y RET DIMA».",
      ],
      link: { href: "/cv", label: "Ir a Control de Venta" },
    },
    {
      heading: "Catálogo comercial",
      steps: [
        "Clientes (en el menú): datos, NIT y contactos. Configuración → Proveedores: uno por empresa; la modalidad va en la línea del CV.",
        "Productos marca los creados desde un CV o desde un ingreso «por revisar»: completa sus datos y márcalos revisados.",
      ],
      link: { href: "/admin", label: "Ir a Configuración" },
    },
    {
      heading: "Clientes y contactos",
      steps: [
        "La ficha del cliente tiene pestañas: Datos (rubro, tipo de empresa y municipio), Sucursales, Contactos y Equipos y licencias (lo que tiene vendido con seriales o vigencia, y qué vence; sin montos).",
        "Si el cliente es parte de un grupo de empresas hermanas (por ejemplo, el Grupo Bisa), elígelo en «Grupo empresarial» o créalo con «Nuevo grupo»; la ficha enlaza a las demás empresas del grupo. La pestaña «Grupos» de Clientes muestra cada grupo con sus empresas.",
        "Si una persona atiende varias empresas (por ejemplo, Banco Bisa y Bisa Seguros), no la crees dos veces: usa «Compartir» en su fila (las empresas del grupo vienen marcadas) o, al crearla, «También atiende aquí». Al editar su correo o teléfono, marca en qué otras empresas aplicarlo. Si se cambia de empresa, «Transferir» cierra también sus puestos en las demás (desmarca las que siga atendiendo).",
        "Al agregar un contacto, Kraken avisa si esa persona ya existe en este cliente o en otro: transfiérela o agrégale el puesto, así su historial queda en una sola ficha.",
        "Si alguien cambia de empresa, usa «Transferir» en su fila: su puesto aquí queda cerrado con fecha y motivo, y empieza en la nueva empresa con su nuevo cargo, correo y teléfono.",
        "Clientes (en el menú) lista los clientes; el directorio de contactos busca en todos y exporta a Excel exactamente lo que ves.",
        "Crean y editan clientes y contactos los gerentes, Desarrollo de Negocios, Administración y el administrador del sistema; el resto del personal agrega contactos y ve los de sus áreas.",
      ],
      link: {
        href: "/clientes/contactos",
        label: "Abrir el directorio de contactos",
      },
    },
    {
      heading: "Inventario",
      steps: [
        "Ves el stock con costos y el kardex de cada producto, y operas como Almacén (POS, ingresos, traspasos y devoluciones).",
        "Apruebas o rechazas los ajustes que no pediste tú; rechazar exige un comentario.",
      ],
      link: { href: "/inventario", label: "Ir a Inventario" },
    },
    {
      heading: "Tableros",
      steps: [
        "Ventas e Inventario muestran las ventas aprobadas y el valor y la rotación del stock; puedes exportarlos a Excel.",
        "Las metas se consultan aquí; las definen el gerente general y los gerentes de área.",
      ],
      link: { href: "/tableros", label: "Abrir los tableros" },
    },
  ],
};
