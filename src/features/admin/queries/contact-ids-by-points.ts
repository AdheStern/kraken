// src/features/admin/queries/contact-ids-by-points.ts
// Puestos de contacto con alguno de estos correos o teléfonos en sus listas (decisión 2026-12-01), para el aviso de
// duplicados: el correo igual sin mayúsculas y el teléfono por sus últimos 7 dígitos.
// TRAMPA: el teléfono se guarda con bloques («+591 7123 4567»); se comparan solo los dígitos en SQL. Sin alcance:
// quien la usa combina estos ids con scopeContactQuery (regla 7).
import { prisma } from "@/server/db";

const TAKE = 50;

export async function contactIdsByPoints(input: {
  emails: readonly string[];
  phones: readonly string[];
}): Promise<string[]> {
  const emails = [...new Set(input.emails)];
  const tails = [...new Set(input.phones.map((p) => p.slice(-7)))];
  if (emails.length === 0 && tails.length === 0) return [];
  const rows = await prisma.$queryRaw<{ id: string }[]>`
    SELECT c.id::text AS id FROM core.cliente_contacto c
    WHERE EXISTS (
        SELECT 1 FROM jsonb_array_elements(c.correos) e
        WHERE lower(e->>'value') = ANY(${emails}::text[]))
      OR EXISTS (
        SELECT 1 FROM jsonb_array_elements(c.telefonos) e, unnest(${tails}::text[]) t
        WHERE regexp_replace(e->>'value', '\\D', '', 'g') LIKE '%' || t)
    LIMIT ${TAKE}`;
  return rows.map((r) => r.id);
}
