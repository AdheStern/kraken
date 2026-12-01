// src/features/admin/queries/contact-ids-by-text.ts
// Puestos de contacto con un correo o teléfono de sus listas que contiene el texto buscado (decisión 2026-12-01),
// para la libreta y la búsqueda global. Un teléfono también se encuentra por sus dígitos: «71234567» encuentra
// «+591 7123 4567». Sin alcance: quien la usa combina estos ids con scopeContactQuery (regla 7).
import { prisma } from "@/server/db";

const TAKE = 500;

export async function contactIdsByText(query: string): Promise<string[]> {
  const text = query.trim();
  if (!text) return [];
  // POR QUÉ: % y _ son comodines de LIKE; se escapan para buscar el texto tal cual.
  const like = `%${text.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
  const digits = text.replace(/\D/g, "");
  const byDigits = digits.length >= 4 ? `%${digits}%` : null;
  const rows = await prisma.$queryRaw<{ id: string }[]>`
    SELECT c.id::text AS id FROM core.cliente_contacto c
    WHERE EXISTS (
        SELECT 1 FROM jsonb_array_elements(c.correos || c.telefonos) e
        WHERE e->>'value' ILIKE ${like})
      OR (${byDigits}::text IS NOT NULL AND EXISTS (
        SELECT 1 FROM jsonb_array_elements(c.telefonos) e
        WHERE regexp_replace(e->>'value', '\\D', '', 'g') LIKE ${byDigits}))
    LIMIT ${TAKE}`;
  return rows.map((r) => r.id);
}
