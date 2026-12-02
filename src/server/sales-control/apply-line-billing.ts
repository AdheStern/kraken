// src/server/sales-control/apply-line-billing.ts
// Aplica el N° de factura y el cobro a los ítems de una versión en cualquier estado y copia lo que cambió a la línea
// del mismo linaje de la versión siguiente aún sin aprobar (AGENTS.md §2.3, decisión 2026-12-02).
import type { Tx } from "@/server/db";
import { findFollowingVersion } from "./find-following-version";

export type LineBillingRecord = {
  id: string;
  invoiceNumber: string | null;
  collected: boolean;
};
type BillingPatch = {
  invoiceNumber?: string | null;
  collectedAt?: Date | null;
  collectedById?: string | null;
};
type Change = { before: LineBillingRecord; after: LineBillingRecord };
export type LineBillingResult =
  | { ok: true; changes: Change[] }
  | { ok: false; message: string };

export async function applyLineBilling(
  tx: Tx,
  cvId: string,
  versionId: string,
  records: LineBillingRecord[],
  actorId: string,
): Promise<LineBillingResult> {
  const current = await tx.cvLine.findMany({
    where: { versionId, id: { in: records.map((r) => r.id) } },
    select: {
      id: true,
      kind: true,
      originLineId: true,
      invoiceNumber: true,
      collectedAt: true,
    },
  });
  const byId = new Map(current.map((line) => [line.id, line]));
  const following = await findFollowingVersion(tx, cvId, versionId);
  const now = new Date();
  const changes: Change[] = [];
  for (const record of records) {
    const line = byId.get(record.id);
    if (!line || line.kind !== "ITEM")
      return { ok: false, message: "Una de las líneas ya no está en el CV." };
    const before = {
      id: line.id,
      invoiceNumber: line.invoiceNumber,
      collected: line.collectedAt !== null,
    };
    const patch: BillingPatch = {};
    if (before.invoiceNumber !== record.invoiceNumber)
      patch.invoiceNumber = record.invoiceNumber;
    // REGLA: la hora y quién cobró los pone el servidor; desmarcar los borra (decisión 2026-12-02).
    if (before.collected !== record.collected) {
      patch.collectedAt = record.collected ? now : null;
      patch.collectedById = record.collected ? actorId : null;
    }
    if (Object.keys(patch).length === 0) continue;
    changes.push({ before, after: record });
    // TRAMPA: en serie; dentro de una transacción el cliente usa una sola conexión y pg@9 rechaza consultas en paralelo.
    await tx.cvLine.update({ where: { id: line.id }, data: patch });
    if (following)
      await tx.cvLine.updateMany({
        where: {
          versionId: following.id,
          originLineId: line.originLineId ?? line.id,
          kind: "ITEM",
        },
        data: patch,
      });
  }
  return { ok: true, changes };
}
