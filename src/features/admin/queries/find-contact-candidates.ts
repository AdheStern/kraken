// src/features/admin/queries/find-contact-candidates.ts
// Puestos de contacto que podrían ser la misma persona que se va a crear: un correo en común, un teléfono que termina
// en los mismos 7 dígitos (en sus listas, decisión 2026-12-01) o el nombre comparte su apellido (decisión 2026-11-06). findContactMatches decide; esto solo acota la búsqueda.
// LIMITACIÓN: con el alcance de quien crea (regla 7): un duplicado fuera de sus áreas no se avisa; lo unifica
// después quien gestiona contactos.

import type { MatchCandidate } from "@/domain/customers/contact-matching";
import { normalizeContactName } from "@/domain/customers/contact-normalize";
import type { SessionUser } from "@/server/authz/roles";
import { scopeContactQuery } from "@/server/authz/scope-contact-query";
import { prisma } from "@/server/db";
import { COMPANY_SELECT, toCompany } from "./contact-company";
import { contactIdsByPoints } from "./contact-ids-by-points";
import { toPointValues, toSearchPoints } from "./contact-point-values";

const TAKE = 50;

export async function findContactCandidates(
  user: SessionUser,
  input: {
    name: string;
    emails: readonly string[];
    phones: readonly string[];
  },
): Promise<MatchCandidate[]> {
  const lastName = normalizeContactName(input.name).split(" ").at(-1) ?? "";
  const ids = await contactIdsByPoints(toSearchPoints(input));
  const or = [
    ...(ids.length > 0 ? [{ id: { in: ids } }] : []),
    ...(lastName.length >= 3
      ? [{ person: { normalizedName: { contains: lastName } } }]
      : []),
  ];
  if (or.length === 0) return [];
  const rows = await prisma.customerContact.findMany({
    where: { AND: [{ OR: or }, scopeContactQuery(user)] },
    take: TAKE,
    select: {
      id: true,
      personId: true,
      name: true,
      emails: true,
      phones: true,
      position: true,
      isActive: true,
      ...COMPANY_SELECT,
    },
  });
  return rows.map((r) => ({
    contactId: r.id,
    personId: r.personId,
    name: r.name,
    ...toPointValues(r),
    company: toCompany(r),
    position: r.position,
    isActive: r.isActive,
  }));
}
