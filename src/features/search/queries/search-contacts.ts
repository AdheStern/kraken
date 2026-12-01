// src/features/search/queries/search-contacts.ts
// Grupo «Contactos» de la búsqueda global (decisiones 2026-11-06 y 2026-11-30): personas por nombre, correo,
// teléfono, cliente o proveedor,
// hasta 5, cada una con su puesto actual. REGLA: pasa por scopeContactQuery (regla 7).

import {
  COMPANY_SELECT,
  toCompany,
} from "@/features/admin/queries/contact-company";
import { contactIdsByText } from "@/features/admin/queries/contact-ids-by-text";
import type { SessionUser } from "@/server/authz/roles";
import { scopeContactQuery } from "@/server/authz/scope-contact-query";
import { prisma } from "@/server/db";
import type { SearchGroup } from "../types";

const TAKE = 5;

export async function searchContacts(
  user: SessionUser,
  query: string,
): Promise<SearchGroup> {
  const text = { contains: query, mode: "insensitive" as const };
  const pointIds = await contactIdsByText(query);
  const rows = await prisma.customerContact.findMany({
    where: {
      AND: [
        scopeContactQuery(user),
        { isActive: true },
        {
          OR: [
            { name: text },
            // Correos y teléfonos de sus listas (decisión 2026-12-01).
            { id: { in: pointIds } },
            { customer: { name: text } },
            { customer: { acronym: text } },
            { supplier: { name: text } },
          ],
        },
      ],
    },
    orderBy: { name: "asc" },
    take: TAKE,
    select: {
      id: true,
      personId: true,
      name: true,
      position: true,
      ...COMPANY_SELECT,
    },
  });
  return {
    label: "Contactos",
    items: rows.map((r) => ({
      id: r.id,
      label: r.name,
      hint: [r.position, toCompany(r).name].filter(Boolean).join(" · "),
      href: `/clientes/contactos/${r.personId}`,
    })),
  };
}
