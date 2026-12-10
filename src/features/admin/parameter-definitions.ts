// src/features/admin/parameter-definitions.ts
// Parámetros del sistema que se editan desde la administración: qué significa cada uno, cómo se escribe y en
// qué forma se guarda en core.parametro (la que leen src/server/parameters.ts y sus usos).
// REGLA: son valores [CONFIRMAR] aislados en parámetros, no constantes (AGENTS.md §0.16, §14).
import Decimal from "decimal.js";
import { z } from "zod";

export const PARAMETER_KEYS = [
  "activos.aviso_garantia_dias",
  "auth.inactividad_min",
  "cv.umbral_gg_usd",
  "cv.aviso_renovacion_dias",
  "cv.precio_final_desvio_max_pct",
  "fx.desvio_max_pct",
  "horas.alerta_consumo_pct",
  "horas.aviso_vencimiento_dias",
  "horas.redondeo_minutos",
  "sla.alerta_pct",
  "sla.escalar_pct",
  "tickets.conformidad_plazo_dias",
] as const;

export type ParameterKey = (typeof PARAMETER_KEYS)[number];

export type ParameterValue = string | number | number[];

export type ParameterDefinition = {
  label: string;
  help: string;
  unit: string;
  placeholder: string;
  // POR QUÉ: el formulario manda texto; cada parámetro lo valida y lo convierte a su forma guardada.
  parse: z.ZodType<ParameterValue, string>;
};

// REGLA: montos con Decimal, nunca number (AGENTS.md §0.3); se guardan como texto con 2 decimales.
const decimal = (max: number, message: string) =>
  z
    .string()
    .trim()
    .regex(/^\d+(\.\d{1,2})?$/, message)
    .transform((v) => new Decimal(v))
    .refine((d) => d.gt(0) && d.lte(max), message)
    .transform((d) => d.toFixed(2));

const percentList = z
  .string()
  .transform((v) =>
    v
      .split(/[,;\s]+/)
      .filter(Boolean)
      .map(Number),
  )
  .refine(
    (list) =>
      list.length > 0 &&
      list.every((n) => Number.isInteger(n) && n >= 1 && n <= 100),
    "Escribe porcentajes enteros entre 1 y 100, separados por comas (80, 100).",
  )
  .transform((list) => [...new Set(list)].sort((a, b) => a - b));

const dayList = z
  .string()
  .transform((v) =>
    v
      .split(/[,;\s]+/)
      .filter(Boolean)
      .map(Number),
  )
  .refine(
    (list) =>
      list.length > 0 &&
      list.every((n) => Number.isInteger(n) && n >= 1 && n <= 365),
    "Escribe días enteros entre 1 y 365, separados por comas (60, 15).",
  )
  .transform((list) => [...new Set(list)].sort((a, b) => b - a));

