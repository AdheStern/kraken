// src/features/help/manuals/support-coordinator.ts
// Manual del coordinador de soporte (AGENTS.md §2.6 tickets y cierre, §2.7 SLA, §2.9 permisos).
import type { Manual } from "../types";

export const SUPPORT_COORDINATOR_MANUAL: Manual = {
  title: "Coordinador de soporte",
  summary:
    "Recibes el trabajo de tu área: creas los tickets, eliges al encargado, ordenas las bolsas y cierras con el descuento de horas.",
  sections: [
    {
      heading: "Crear y asignar",
      steps: [
        "Tickets → Nuevo ticket: cliente, ciudad, área, prioridad y descripción. Un ticket es de soporte o de un proyecto.",
        "Si ya sabes qué bolsa paga el ticket, elígela al crearlo: queda como prioridad 1 y el SLA toma su modalidad (8x5 o 24x7).",
        "Si el trabajo se coordinó para otro día, llena «Programado para» con su fecha y hora al crear el ticket, o después con «Programar» mientras nadie lo haya empezado: el SLA y la duración cuentan desde esa fecha.",
        "Asignar encargado: un solo ingeniero; él crea las subtareas y las reparte.",
        "Los proyectos (nombre, cliente, áreas y fechas) se crean en Tickets → Proyectos.",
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
      heading: "Solicitudes de tu área",
      steps: [
        "Cuando alguien pide un ticket a tu área te llega un aviso y Tickets muestra cuántas solicitudes esperan.",
        "Tickets → Solicitudes: Crear ticket abre el alta con el asunto, la descripción, el área y la ciudad de quien la pidió; tú eliges cliente, prioridad y encargado.",
        "Si no corresponde (duplicada, de otra área), Descartar pide un motivo y se lo avisa a quien la pidió.",
        "Quien la pidió sigue el estado del ticket y recibe un aviso en cada cambio, sin ver horas ni bolsas.",
      ],
      link: { href: "/tickets/solicitudes", label: "Ver las solicitudes" },
    },
    {
      heading: "Bolsas del ticket",
      steps: [
        "En la pestaña Bolsas sumas o cambias las bolsas del cliente que paga el ticket y su orden: se llena la primera y luego la siguiente.",
        "Solo aparecen bolsas activas del mismo cliente cuyo alcance incluye el área o el proyecto del ticket.",
        "Un contrato por vigencia es una bolsa más: recibe el trabajo dentro de su vigencia sin descontar horas; si tiene tope, al llegar a él sigue la siguiente bolsa.",
        "El consumo proyectado te avisa antes del cierre si el saldo no alcanzará.",
      ],
    },
    {
      heading: "SLA y seguimiento",
      steps: [
        "El semáforo muestra el tiempo de primera respuesta y de resolución; en 8x5 solo corre en horario de oficina.",
        "En espera del cliente el reloj se pausa. Al 75% del plazo te llega un aviso.",
        "Tableros → Operación muestra cumplimiento de SLA, tickets abiertos y utilización de tu área.",
        "Tableros → Ingenieros muestra el desempeño de cada ingeniero de tu área, con su detalle y sus tickets.",
        "Arriba, «Atenciones del equipo» pinta cada día según cuántos tickets trabajaron tus ingenieros. Su pestaña «Carga de la semana» es un calendario con los tickets que trabajó cada ingeniero cada día, sus horas, sus tickets abiertos a cargo y sus subtareas abiertas; cambia de semana con Anterior y Siguiente.",
      ],
      link: {
        href: "/tableros/operacion",
        label: "Ver el tablero de operación",
      },
    },
    {
      heading: "Cerrar y reabrir",
      steps: [
        "Cuando el encargado lo deja en Resuelto, Cerrar ticket descuenta las horas de las bolsas en orden.",
        "Si el cliente usa el portal, responde si quedó conforme: con nota te avisa y ya puedes cerrar; si no, su motivo queda como comentario y el ticket vuelve a En progreso.",
        "Cerrar siempre lo decides tú: si el cliente no responde en el plazo, el ticket queda «Listo para cerrar · sin respuesta» y te llega un aviso. En la lista de tickets, el filtro «Listos para cerrar» los reúne.",
        "Si cierras antes de que el cliente responda, igual puede calificar durante el plazo. Si dice que no quedó conforme con un ticket cerrado, te avisa: decide si lo reabres con su motivo.",
        "No se cierra con contadores activos o en pausa: pide al ingeniero que termine el suyo.",
        "Lo que no alcanzó queda como horas pendientes sin bolsa y avisa al comercial y al gerente.",
        "Reabrir el ticket exige un motivo; lo descontado se mantiene y al volver a cerrar solo se cobra el trabajo nuevo.",
      ],
    },
  ],
};
