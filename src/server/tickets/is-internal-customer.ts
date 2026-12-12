// src/server/tickets/is-internal-customer.ts
// Si el cliente de un ticket es el interno (la propia DIMA, decisión 2026-12-12): sus tickets no dejan horas
// pendientes sin bolsa ni avisan al cerrarse, porque nadie le vende horas.
import type { Tx } from "@/server/db";

export async function isInternalCustomer(
  tx: Tx,
  customerId: string,
): Promise<boolean> {
  const count = await tx.customer.count({
    where: { id: customerId, isInternal: true },
  });
  return count > 0;
}
