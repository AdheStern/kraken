// src/features/admin/actions/upsert-customer.ts
// Crea o edita un cliente del catálogo. Los CV ya guardados conservan su copia de los datos (snapshot, §2.1).
"use server";

import { type ActionResult, actionError, actionOk } from "@/lib/action-result";
import { toActionError } from "@/server/action-errors";
import { recordAudit } from "@/server/audit/record-audit";
import { canManageCustomers } from "@/server/authz/contact-permissions";
import { prisma, runInTransaction } from "@/server/db";
import { guardCustomers } from "../customer-guard";
import {
  type CustomerInput,
  customerSchema,
} from "../schemas/customer-schemas";

export async function upsertCustomer(
  input: CustomerInput,
): Promise<ActionResult<{ id: string }>> {
  const { user, denied } = await guardCustomers(
    canManageCustomers,
    "crear o editar clientes",
  );
  if (denied) return denied;
  const parsed = customerSchema.safeParse(input);
  if (!parsed.success)
    return actionError("VALIDATION", parsed.error.issues[0].message);
  const { id, ...fields } = parsed.data;
  try {
    if (await hasUnknownTechnology(fields.vendorIds))
      return actionError(
        "VALIDATION",
        "Elige la tecnología de cada ID entre las del catálogo.",
      );
    const data = {
      ...fields,
      city: await municipalityName(fields.municipalityId),
    };
    const twin = await findTwin(data.name, data.taxId, id);
    if (twin)
      return actionError(
        "CONFLICT",
        `Ya existe «${twin.name}» con ese nombre o NIT. Ábrelo y edítalo en lugar de crear otro.`,
      );
    const saved = await runInTransaction(async (tx) => {
      const before = id
        ? await tx.customer.findUnique({ where: { id } })
        : null;
      const after = id
        ? await tx.customer.update({ where: { id }, data })
        : await tx.customer.create({ data });
      await recordAudit(tx, {
        actorId: user.id,
        entity: "core.cliente",
        entityId: after.id,
        action: id ? "EDITAR" : "CREAR",
        before,
        after,
      });
      return after;
    });
    return actionOk({ id: saved.id });
  } catch (error) {
    return toActionError(error, "upsertCustomer");
  }
}

// POR QUÉ: la ciudad de texto la copia cada versión del CV y su Excel (snapshot, §2.1); se llena con el municipio
// para que sigan funcionando sin cambios. Sin municipio no se toca la que escribieron antes del catálogo.
async function municipalityName(
  id: string | null,
): Promise<string | undefined> {
  if (!id) return undefined;
  const municipality = await prisma.municipality.findUnique({
    where: { id },
    select: { name: true },
  });
  return municipality?.name;
}

// POR QUÉ: ids_fabricante es JSON sin FK; una tecnología inexistente dejaría un ID sin marca.
async function hasUnknownTechnology(
  vendorIds: { technologyId: string | null }[] | undefined,
) {
  const ids = [
    ...new Set(
      (vendorIds ?? []).flatMap((v) =>
        v.technologyId ? [v.technologyId] : [],
      ),
    ),
  ];
  if (ids.length === 0) return false;
  const found = await prisma.technology.count({ where: { id: { in: ids } } });
  return found !== ids.length;
}

// POR QUÉ: un cliente repetido parte su historial de CV y sus bolsas en dos.
function findTwin(name: string, taxId: string | null, exceptId: string | null) {
  return prisma.customer.findFirst({
    where: {
      ...(exceptId ? { id: { not: exceptId } } : {}),
      OR: [
        { name: { equals: name, mode: "insensitive" } },
        ...(taxId ? [{ taxId }] : []),
      ],
    },
    select: { name: true },
  });
}
