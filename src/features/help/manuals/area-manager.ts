// src/features/help/manuals/area-manager.ts
// Manual del gerente de área (AGENTS.md §1 Roles, §2.3 aprobación, §2.6 cierre de tickets, §2.9 permisos).
import type { Manual } from "../types";

export const AREA_MANAGER_MANUAL: Manual = {
  title: "Gerente de área",
  summary:
    "Apruebas la parte de tu área en cada CV y gestionas los tickets, las bolsas y los ajustes de inventario de tu área.",
  sections: [
    {
      heading: "Aprobar CV",
      steps: [
        "Aprobaciones muestra las solicitudes de tu área con su antigüedad; Inicio también te las recuerda.",
        "El detalle resalta las líneas de tu área. Ves los costos y el margen de todo el CV.",
        "Aprobar o Rechazar con comentario. No hay delegación: si no estás, la solicitud espera.",
        "Cada versión tiene su propio ciclo: en una versión nueva vuelves a aprobar.",
      ],
      link: { href: "/aprobaciones", label: "Ir a Aprobaciones" },
    },
    {
      heading: "Tickets de tu área",
      steps: [
        "Tickets → Nuevo ticket: cliente, ciudad, área, prioridad y descripción; opcionalmente la bolsa que lo paga, de la que el SLA toma su modalidad. Luego asignas un encargado.",
        "Si el trabajo se coordinó para otro día, llena «Programado para»: el SLA y la duración cuentan desde esa fecha y no desde que se creó el ticket.",
        "Tickets → Solicitudes: lo que piden las personas de DIMA a tu área; creas el ticket prellenado o la descartas con un motivo. El aviso de cada solicitud te llega a ti y a los coordinadores del área.",
        "El encargado deja el ticket en Resuelto; tú lo cierras con Cerrar ticket, que descuenta las horas de las bolsas.",
        "No se puede cerrar con contadores activos o en pausa.",
        "Reabrir el ticket pide un motivo; las horas descontadas se mantienen y al volver a cerrarlo solo se descuenta el trabajo nuevo.",
        "Si un ticket de tu área incumple su SLA, te llega un aviso de escalamiento: revísalo con su encargado y su coordinador. Tableros → Operación muestra los tickets del periodo, su % de resolución, los tiempos promedio de respuesta y de resolución, y todo eso con el SLA por cliente.",
        "Tableros → Ingenieros muestra el desempeño de los ingenieros de tu área; abre uno para ver sus cifras y sus tickets.",
        "«Atenciones del equipo» muestra cuántos tickets se trabajaron cada día del año y en qué clientes; «Carga de la semana» es el calendario con los tickets de cada ingeniero por día y su trabajo abierto; en su detalle, «Actividad del último año» muestra sus atenciones.",
      ],
      link: { href: "/tickets", label: "Ir a Tickets" },
    },
    {
      heading: "Incidentes mayores",
      steps: [
        "Cuando una misma falla afecta a varios clientes (una caída de un servicio, un corte del proveedor), Tickets → Incidentes crea un incidente mayor con su título, las áreas que lo gestionan, una descripción para los clientes y notas internas.",
        "En la ficha del incidente enlazas los tickets ya abiertos o «Crear tickets para clientes» abre uno por cliente afectado, con la prioridad del incidente y la misma ciudad, SLA y encargado.",
        "«Publicar actualización» deja el texto como comentario público en cada ticket enlazado, queda en el historial del incidente y los clientes la ven en el Inicio de su portal.",
        "«Resolver incidente» marca resueltos todos los tickets abiertos con su resumen; cerrarlos y descontar sus horas sigue siendo uno por uno. Cada ticket enlazado muestra el aviso del incidente.",
      ],
      link: { href: "/tickets/incidentes", label: "Ver los incidentes" },
    },
    {
      heading: "Plantillas de ticket",
      steps: [
        "Para los trabajos que se repiten, Configuración → Plantillas de ticket guarda una por área: nombre, título y prioridad sugeridos, una descripción guía y sus subtareas en orden.",
        "Al crear un ticket, elige la plantilla: suma su área, fija la prioridad, llena el título y la descripción si están vacíos y crea sus subtareas sin asignar.",
        "Editar o dar de baja una plantilla no cambia los tickets ya creados.",
      ],
      link: { href: "/admin/plantillas-ticket", label: "Ver las plantillas" },
    },
    {
      heading: "Respuestas predefinidas",
      steps: [
        "Configuración → Respuestas predefinidas guarda por área los textos que se repiten al comentar: nombre, texto y si va al cliente o queda interno por defecto.",
        "El texto admite {{numero}}, {{titulo}}, {{cliente}}, {{encargado}} y {{estado}}; nunca horas, bolsas ni montos. Una variable fuera de esa lista no deja guardar la respuesta.",
        "En la pestaña Comentarios del ticket, «Respuesta predefinida» pone el texto ya completado y marca si va al cliente; revísalo y edítalo antes de comentar.",
      ],
      link: {
        href: "/admin/respuestas-predefinidas",
        label: "Ver las respuestas",
      },
    },
    {
      heading: "Lecciones aprendidas del ticket",
      steps: [
        "En la pestaña Documentación del ticket enlazas los proyectos de documentación de su cliente.",
        "En un proyecto de tickets, su pestaña Documentación enlaza los proyectos de documentación del cliente: todos sus tickets los ven como «Desde el proyecto …» y escriben ahí sus lecciones. También se enlaza desde el proyecto de documentación, en «Proyectos de tickets».",
        "Con el ticket resuelto o cerrado, «Escribir lección aprendida» la guarda en una fase de un proyecto enlazado; la lección recuerda el ticket y el proyecto la muestra con «Desde el ticket #N».",
        "«Lecciones relacionadas», en la misma pestaña, muestra hasta 5 lecciones de otros trabajos parecidos a este ticket por su título y su descripción: léelas antes de empezar.",
        "La ve todo el personal de DIMA: no escribas costos, márgenes ni contraseñas. Las encuentras después con Ctrl+K por su título.",
      ],
    },
    {
      heading: "Bolsas de horas",
      steps: [
        "Bolsas de horas lista primero las que están en riesgo (más del 80% consumido o por vencer).",
        "Ajustar saldo y Cerrar la bolsa exigen un motivo; quedan en el libro de la bolsa.",
        "Las horas de un ticket que no alcanzaron bolsa se aplican desde su pestaña Bolsas cuando el cliente tenga saldo.",
      ],
      link: { href: "/horas", label: "Ir a Bolsas de horas" },
    },
    {
      heading: "Inventario y metas",
      steps: [
        "En Inventario → Ajustes apruebas o rechazas los ajustes de tu área (nunca uno que pediste tú).",
        "En Tableros → Metas defines la meta mensual de tus áreas.",
      ],
      link: { href: "/inventario/ajustes", label: "Ver ajustes pendientes" },
    },
  ],
};
