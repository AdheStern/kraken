// src/features/customers/queries/list-contacts.ts
// Directorio de contactos de clientes y proveedores (decisiones 2026-11-06 y 2026-11-30): busca por nombre, cargo,
// correo, teléfono, cliente, proveedor o municipio, y filtra por cliente, área, responsable de DIMA y si siguen activos. REGLA: pasa por scopeContactQuery.

import {
  COMPANY_SELECT,
  toCompany,
} from "@/features/admin/queries/contact-company";
import { contactIdsByText } from "@/features/admin/queries/contact-ids-by-text";
import {
  CONTACT_SELECT,
  toContactView,
} from "@/features/admin/queries/contact-view";
import type { Prisma } from "@/generated/prisma/client";
import type { SessionUser } from "@/server/authz/roles";
import { scopeContactQuery } from "@/server/authz/scope-contact-query";
import { prisma } from "@/server/db";
import type { ContactFilters, DirectoryContact } from "../types";

// POR QUÉ: en pantalla se pagina a 200; la exportación pide todos (sin tope).
export async function listContacts(
  user: SessionUser,
  filters: ContactFilters,
  take: number | undefined = 200,
): Promise<DirectoryContact[]> {
  const pointIds = await contactIdsByText(filters.query);
  const rows = await prisma.customerContact.findMany({
    where: { AND: [scopeContactQuery(user), toWhere(filters, pointIds)] },
    orderBy: [{ isActive: "desc" }, { name: "asc" }],
    take,
    select: {
      ...CONTACT_SELECT,
      ...COMPANY_SELECT,
    },
  });
  return rows.map((row) => ({
    ...toContactView(row),
    company: toCompany(row),
  }));
}

function toWhere(
  f: ContactFilters,
  pointIds: string[],
): Prisma.CustomerContactWhereInput {
  const q = f.query.trim();
  const text = { contains: q, mode: "insensitive" as const };
  return {
    ...(f.onlyActive ? { isActive: true } : {}),
    ...(f.customerId ? { customerId: f.customerId } : {}),
    ...(f.supplierId ? { supplierId: f.supplierId } : {}),
    ...(f.areaId ? { areas: { some: { areaId: f.areaId } } } : {}),
    ...(f.userId ? { assignees: { some: { userId: f.userId } } } : {}),
    ...(q
      ? {
          OR: [
            { name: text },
            { position: text },
            // Correos y teléfonos de sus listas (decisión 2026-12-01).
            { id: { in: pointIds } },
            { customer: { name: text } },
            { customer: { acronym: text } },
            { supplier: { name: text } },
            { municipality: { name: text } },
          ],
        }
      : {}),
  };
}
