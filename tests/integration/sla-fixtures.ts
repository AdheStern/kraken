// tests/integration/sla-fixtures.ts
// Guarda una política de SLA, general o de un cliente, para las pruebas (AGENTS.md §2.7); la base de pruebas no
// trae políticas sembradas.
import type { PrismaClient } from "@/generated/prisma/client";
import type { BagModality, TicketPriority } from "@/generated/prisma/enums";

export async function saveSlaPolicy(
  db: PrismaClient,
  policy: {
    customerId?: string | null;
    modality: BagModality;
    priority: TicketPriority;
    firstResponseMinutes: number;
    resolutionMinutes: number;
  },
) {
  const key = {
    customerId: policy.customerId ?? null,
    modality: policy.modality,
    priority: policy.priority,
  };
  const values = {
    firstResponseMinutes: policy.firstResponseMinutes,
    resolutionMinutes: policy.resolutionMinutes,
    isActive: true,
  };
  // TRAMPA: la clave única lleva cliente_id nulo en la general; Prisma no la acepta en un upsert.
  const found = await db.slaPolicy.findFirst({ where: key });
  return found
    ? db.slaPolicy.update({ where: { id: found.id }, data: values })
    : db.slaPolicy.create({ data: { ...key, ...values } });
}
