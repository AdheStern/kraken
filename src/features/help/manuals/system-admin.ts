// src/features/help/manuals/system-admin.ts
// Manual del administrador del sistema (AGENTS.md §2.9 catálogos y usuarios, ADR-05 Entra ID, §10 secretos).
import type { Manual } from "../types";

export const SYSTEM_ADMIN_MANUAL: Manual = {
  title: "Administrador del sistema",
  summary:
    "Gestionas quién entra y con qué permisos, los catálogos de estructura y los parámetros. Por este rol no ves montos.",
  sections: [
    {
      heading: "Usuarios y permisos",
      steps: [
        "Grupos de Entra ID: cada grupo de Microsoft da un rol (y un área si corresponde). Los roles se recalculan en cada inicio de sesión.",
        "Dar de baja a alguien en Entra le corta el acceso el mismo día (la sesión dura 12 horas).",
        "Usuarios y roles: las excepciones son roles asignados a mano a una persona, aparte de los de sus grupos. Las cuentas del portal de clientes van en su propia pestaña, «Cuentas de clientes», donde se crean.",
        "Cada trimestre descarga Revisión de accesos: revisa los roles a mano y da de baja las cuentas marcadas «Revisar» (sin uso en 90 días) que ya no hagan falta.",
      ],
      link: { href: "/admin/usuarios", label: "Ir a Usuarios y roles" },
    },
    {
      heading: "Estructura y calendario",
      steps: [
        "Áreas, ciudades, tecnologías, unidades y tipos de servicio son catálogos: agregar un área no requiere desplegar.",
        "Calendario de negocio: horario de oficina y feriados nacionales y departamentales de cada ciudad; ponderan las horas 8x5.",
        "Políticas de SLA por modalidad y prioridad; almacenes: uno físico por ciudad y el de tránsito.",
      ],
      link: { href: "/admin/calendario", label: "Ir al calendario" },
    },
    {
      heading: "Parámetros y tipo de cambio",
      steps: [
        "Parámetros: umbral del gerente general, desvío del TC que dispara el aviso, avisos de bolsas y redondeo de horas.",
        "Tipo de cambio: si la consulta al BCB falla, Cargar TC permite registrarlo a mano.",
      ],
      link: { href: "/admin/parametros", label: "Ir a Parámetros" },
    },
    {
      heading: "Cliente de un CV",
      steps: [
        "Solo tú corriges el cliente de un CV: busca el CV por número o cliente, elige el cliente nuevo y escribe el motivo.",
        "Cambia en todas sus versiones, con el NIT y la dirección del cliente nuevo; el contacto queda por elegir en la cabecera.",
        "Si sus bolsas de horas ya se usan en tickets, no se puede cambiar: primero hay que quitarlas de esos tickets.",
      ],
      link: { href: "/admin/cv-cliente", label: "Ir a Cliente de un CV" },
    },
    {
      heading: "Correo y auditoría",
      steps: [
        "Correo: la cola de avisos, los que fallaron (Reintentar) y Enviarme un correo de prueba.",
        "Auditoría: quién aprobó, ajustó o cambió qué y cuándo, con su IP; también cada inicio de sesión, intento fallido, descarga y exportación.",
        "La cuenta de emergencia con contraseña es solo para cuando Entra ID no responde: cada uso te llega como aviso, igual que 5 contraseñas fallidas en 15 min sobre una cuenta.",
        "La cuenta de emergencia y las de los clientes piden además el código de una app autenticadora. Si pierdes el teléfono y los códigos de respaldo de la de emergencia, el comando pnpm db:seed:admin en el servidor lo restablece y al entrar registras uno nuevo. Cada una registra hasta 5 dispositivos en «Mi seguridad» (el escudo junto al nombre), así cada persona que la usa tiene el suyo. En la ficha de una cuenta de cliente (Usuarios › Cuentas de clientes) ves sus dispositivos y quitas el de quien ya no debe entrar; quitar el último, o restablecer, le pide registrarlo de nuevo al entrar.",
      ],
      link: { href: "/admin/auditoria", label: "Ir a Auditoría" },
    },
  ],
};
