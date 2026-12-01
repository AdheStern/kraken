// src/features/customers/queries/get-contact-person.ts
// Una persona de contacto con todos sus puestos, actuales y anteriores: su historial de empresas (decisión
// 2026-11-06). REGLA: los puestos pasan por scopeContactQuery; sus datos personales solo los ve quien gestiona.

import {
  COMPANY_SELECT,
  toCompany,
} from "@/features/admin/queries/contact-company";
import {
  CONTACT_SELECT,
  toContactView,
} from "@/features/admin/queries/contact-view";
import { parseStoredContactPoints } from "@/features/admin/schemas/contact-points-schema";
import { canManageCommercialCatalogs } from "@/server/authz/admin-permissions";
import type { SessionUser } from "@/server/authz/roles";
import { scopeContactQuery } from "@/server/authz/scope-contact-query";
import { prisma } from "@/server/db";
import type { ContactPersonView } from "../types";

export async function getContactPerson(
  user: SessionUser,
  personId: string,
): Promise<ContactPersonView | null> {
  const person = await prisma.contactPerson.findUnique({
    where: { id: personId },
    select: {
      id: true,
      name: true,
      personalEmails: true,
      personalPhones: true,
      positions: {
        where: scopeContactQuery(user),
        orderBy: [{ isActive: "desc" }, { startedOn: "desc" }],
        select: {
          ...CONTACT_SELECT,
          ...COMPANY_SELECT,
        },
      },
    },
  });
  if (!person || person.positions.length === 0) return null;
  const manages = canManageCommercialCatalogs(user);
  return {
    id: person.id,
    name: person.name,
    personalEmails: manages
      ? parseStoredContactPoints(person.personalEmails, "EMAIL")
      : [],
    personalPhones: manages
      ? parseStoredContactPoints(person.personalPhones, "PHONE")
      : [],
    positions: person.positions.map((row) => ({
      ...toContactView(row),
      company: toCompany(row),
    })),
  };
}
