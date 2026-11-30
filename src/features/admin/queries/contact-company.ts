// src/features/admin/queries/contact-company.ts
// La empresa de un puesto de contacto: un cliente o un proveedor (decisión 2026-11-30). Lo comparten la ficha, el
// directorio, la búsqueda y el aviso de duplicados para leerla y nombrarla igual en todas partes.

import type { ContactCompany } from "@/domain/customers/contact-company";
import type { Prisma } from "@/generated/prisma/client";

export const COMPANY_SELECT = {
  customer: { select: { id: true, name: true } },
  supplier: { select: { id: true, name: true } },
} satisfies Prisma.CustomerContactSelect;

type Row = {
  customer: { id: string; name: string } | null;
  supplier: { id: string; name: string } | null;
};

// TRAMPA: el CHECK cliente_contacto_empresa_ck garantiza que hay exactamente una de las dos.
export function toCompany(row: Row): ContactCompany {
  if (row.customer) return { kind: "CLIENTE", ...row.customer };
  if (row.supplier) return { kind: "PROVEEDOR", ...row.supplier };
  throw new Error("Puesto de contacto sin cliente ni proveedor.");
}

// Ordena los otros puestos por el nombre de su empresa, sea cliente o proveedor.
export const COMPANY_ORDER = [
  { customer: { name: "asc" } },
  { supplier: { name: "asc" } },
] satisfies Prisma.CustomerContactOrderByWithRelationInput[];
