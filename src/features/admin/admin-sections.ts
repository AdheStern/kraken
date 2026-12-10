// src/features/admin/admin-sections.ts
// Secciones de la administración (AGENTS.md §5) agrupadas, con quién las gestiona (§2.9) y su ruta.

// POR QUÉ: "support" son las plantillas de ticket y las respuestas predefinidas, que gestionan coordinadores y
// gerentes de área (§2.6).
export type AdminAccess = "system" | "commercial" | "support";

export type AdminSectionKey =
  | "clientes"
  | "cv-cliente"
  | "proveedores"
  | "rubros"
  | "productos"
  | "areas"
  | "ciudades"
  | "almacenes"
  | "almacenes-activos"
  | "calendario"
  | "sla"
  | "tecnologias"
  | "unidades"
  | "tipos-servicio"
  | "fases-documentacion"
  | "plantillas-ticket"
  | "respuestas-predefinidas"
  | "usuarios"
  | "grupos-entra"
  | "parametros"
  | "correo"
  | "auditoria"
  | "tipo-cambio";

export type AdminSection = {
  key: AdminSectionKey;
  title: string;
  description: string;
  href: string;
  access: AdminAccess;
};

export type AdminGroup = { title: string; sections: AdminSection[] };

export const ADMIN_GROUPS: readonly AdminGroup[] = [
  {
    title: "Catálogo comercial",
    sections: [
      section(
        "clientes",
        "Clientes",
        "Datos, NIT y contactos de cada cliente.",
        "/clientes",
        "commercial",
      ),
      section(
        "proveedores",
        "Proveedores",
        "Un proveedor por empresa; la modalidad va en la línea del CV.",
        "/admin/catalogos/proveedores",
        "commercial",
      ),
      section(
        "rubros",
        "Rubros",
        "El rubro de cada cliente: banca, minería, gobierno…",
        "/admin/catalogos/rubros",
        "commercial",
      ),
      section(
        "productos",
        "Productos",
        "Códigos del CV y del inventario, y los creados desde un CV por revisar.",
        "/admin/productos",
        "commercial",
      ),
    ],
  },
  {
    title: "Estructura",
    sections: [
      section(
        "areas",
        "Áreas",
        "Cada área aprueba la parte de los CV con sus líneas.",
        "/admin/catalogos/areas",
        "system",
      ),
      section(
        "ciudades",
        "Ciudades",
        "Correlativo de CV, horario, feriados y almacén de cada ciudad.",
        "/admin/catalogos/ciudades",
        "system",
      ),
      section(
        "almacenes",
        "Almacenes",
        "Uno físico por ciudad, el de tránsito y los de demostración o repuestos.",
        "/admin/almacenes",
        "system",
      ),
      section(
        "almacenes-activos",
        "Almacenes de activos",
        "Uno general por ciudad para los equipos de uso interno, más el de reparación.",
        "/admin/almacenes-activos",
        "system",
      ),
      section(
        "calendario",
        "Calendario de negocio",
        "Horarios de oficina y feriados que ponderan las horas.",
        "/admin/calendario",
        "system",
      ),
      section(
        "sla",
        "Políticas de SLA",
        "Primera respuesta y resolución por modalidad y prioridad.",
        "/admin/sla",
        "system",
      ),
      section(
        "tecnologias",
        "Tecnologías",
        "Línea principal del CV y tecnología de cada línea.",
        "/admin/catalogos/tecnologias",
        "system",
      ),
      section(
        "unidades",
        "Unidades",
        "Unidad de cada línea; la de horas genera bolsas.",
        "/admin/catalogos/unidades",
        "system",
      ),
      section(
        "tipos-servicio",
        "Tipos de servicio",
        "Clasificación de la cabecera del CV.",
        "/admin/catalogos/tipos-servicio",
        "system",
      ),
      section(
        "fases-documentacion",
        "Fases de documentación",
        "Las carpetas por fase de cada proyecto de documentación, en su orden.",
        "/admin/fases-documentacion",
        "system",
      ),
      section(
        "plantillas-ticket",
        "Plantillas de ticket",
        "Trabajos que se repiten: título, prioridad y subtareas en orden para el alta.",
        "/admin/plantillas-ticket",
        "support",
      ),
      section(
        "respuestas-predefinidas",
        "Respuestas predefinidas",
        "Textos que se repiten al comentar un ticket, con su número, cliente o encargado.",
        "/admin/respuestas-predefinidas",
        "support",
      ),
    ],
  },
  {
    title: "Sistema",
    sections: [
      section(
        "usuarios",
        "Usuarios y roles",
        "Quién entra, con qué roles y en qué áreas.",
        "/admin/usuarios",
        "system",
      ),
      section(
        "grupos-entra",
        "Grupos de Entra ID",
        "Qué grupo de Microsoft da cada rol al iniciar sesión.",
        "/admin/grupos-entra",
        "system",
      ),
      section(
        "parametros",
        "Parámetros",
        "Umbral del GG, desvío del TC y avisos de las bolsas.",
        "/admin/parametros",
        "system",
      ),
      section(
        "tipo-cambio",
        "Tipo de cambio",
        "TC oficial del día, su historial y la carga manual.",
        "/admin/tipo-cambio",
        "system",
      ),
      section(
        "correo",
        "Correo",
        "La cola de avisos por correo, los que fallaron y el correo de prueba.",
        "/admin/correo",
        "system",
      ),
      section(
        "cv-cliente",
        "Cliente de un CV",
        "Corrige el cliente de un CV ya creado, en cualquier estado.",
        "/admin/cv-cliente",
        "system",
      ),
      section(
        "auditoria",
        "Auditoría",
        "Quién aprobó, ajustó o cambió qué, y cuándo.",
        "/admin/auditoria",
        "system",
      ),
    ],
  },
];

function section(
  key: AdminSectionKey,
  title: string,
  description: string,
  href: string,
  access: AdminAccess,
): AdminSection {
  return { key, title, description, href, access };
}
