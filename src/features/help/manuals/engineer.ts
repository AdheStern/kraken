// src/features/help/manuals/engineer.ts
// Manual del ingeniero (AGENTS.md §2.5 multiplicador, §2.6 tiempos y descuento, §2.7 SLA).
import type { Manual } from "../types";

export const ENGINEER_MANUAL: Manual = {
  title: "Ingeniero",
  summary:
    "Registras el tiempo de tus tickets y subtareas. Si eres el encargado, organizas el trabajo y dejas el ticket resuelto.",
  sections: [
    {
      heading: "Registrar tiempo con el contador",
      steps: [
        "El ticket tiene su contador arriba y cada subtarea tuya el suyo, en la pestaña Subtareas. Tu contador abierto se ve siempre en la barra superior.",
        "Iniciar, Pausar, Reanudar y Terminar. La hora la pone el servidor: cerrar la pestaña no pierde tiempo.",
        "Solo puedes tener un contador corriendo: al iniciar otro, el anterior se pausa solo. Si queda abierto más de 10 horas, te llega un aviso.",
      ],
      link: { href: "/tickets", label: "Ir a mis tickets" },
    },
    {
      heading: "Registro manual",
      steps: [
        "Si no usaste el contador, en la pestaña Registros cargas inicio y fin al terminar («Ahora» pone la hora actual). No puede solaparse con otro registro tuyo. Si pasaste la medianoche (de 22:00 a 01:00), pon la fecha en que empezaste: un fin menor que el inicio termina al día siguiente.",
        "Si lo cargas más de 48 horas después, queda marcado como tardío: registra el mismo día.",
      ],
    },
    {
      heading: "Cómo se descuentan las horas",
      steps: [
        "En una bolsa 8x5, el tiempo fuera del horario de oficina o en feriado cuenta doble; en 24x7, todo cuenta igual.",
        "Vale el horario de la ciudad del ticket, no el tuyo.",
        "Al cerrar el ticket, el total se redondea hacia arriba a múltiplos de 30 minutos.",
      ],
    },
    {
      heading: "Si eres el encargado",
      steps: [
        "Crea subtareas y asígnalas. En la pestaña Bolsas ordenas qué bolsa se consume primero y ves el consumo proyectado.",
        "Comenta en el ticket y sube adjuntos de hasta 20 MB: nacen internos; marca «Visible para el cliente» (o «Mostrar al cliente» después) solo lo que su empresa deba ver. Materiales muestra lo que Almacén despachó al ticket.",
        "«Respuesta predefinida», sobre el comentario, pone un texto de tu área ya completado con los datos del ticket; edítalo antes de comentar.",
        "Si el ticket es parte de un incidente mayor, un aviso arriba lo enlaza: las actualizaciones del incidente llegan como comentarios públicos y, al resolverse, tu ticket queda resuelto.",
        "Marcar resuelto cuando termina el trabajo; el coordinador o el gerente lo cierra.",
        "El semáforo de SLA indica cuánto tiempo queda para responder y resolver. Si el ticket tiene «Programado para», cuenta desde esa fecha; si alguien la cambia, te llega un aviso.",
      ],
    },
    {
      heading: "Lecciones aprendidas del ticket",
      steps: [
        "En la pestaña Documentación del ticket enlazas los proyectos de documentación de su cliente.",
        "Si el ticket es de un proyecto con documentación enlazada, la ves como «Desde el proyecto …»; la quita solo quien gestiona el proyecto.",
        "Con el ticket resuelto o cerrado, «Escribir lección aprendida» la guarda en una fase de un proyecto enlazado; la lección recuerda el ticket y el proyecto la muestra con «Desde el ticket» y su código.",
        "«Lecciones relacionadas», en la misma pestaña, muestra hasta 5 lecciones de otros trabajos parecidos a este ticket por su título y su descripción: léelas antes de empezar.",
        "La ve todo el personal de DIMA: no escribas costos, márgenes ni contraseñas. Las encuentras después con Ctrl+K por su título.",
      ],
    },
    {
      heading: "Tu desempeño",
      steps: [
        "Tableros → Ingenieros muestra tu tiempo registrado (en y fuera de horario), tu utilización, tus tickets a cargo y trabajados, las horas descontadas de los que tienes a cargo, tu SLA y tus registros tardíos.",
        "Elige el mes, el quarter o el año arriba. Más abajo están tu tiempo por semana y la lista de tus tickets con el tiempo que les dedicaste.",
        "«Actividad del último año» pinta cada día según tus atenciones, los tickets distintos en que registraste tiempo (más oscuro, más atenciones), y abajo los clientes con más atenciones.",
        "Solo ves tus propias cifras; tu gerente y tu coordinador ven las de su área.",
      ],
      link: { href: "/tableros/ingenieros", label: "Ver mi desempeño" },
    },
  ],
};
