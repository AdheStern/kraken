// src/features/sales-control/queries/get-cv-contact-options.ts
// Contactos activos del cliente de un CV, para elegir el contacto de la cabecera, con la dirección de su sucursal
// (AGENTS.md §2.1).
// LIMITACIÓN: sin alcance propio; el editor ya pasó la authz del CV y solo se piden los de su cliente.
import { toSortedValues } from "@/features/admin/queries/contact-point-values";
import { prisma } from "@/server/db";
import type { CvContactOption } from "../types";

export async function getCvContactOptions(
  customerId: string,
): Promise<CvContactOption[]> {
  const contacts = await prisma.customerContact.findMany({
    where: { customerId, isActive: true },
    orderBy: { name: "asc" },
    include: { branch: { select: { address: true, isActive: true } } },
  });
  return contacts.map((c) => {
    const emails = toSortedValues(c.emails, "EMAIL");
    const phones = toSortedValues(c.phones, "PHONE");
    return {
      id: c.id,
      label: c.name,
      hint: c.position ?? undefined,
      name: c.name,
      email: emails[0] ?? "",
      phone: phones[0] ?? "",
      emails,
      phones,
      // REGLA: con sucursal activa y con dirección, la del CV es la de la sucursal; si no, la general (decisión 2026-11-11).
      address: c.branch?.isActive ? (c.branch.address ?? "") : "",
    };
  });
}
