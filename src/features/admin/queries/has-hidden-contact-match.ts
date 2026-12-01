// src/features/admin/queries/has-hidden-contact-match.ts
// ¿El contacto que se va a crear ya existe fuera de lo que ve quien lo crea? Solo responde sí o no (decisión
// 2026-11-30): el aviso anónimo evita duplicar la persona sin mostrar su nombre ni su cliente. Compara cualquiera de
// los correos o teléfonos escritos con todos los de cada lista (decisión 2026-12-01).
// REGLA: busca lo que scopeContactQuery deja fuera (regla 7) y no devuelve datos del contacto.
import { findContactMatches } from "@/domain/customers/contact-matching";
import { canManageContacts } from "@/server/authz/contact-permissions";
import type { SessionUser } from "@/server/authz/roles";
import { scopeContactQuery } from "@/server/authz/scope-contact-query";
import { prisma } from "@/server/db";
import { contactIdsByPoints } from "./contact-ids-by-points";
import { toPointValues, toSearchPoints } from "./contact-point-values";

const TAKE = 20;

export async function hasHiddenContactMatch(
  user: SessionUser,
  input: { emails: readonly string[]; phones: readonly string[] },
): Promise<boolean> {
  if (canManageContacts(user)) return false;
  const points = toSearchPoints(input);
  const ids = await contactIdsByPoints(points);
  if (ids.length === 0) return false;
  const rows = await prisma.customerContact.findMany({
    where: { AND: [{ id: { in: ids } }, { NOT: scopeContactQuery(user) }] },
    take: TAKE,
    select: {
      id: true,
      personId: true,
      name: true,
      emails: true,
      phones: true,
    },
  });
  // POR QUÉ: sin nombre, solo cuentan el correo o el teléfono exactos; un nombre parecido revelaría quién existe.
  const candidates = rows.map((r) => ({
    contactId: r.id,
    personId: r.personId,
    name: r.name,
    ...toPointValues(r),
    company: { kind: "CLIENTE" as const, id: "", name: "" },
    position: null,
    isActive: true,
  }));
  return findContactMatches({ name: "", ...points }, candidates).length > 0;
}
