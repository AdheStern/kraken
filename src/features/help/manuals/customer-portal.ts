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
        "Un ticket cerrado muestra las horas que se descontaron de tu contrato.",
        "Cuando DIMA lo resuelve te pregunta si quedaste conforme: califica de 1 a 5 estrellas o, si algo falta, cuéntalo y el ticket vuelve a trabajarse.",
        "Si tu empresa lo tiene habilitado, puedes pedir trabajo, comentar, adjuntar archivos y ver el saldo de tus bolsas de horas.",
      ],
      link: { href: "/cliente/tickets", label: "Abrir tus tickets" },
    },
    {
      heading: "Tu contraseña",
      steps: [
        "La primera vez que entras, y cada vez que DIMA te da una contraseña nueva, Kraken te pide cambiarla antes de seguir.",
        "La cuenta es de tu empresa: cuando alguien que la conocía deja de atender a DIMA, cámbiala con el ícono de la llave junto a tu nombre. Las sesiones abiertas en otros equipos se cierran.",
        "Si la olvidas, pide a DIMA una nueva.",
      ],
      link: { href: "/cuenta/contrasena", label: "Cambiar contraseña" },
    },
  ],
};