export const PARAMETER_DEFINITIONS: Record<ParameterKey, ParameterDefinition> =
  {
    "activos.aviso_garantia_dias": {
      label: "Aviso de garantía",
      help: "Días antes del fin de la garantía de un activo en que se avisa a TI; uno por cada número.",
      unit: "días",
      placeholder: "60, 15",
      parse: dayList,
    },
    "cv.umbral_gg_usd": {
      label: "Umbral del gerente general",
      help: "Total de venta desde el que el GG también aprueba. Rige para las versiones que se envíen desde ahora; las enviadas conservan el suyo.",
      unit: "USD",
      placeholder: "50000.00",
      parse: decimal(
        100_000_000,
        "Escribe un monto en USD mayor a 0, con hasta 2 decimales.",
      ),
    },
    "cv.aviso_renovacion_dias": {
      label: "Aviso de renovación",
      help: "Días antes del fin de vigencia de una línea (soporte, suscripción, licencia) en que se avisa a los vendedores del CV y al gerente del área; uno por cada número.",
      unit: "días",
      placeholder: "60, 15",
      parse: dayList,
    },
    "cv.precio_final_desvio_max_pct": {
      label: "Desvío del precio final",
      help: "Si el precio final de un CV se aleja del total calculado por sus líneas más que este %, la confirmación lo resalta sin bloquear.",
      unit: "%",
      placeholder: "5",
      parse: decimal(
        100,
        "Escribe un % mayor a 0 y hasta 100, con hasta 2 decimales.",
      ),
    },
    "fx.desvio_max_pct": {
      label: "Desvío máximo del tipo de cambio",
      help: "Si el TC de costo o de venta se aleja del oficial más que este %, el editor del CV avisa sin bloquear.",
      unit: "%",
      placeholder: "2",
      parse: decimal(
        100,
        "Escribe un % mayor a 0 y hasta 100, con hasta 2 decimales.",
      ),
    },
    "horas.alerta_consumo_pct": {
      label: "Avisos de consumo de las bolsas",
      help: "Al cruzar cada % se avisa al vendedor, a los gerentes de las áreas y a los encargados; el menor marca la bolsa en riesgo.",
      unit: "%",
      placeholder: "80, 100",
      parse: percentList,
    },
    "horas.aviso_vencimiento_dias": {
      label: "Aviso de vencimiento de las bolsas",
      help: "Días antes del vencimiento en que se avisa; el día del vencimiento se avisa siempre.",
      unit: "días",
      placeholder: "30",
      parse: z
        .string()
        .trim()
        .regex(/^\d+$/, "Escribe un número entero de días.")
        .transform(Number)
        .refine((n) => n >= 1 && n <= 365, "Escribe entre 1 y 365 días."),
    },
    "horas.redondeo_minutos": {
      label: "Redondeo de las horas de un ticket",
      help: "Al cerrar un ticket, su total ponderado sube al siguiente múltiplo de estos minutos (1 = sin redondeo). Rige para los cierres desde ahora.",
      unit: "min",
      placeholder: "30",
      parse: z
        .string()
        .trim()
        .regex(/^\d+$/, "Escribe un número entero de minutos.")
        .transform(Number)
        .refine((n) => n >= 1 && n <= 240, "Escribe entre 1 y 240 minutos."),
    },
    "sla.alerta_pct": {
      label: "Aviso del SLA",
      help: "Al consumir este % del tiempo de primera respuesta o de resolución se avisa al encargado y a los coordinadores del área.",
      unit: "%",
      placeholder: "75",
      parse: z
        .string()
        .trim()
        .regex(/^\d+$/, "Escribe un % entero.")
        .transform(Number)
        .refine((n) => n >= 1 && n <= 100, "Escribe un % entre 1 y 100."),
    },
    "sla.escalar_pct": {
      label: "Escalamiento del SLA",
      help: "Al consumir este % del tiempo de primera respuesta o de resolución sin cumplirlo se avisa al gerente de las áreas del ticket (o al GG si no hay). 100 = al incumplir.",
      unit: "%",
      placeholder: "100",
      parse: z
        .string()
        .trim()
        .regex(/^\d+$/, "Escribe un % entero.")
        .transform(Number)
        .refine((n) => n >= 1 && n <= 300, "Escribe un % entre 1 y 300."),
    },
    "auth.inactividad_min": {
      label: "Cierre de sesión por inactividad",
      help: "Minutos sin actividad tras los que se cierra la sesión de las cuentas con contraseña (portal de clientes y emergencia), con aviso el último minuto. El personal que entra con Microsoft no se ve afectado.",
      unit: "min",
      placeholder: "60",
      parse: z
        .string()
        .trim()
        .regex(/^\d+$/, "Escribe un número entero de minutos.")
        .transform(Number)
        .refine((n) => n >= 2 && n <= 240, "Escribe entre 2 y 240 minutos."),
    },
    "tickets.conformidad_plazo_dias": {
      label: "Plazo de la conformidad del cliente",
      help: "Días hábiles que tiene el cliente del portal para decir si quedó conforme. Vencidos, el ticket resuelto queda listo para cerrar y se avisa a quienes cierran; tras el cierre puede calificar durante el mismo plazo.",
      unit: "días hábiles",
      placeholder: "3",
      parse: z
        .string()
        .trim()
        .regex(/^\d+$/, "Escribe un número entero de días.")
        .transform(Number)
        .refine((n) => n >= 1 && n <= 30, "Escribe entre 1 y 30 días."),
    },
  };

export function isParameterKey(value: string): value is ParameterKey {
  return (PARAMETER_KEYS as readonly string[]).includes(value);
}

export function parameterText(value: unknown): string {
  if (Array.isArray(value)) return value.join(", ");
  if (typeof value === "string" || typeof value === "number")
    return String(value);
  return "";
}
