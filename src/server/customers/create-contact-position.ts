// src/server/customers/create-contact-position.ts
// Da de alta un puesto de contacto en un cliente o en un proveedor (decisión 2026-11-30): con una persona ya
// existente (agregarle un puesto o transferirla) o creando la persona nueva con su nombre normalizado (2026-11-06).
import { normalizeContactName } from "@/domain/customers/contact-normalize";
import type { Prisma } from "@/generated/prisma/client";
import type { Tx } from "@/server/db";

// REGLA: exactamente uno de customerId y supplierId (CHECK cliente_contacto_empresa_ck); la sucursal es de clientes.
export type NewPosition = {
  customerId?: string | null;
  supplierId?: string | null;
  // Sin persona se crea una nueva con este nombre.
  personId?: string | null;
  name: string;
  position?: string | null;
  email?: string | null;
  phone?: string | null;
  // Listas de correos y teléfonos (decisión 2026-12-01); email y phone llevan su principal.
  emails?: Prisma.InputJsonValue;
  phones?: Prisma.InputJsonValue;
  municipalityId?: string | null;
  branchId?: string | null;
  startedOn?: Date | null;
  areaIds?: readonly string[];
  userIds?: readonly string[];
};

export async function createContactPosition(tx: Tx, input: NewPosition) {
  const { personId, areaIds = [], userIds = [], ...fields } = input;
  companyWhere(input);
  const person = personId
    ? await tx.contactPerson.findUniqueOrThrow({ where: { id: personId } })
    : await tx.contactPerson.create({
        data: {
          name: fields.name,
          normalizedName: normalizeContactName(fields.name),
        },
      });
  return tx.customerContact.create({
    data: {
      ...fields,
      name: person.name,
      personId: person.id,
      areas: { create: areaIds.map((areaId) => ({ areaId })) },
      assignees: { create: userIds.map((userId) => ({ userId })) },
    },
  });
}

// El cliente o el proveedor del puesto como filtro; sin uno de los dos (o con ambos) no hay puesto válido.
export function companyWhere(input: {
  customerId?: string | null;
  supplierId?: string | null;
}): { customerId: string } | { supplierId: string } {
  if (input.customerId && !input.supplierId)
    return { customerId: input.customerId };
  if (input.supplierId && !input.customerId)
    return { supplierId: input.supplierId };
  throw new Error("Un puesto de contacto es de un cliente o de un proveedor.");
}
