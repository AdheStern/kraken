// src/features/help/manuals/customer-portal.ts
// Manual de la cuenta de una empresa cliente en el portal (AGENTS.md §2.11).
import type { Manual } from "../types";

export const CUSTOMER_PORTAL_MANUAL: Manual = {
  title: "Cliente",
  summary:
    "Sigues los tickets que DIMA atiende para tu empresa: su estado, el encargado, el cumplimiento del SLA y las horas descontadas de tu contrato.",
  sections: [
    {
      heading: "Tus tickets",
      steps: [
        "Tickets lista los de tu empresa, abiertos y cerrados. Abre uno para ver su avance y sus comentarios públicos.",
        "Si el trabajo se coordinó para otro día, el ticket muestra «Programado para» con su fecha y hora.",
        "Un ticket cerrado muestra las horas que se descontaron de tu contrato.",
        "Cuando DIMA lo resuelve te avisa y te pregunta si quedaste conforme: califica de 1 a 5 estrellas o, si algo falta, cuéntalo y el ticket vuelve a trabajarse. En Inicio, «Esperan tu respuesta» lista los que faltan.",
        "Responde dentro del plazo que te indica el aviso; después, DIMA puede cerrar el ticket. Aun cerrado, puedes calificarlo durante unos días: si no quedaste conforme, DIMA revisa tu motivo y decide si lo reabre.",
        "En Inicio, «Tu servicio» resume el mes: cuántos tickets abriste, qué % ya está resuelto, cuánto tardó DIMA en promedio en responder y en resolver, y qué % de los resueltos cumplió el SLA de tu contrato. Con las flechas ves los meses anteriores.",
        "Si DIMA atiende una falla que afecta a varios clientes, Inicio muestra «Incidente en curso» con lo que se sabe y la última actualización, mientras alguno de tus tickets esté en él.",
        "Si tu empresa lo tiene habilitado, puedes pedir trabajo, comentar, adjuntar archivos y ver el saldo de tus bolsas de horas.",
        "Para que el aviso de un ticket resuelto llegue también al teléfono o la computadora, abre la campana y elige «Recibir avisos en este dispositivo». En iPhone o iPad, primero instala Kraken (Compartir → Agregar a inicio). Al cerrar sesión, ese equipo deja de recibirlos.",
      ],
      link: { href: "/cliente/tickets", label: "Abrir tus tickets" },
    },
    {
      heading: "Tu contraseña",
      steps: [
        "La primera vez que entras, y cada vez que DIMA te da una contraseña nueva, Kraken te pide cambiarla antes de seguir.",
        "La cuenta es de tu empresa: cuando alguien que la conocía deja de atender a DIMA, cámbiala con el ícono de la llave junto a tu nombre. Las sesiones abiertas en otros equipos se cierran.",
        "Si la olvidas, pide a DIMA una nueva.",
        "Además de la contraseña, Kraken pide en cada inicio de sesión el código de 6 dígitos de una app autenticadora (Microsoft Authenticator, Google Authenticator u otra). La primera vez escaneas un QR y guardas tus códigos de respaldo.",
        "Si varias personas de tu empresa usan la cuenta, cada una registra su propio teléfono: hasta 5, en «Mi seguridad» (el escudo junto a tu nombre), con la contraseña y el código de un teléfono ya registrado. Ahí también quitas el de quien deja de atender a DIMA.",
        "En un equipo que solo usas tú, al escribir el código marca «No pedir el código en este navegador por 30 días»: ahí solo te pedirá la contraseña. Si pierdes ese equipo, entra desde otro y usa «Dejar de confiar en todos» en «Mi seguridad».",
        "Si pierdes el teléfono, entra con otro de los registrados o con uno de los códigos de respaldo (cada uno sirve una vez). Si tampoco los tienes, pide a DIMA que restablezca tu segundo factor.",
        "Si dejas Kraken sin usar un rato (una hora, salvo que DIMA defina otro tiempo), te avisa un minuto antes y cierra la sesión. Con «Seguir conectado» sigues donde estabas.",
      ],
      link: { href: "/cuenta/contrasena", label: "Cambiar contraseña" },
    },
  ],
};
