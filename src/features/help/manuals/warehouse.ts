// src/features/help/manuals/warehouse.ts
// Manual del almacén (AGENTS.md §2.8 inventario y POS).
import type { Manual } from "../types";

export const WAREHOUSE_MANUAL: Manual = {
  title: "Almacén",
  summary:
    "Registras lo que entra y sale de los almacenes: ingresos, salidas por el POS, traspasos entre ciudades, devoluciones, ajustes y conteos.",
  sections: [
    {
      heading: "Salidas con el POS",
      steps: [
        "Elige el almacén y toca cada producto que sale: suma una unidad; si lleva serial, marca los seriales que salen. También puedes escanear con el lector o con «Cámara» (la primera vez el navegador pide permiso).",
        "En la tablet vertical, la salida queda en la barra de abajo: tócala para verla y confirmar.",
        "Elige el destino: un CV con reserva, un ticket abierto o uso interno con su motivo.",
        "Confirmar salida y descarga el comprobante PDF (no lleva costos).",
      ],
      link: { href: "/inventario/pos", label: "Abrir el POS" },
    },
    {
      heading: "Ingresos",
      steps: [
        "Inventario → Registrar ingreso: origen (compra local, importación o inventario inicial), PO y el costo de cada línea (puede ser 0).",
        "Escanea como en la caja, con el lector o con «Cámara»: cada lectura del código suma una unidad. Si el producto lleva serial, escanea su código una vez y después el serial de cada unidad; para cambiar de producto, escanea el siguiente código.",
        "Un código que no existe abre «Producto nuevo»: complétalo una vez y las lecturas siguientes ya suman. El costo se escribe en la tarjeta de cada línea.",
        "También puedes tocar cada producto del catálogo y escribir cantidad, costo y seriales; «Producto nuevo» crea uno «por revisar» para Administración. El código y los seriales se pueden leer con la cámara.",
        "Para cargas grandes, usa la pestaña «Pegar desde Excel».",
        "Los productos serializados entran con un serial por unidad.",
      ],
      link: {
        href: "/inventario/ingresos/nuevo",
        label: "Registrar un ingreso",
      },
    },
    {
      heading: "Traspasos",
      steps: [
        "Inventario → Traspasos → Nuevo traspaso: origen, destino y productos; al enviar, sale lo disponible y queda en tránsito.",
        "El almacén de destino marca qué llegó (cantidades y seriales) y usa Confirmar recepción; puede recibir en varias veces.",
        "Lo que no llega queda en tránsito hasta que llegue o se dé de baja con un ajuste aprobado.",
      ],
      link: { href: "/inventario/traspasos", label: "Ver traspasos" },
    },
    {
      heading: "Devoluciones, ajustes y conteo",
      steps: [
        "Devolución: busca la salida por el número de su comprobante y marca lo que vuelve; entra al costo de esa salida.",
        "Nuevo ajuste: la diferencia con signo (+3 si sobra, −2 si falta) y el motivo; entra al libro solo cuando lo aprueba otra persona.",
        "Conteo: completo (lo no contado es faltante) o parcial. Sin diferencias no pide nada; con diferencias pide el ajuste.",
      ],
      link: {
        href: "/inventario/devoluciones/nueva",
        label: "Registrar una devolución",
      },
    },
    {
      heading: "Rastrear un serial",
      steps: [
        "Inventario → Rastrear serial: escribe, escanea o lee con la cámara el serial del equipo.",
        "Ves su recorrido: con qué PO entró, por qué traspasos pasó, a qué CV o ticket salió, si volvió, y el CV donde se vendió con su vigencia (útil para la garantía o el soporte).",
      ],
      link: { href: "/inventario/seriales", label: "Rastrear un serial" },
    },
  ],
};
