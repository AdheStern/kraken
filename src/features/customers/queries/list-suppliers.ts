// src/features/customers/queries/list-suppliers.ts
// Proveedores del catálogo con búsqueda por nombre o NIT, para la pestaña «Proveedores» de Clientes (decisión
// 2026-11-30); los dados de baja van al final. LIMITACIÓN: sin alcance por usuario, como el listado de clientes: es
// un catálogo; los contactos de cada uno pasan por scopeContactQuery en su ficha.
import { prisma } from "@/server/db";
import type { SupplierRow } from "../types";

const LIMIT = 200;

export async function listSuppliers(search: string): Promise<SupplierRow[]> {
  const q = search.trim();
  const rows = await prisma.supplier.findMany({
    where: q
      ? {
          OR: [
            { name: { contains: q, mode: "insensitive" } },
            { taxId: { contains: q } },
          ],
        }
      : {},
    orderBy: [{ isActive: "desc" }, { name: "asc" }],
    take: LIMIT,
    select: {
      id: true,
      name: true,
      taxId: true,
      isActive: true,
      _count: { select: { contacts: { where: { isActive: true } } } },
    },
  });
  return rows.map(({ _count, ...row }) => ({
    ...row,
    contactCount: _count.contacts,
  }));
}
