// src/features/admin/queries/contact-point-values.ts
// Correos y teléfonos de un puesto como texto plano (decisión 2026-12-01): para el aviso de duplicados, los valores
// de sus listas guardadas y los escritos, normalizados; para el CV y la documentación, la principal primero.
import {
  normalizeEmail,
  normalizePhone,
} from "@/domain/customers/contact-normalize";
import {
  type ContactChannel,
  parseStoredContactPoints,
} from "../schemas/contact-points-schema";

export function toPointValues(row: { emails: unknown; phones: unknown }): {
  emails: string[];
  phones: string[];
} {
  return {
    emails: parseStoredContactPoints(row.emails, "EMAIL").map((p) => p.value),
    phones: parseStoredContactPoints(row.phones, "PHONE").map((p) => p.value),
  };
}

export function toSearchPoints(input: {
  emails: readonly string[];
  phones: readonly string[];
}): { emails: string[]; phones: string[] } {
  return {
    emails: input.emails.flatMap((e) => normalizeEmail(e) ?? []),
    phones: input.phones.flatMap((p) => normalizePhone(p) ?? []),
  };
}

// Los valores de una lista guardada con la principal primero: lo que ofrecen el CV y la documentación al elegir un
// contacto (decisión 2026-12-01).
export function toSortedValues(
  json: unknown,
  channel: ContactChannel,
): string[] {
  return parseStoredContactPoints(json, channel)
    .sort((a, b) => Number(b.isPrimary) - Number(a.isPrimary))
    .map((p) => p.value);
}
