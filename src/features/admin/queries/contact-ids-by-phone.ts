// src/features/admin/queries/contact-ids-by-phone.ts
// Puestos de contacto cuyo teléfono termina en los mismos 7 dígitos, para el aviso de duplicados.
// TRAMPA: el teléfono se guarda con bloques («+591 7123 4567», decisión 2026-11-23); un contains sobre el texto no
// encuentra dígitos partidos por espacios, así que se comparan solo los dígitos en SQL. Sin alcance: quien la usa
// combina estos ids con scopeContactQuery (regla 7).
import { prisma } from "@/server/db";

const TAKE = 50;

export async function contactIdsByPhone(normalizedPhone: string) {
  const tail = normalizedPhone.slice(-7);
  const rows = await prisma.$queryRaw<{ id: string }[]>`
    SELECT id::text AS id FROM core.cliente_contacto
    WHERE regexp_replace(coalesce(telefono, ''), '\\D', '', 'g') LIKE ${`%${tail}`}
    LIMIT ${TAKE}`;
  return rows.map((r) => r.id);
}
