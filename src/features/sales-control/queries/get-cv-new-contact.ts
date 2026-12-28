// src/features/sales-control/queries/get-cv-new-contact.ts
// Lo que necesita la cabecera del CV para crear un contacto de su cliente sin salir del editor (AGENTS.md §2.1,
// decisión 2026-12-28): las opciones del panel de contactos y si quien edita puede transferir. null si no crea contactos.
import { getContactFormOptions } from "@/features/admin/queries/get-contact-form-options";
import { getCustomerFormOptions } from "@/features/admin/queries/get-customer-form-options";
import {
  canCreateContacts,
  canManageContacts,
} from "@/server/authz/contact-permissions";
import type { SessionUser } from "@/server/authz/roles";
import { prisma } from "@/server/db";
import type { CvNewContact } from "../types";

export async function getCvNewContact(
  user: SessionUser,
  versionId: string,
  customerId: string,
): Promise<CvNewContact | null> {
  if (!canCreateContacts(user)) return null;
  const [contactOptions, { municipalities }, branches] = await Promise.all([
    getContactFormOptions(),
    getCustomerFormOptions(),
    prisma.customerBranch.findMany({
      where: { customerId, isActive: true },
      orderBy: { name: "asc" },
      select: { id: true, name: true },
    }),
  ]);
  return {
    versionId,
    customerId,
    canManage: canManageContacts(user),
    options: {
      ...contactOptions,
      municipalities,
      branches: branches.map((b) => ({ id: b.id, label: b.name })),
      // POR QUÉ: solo compartir y transferir usan la lista de clientes; el alta no la necesita en el navegador.
      customers: [],
    },
  };
}
