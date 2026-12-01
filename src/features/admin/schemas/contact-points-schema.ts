// src/features/admin/schemas/contact-points-schema.ts
// Listas de correos y teléfonos de clientes, sucursales, contactos y personas (decisión 2026-12-01): cada entrada con
// su tipo de la lista fija (u «Otro» con etiqueta libre) y, si la lista no está vacía, exactamente una principal.
// Valida el formulario, la action y lo que se lee de las columnas JSON.
import { z } from "zod";

export const CONTACT_POINT_TYPES = [
  "MOVIL",
  "OFICINA",
  "WHATSAPP",
  "PERSONAL",
  "SOPORTE",
  "FACTURACION",
  "OTRO",
] as const;

export const MAX_CONTACT_POINTS = 10;

export type ContactChannel = "EMAIL" | "PHONE";

const entry = (channel: ContactChannel) =>
  z
    .object({
      value: z
        .string()
        .trim()
        .max(channel === "EMAIL" ? 160 : 40),
      type: z.enum(CONTACT_POINT_TYPES).nullable().default(null),
      label: z
        .string()
        .trim()
        .max(40, "La etiqueta admite hasta 40 caracteres.")
        .nullable()
        .default(null),
      isPrimary: z.boolean().default(false),
    })
    .transform((e) => ({
      ...e,
      value: channel === "EMAIL" ? e.value.toLowerCase() : e.value,
      // POR QUÉ: la etiqueta libre solo acompaña a «Otro»; con un tipo de la lista sobra.
      label: e.type === "OTRO" ? e.label || null : null,
    }));

// Las filas vacías se descartan; si ninguna (o más de una) es la principal, queda como principal la primera marcada
// o, sin marca, la primera de la lista.
export function contactPointsSchema(channel: ContactChannel) {
  return z
    .array(entry(channel))
    .transform((rows) => withOnePrimary(rows.filter((r) => r.value !== "")))
    .refine((rows) => rows.length <= MAX_CONTACT_POINTS, {
      message: `Registra hasta ${MAX_CONTACT_POINTS} por cada uno.`,
    })
    .refine((rows) => new Set(rows.map((r) => r.value)).size === rows.length, {
      message:
        channel === "EMAIL"
          ? "Hay un correo repetido."
          : "Hay un teléfono repetido.",
    })
    .refine(
      (rows) =>
        channel === "PHONE" ||
        rows.every((r) => z.email().safeParse(r.value).success),
      { message: "Escribe un correo válido." },
    );
}

export type ContactPoint = z.output<
  ReturnType<typeof contactPointsSchema>
>[number];
export type ContactPointInput = z.input<
  ReturnType<typeof contactPointsSchema>
>[number];

// POR QUÉ: lo guardado se lee sin validar formato ni repetidos, para no esconder un dato anterior a la validación
// (un correo mal escrito sigue a la vista y se corrige al editar). TRAMPA: un JSON sin la forma de lista no rompe la
// ficha; se muestra vacío.
export function parseStoredContactPoints(
  json: unknown,
  channel: ContactChannel,
): ContactPoint[] {
  const parsed = z
    .array(entry(channel))
    .transform((rows) => withOnePrimary(rows.filter((r) => r.value !== "")))
    .safeParse(json);
  return parsed.success ? parsed.data : [];
}

// El valor principal de una lista: el que prellena el CV, la documentación y la columna de un solo valor.
export function primaryValue(points: readonly ContactPoint[]): string | null {
  return points.find((p) => p.isPrimary)?.value ?? null;
}

function withOnePrimary<T extends { isPrimary: boolean }>(rows: T[]): T[] {
  const first = Math.max(
    0,
    rows.findIndex((r) => r.isPrimary),
  );
  return rows.map((r, i) => ({ ...r, isPrimary: i === first }));
}
