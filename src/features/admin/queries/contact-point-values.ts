// src/features/admin/queries/contact-point-values.ts
// Correos y teléfonos de un puesto como texto plano para el aviso de duplicados (decisión 2026-12-01): los valores
// de sus listas guardadas y los escritos en el formulario, normalizados para comparar.
import {
  normalizeEmail,
  normalizePhone,
} from "@/domain/customers/contact-normalize";
import { parseStoredContactPoints } from "../schemas/contact-points-schema";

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
