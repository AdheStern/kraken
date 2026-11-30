// src/features/customers/queries/get-supplier.ts
// Un proveedor con los contactos que el usuario ve (activos primero), para su ficha (decisión 2026-11-30).
// REGLA: los contactos pasan por scopeContactQuery (regla 7), como los de un cliente.
import {
  CONTACT_SELECT,
  siblingSelect,
  toContactView,
  toSiblings,
} from "@/features/admin/queries/contact-view";
import type { SessionUser } from "@/server/authz/roles";
import { scopeContactQuery } from "@/server/authz/scope-contact-query";
import { prisma } from "@/server/db";
import type { SupplierDetail } from "../types";

export async function getSupplier(
  user: SessionUser,
  id: string,
): Promise<SupplierDetail | null> {
  const supplier = await prisma.supplier.findUnique({
    where: { id },
    select: {
      id: true,
      name: true,
      taxId: true,
      isActive: true,
      contacts: {
        where: scopeContactQuery(user),
        orderBy: [{ isActive: "desc" }, { name: "asc" }],
        select: { ...CONTACT_SELECT, ...siblingSelect(user) },
      },
    },
  });
  if (!supplier) return null;
  return {
    ...supplier,
    contacts: supplier.contacts.map((c) => toContactView(c, toSiblings(c))),
  };
}
