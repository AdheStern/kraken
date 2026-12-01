// src/features/documentation/queries/get-doc-project-form-options.ts
// Catálogos activos de la cabecera de un proyecto de documentación: clientes y sus contactos, tecnologías y
// personas (AGENTS.md §2.10).
// LIMITACIÓN: sin alcance por usuario; son catálogos que cualquier usuario con rol elige en el formulario.

import { toSortedValues } from "@/features/admin/queries/contact-point-values";
import { customerHint } from "@/lib/customer-hint";
import { prisma } from "@/server/db";
import type { DocProjectFormOptions } from "../types";

export async function getDocProjectFormOptions(): Promise<DocProjectFormOptions> {
  const active = { isActive: true };
  const [customers, contacts, technologies, people] = await Promise.all([
    prisma.customer.findMany({ where: active, orderBy: { name: "asc" } }),
    prisma.customerContact.findMany({
      where: { ...active, customer: active },
      orderBy: { name: "asc" },
    }),
    prisma.technology.findMany({ where: active, orderBy: { name: "asc" } }),
    prisma.userProfile.findMany({
      where: active,
      select: {
        userId: true,
        user: { select: { name: true, email: true, image: true } },
      },
      orderBy: { user: { name: "asc" } },
    }),
  ]);
  return {
    customers: customers.map((c) => ({
      id: c.id,
      label: c.name,
      hint: customerHint(c),
    })),
    // POR QUÉ: solo contactos de clientes; los de proveedores no tienen cliente (decisión 2026-11-30).
    contacts: contacts.flatMap((c) =>
      c.customerId
        ? [
            {
              id: c.id,
              label: c.name,
              hint: c.position ?? undefined,
              customerId: c.customerId,
              name: c.name,
              email: toSortedValues(c.emails, "EMAIL")[0] ?? "",
              phone: toSortedValues(c.phones, "PHONE")[0] ?? "",
              emails: toSortedValues(c.emails, "EMAIL"),
              phones: toSortedValues(c.phones, "PHONE"),
            },
          ]
        : [],
    ),
    technologies: technologies.map((t) => ({ id: t.id, label: t.name })),
    people: people.map((p) => ({
      id: p.userId,
      label: p.user.name,
      hint: p.user.email,
      image: p.user.image,
    })),
  };
}
