// prisma/seed/base-catalog-data.ts
// Catálogos base reales con que arranca el sistema: ciudades y áreas de AGENTS.md §1, y unidades, tecnologías
// y tipos de servicio de la hoja "Listas" de las plantillas de CV (idéntica en las 14 plantillas que la traen).

// POR QUÉ: se omiten "Ninguno" (marcador de celda vacía), el área "Otro / Externo" (sin gerente, su aprobación
// quedaría pendiente para siempre) y las listas de personas (los usuarios entran por Entra ID).
export const CITIES = [
  { code: "LP", name: "La Paz" },
  { code: "SC", name: "Santa Cruz" },
  { code: "CB", name: "Cochabamba" },
];

// REGLA: cada ciudad tiene su almacén físico, más un TRANSITO lógico para los traspasos (AGENTS.md §2.8).
export const WAREHOUSES = [
  { code: "LP", name: "Almacén La Paz", kind: "FISICO", cityCode: "LP" },
  { code: "SC", name: "Almacén Santa Cruz", kind: "FISICO", cityCode: "SC" },
  { code: "CB", name: "Almacén Cochabamba", kind: "FISICO", cityCode: "CB" },
  { code: "TRANSITO", name: "En tránsito", kind: "TRANSITO", cityCode: null },
] as const;

export const AREAS = [
  { code: "DIMASOFT", name: "Software y licenciamiento" },
  { code: "DIMANET", name: "Redes, infraestructura y seguridad" },
  { code: "DIMATEL", name: "Comunicaciones y colaboración" },
  { code: "DIMADOC", name: "Gestión documental e impresión" },
  { code: "DIMAHELP", name: "Mesa de ayuda" },
];

export const UNITS = [
  { code: "AÑOS", name: "Años", isHours: false, isTerm: true },
  { code: "GLOBAL", name: "Global", isHours: false },
  { code: "HORAS", name: "Horas", isHours: true },
  { code: "MESES", name: "Meses", isHours: false, isTerm: true },
  { code: "METROS", name: "Metros", isHours: false },
  { code: "PIEZA", name: "Pieza", isHours: false },
  { code: "ROLLO", name: "Rollo", isHours: false },
  { code: "UNIDAD", name: "Unidad", isHours: false },
];

// POR QUÉ: los nombres van tal como están en la hoja ("KAPERSKY" incluido); el administrador los corrige en el catálogo.
export const TECHNOLOGIES = [
  "ACENTRIA",
  "ADOBE",
  "ALCATEL-LUCENT",
  "ARUBA NETWORKS",
  "AUTODESK",
  "CISCO",
  "EQUITRAC",
  "FORTINET",
  "HEWLETT PACKARD ENTERPRISE",
  "HEWLETT PACKARD inc.",
  "KAPERSKY",
  "MCAFEE",
  "MICROSOFT",
  "OTRA TECNOLOGIA",
  "RADWARE",
  "REDHAT",
  "RICOH",
  "VMWARE",
];

// Rubros iniciales de los clientes (decisión 2026-11-06); Administración los ajusta en su catálogo.
export const INDUSTRIES = [
  "Banca y finanzas",
  "Seguros",
  "Telecomunicaciones",
  "Gobierno central",
  "Gobierno subnacional",
  "Minería",
  "Hidrocarburos y energía",
  "Salud",
  "Educación",
  "Retail y consumo",
  "Industria",
  "Agroindustria",
  "Transporte y logística",
  "Construcción",
  "Servicios profesionales",
  "ONG y cooperación",
];

// POR QUÉ: única corrección a la hoja: "Instalacíón" llevaba una tilde de más.
export const SERVICE_TYPES = [
  "Servicios de Soporte, Mantenimiento y Garantías",
  "Servicios y Proyectos de Instalación y Configuración",
  "Contratos de Outsourcing (mensual)",
];

// [CONFIRMAR] valores iniciales pendientes de DIMA (AGENTS.md §14, F1); se editan en /admin/parametros.
export const PARAMETERS = [
  {
    key: "cv.umbral_gg_usd",
    value: "50000.00",
    description: "Total de venta (USD) desde el que aprueba también el GG",
  },
  {
    key: "fx.desvio_max_pct",
    value: "2",
    description:
      "% de desvío del TC ingresado frente al oficial que dispara la advertencia",
  },
  {
    key: "cv.precio_final_desvio_max_pct",
    value: "5",
    description:
      "% de diferencia del precio final frente al total calculado que resalta la confirmación",
  },
  {
    key: "cv.aviso_renovacion_dias",
    value: [60, 15],
    description:
      "Días antes del fin de vigencia de una línea en que se avisa su renovación (lista)",
  },
  {
    key: "activos.aviso_garantia_dias",
    value: [60, 15],
    description:
      "Días antes del fin de la garantía de un activo en que se avisa a TI (lista)",
  },
  {
    key: "horas.alerta_consumo_pct",
    value: [80, 100],
    description: "% de consumo de una bolsa que dispara un aviso (lista)",
  },
  {
    key: "horas.aviso_vencimiento_dias",
    value: 30,
    description: "Días antes del vencimiento de una bolsa en que se avisa",
  },
  {
    key: "horas.redondeo_minutos",
    value: 30,
    description:
      "Múltiplo de minutos al que sube (siempre hacia arriba) el total ponderado de un ticket al cerrarlo",
  },
  {
    key: "sla.alerta_pct",
    value: 75,
    description:
      "% del SLA consumido en que se avisa al encargado y al coordinador",
  },
  {
    key: "sla.escalar_pct",
    value: 100,
    description:
      "% del SLA consumido sin cumplirlo en que se escala al gerente de las áreas del ticket [CONFIRMAR]",
  },
  {
    key: "auth.inactividad_min",
    value: 60,
    description:
      "Minutos sin actividad tras los que se cierra la sesión de las cuentas con contraseña (portal y emergencia) [CONFIRMAR]",
  },
  {
    key: "tickets.conformidad_plazo_dias",
    value: 3,
    description:
      "Días hábiles que tiene el cliente del portal para responder su conformidad antes de que el ticket quede listo para cerrar",
  },
];

// REGLA: tiempos de SLA confirmados por DIMA (AGENTS.md §2.7): primera respuesta / resolución en minutos, iguales
// en 8x5 (horas de oficina) y 24x7. Se editan en /admin/sla.
const SLA_MINUTES = {
  CRITICA: [30, 240],
  ALTA: [60, 480],
  MEDIA: [240, 1440],
  BAJA: [480, 2400],
} as const;

export const SLA_POLICIES = (["H8X5", "H24X7"] as const).flatMap((modality) =>
  (Object.keys(SLA_MINUTES) as (keyof typeof SLA_MINUTES)[]).map(
    (priority) => ({
      modality,
      priority,
      firstResponseMinutes: SLA_MINUTES[priority][0],
      resolutionMinutes: SLA_MINUTES[priority][1],
    }),
  ),
);
