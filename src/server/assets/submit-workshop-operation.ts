// src/server/assets/submit-workshop-operation.ts
// Registra una operación de taller: varias piezas que pasan entre equipos y almacenes, validada entera y guardada
// en una sola transacción con un movimiento por pieza (AGENTS.md §2.12, regla 6, caso ACTIVOS-01).
import { validateWorkshopOperation } from "@/domain/assets/validate-workshop-operation";
import { recordAudit } from "@/server/audit/record-audit";
import type { Tx } from "@/server/db";
import { notify } from "@/server/notifications/notify";
import { AssetRuleError } from "./asset-errors";
import {
  loadWorkshopState,
  type WorkshopRequestMove,
} from "./load-workshop-state";

export type WorkshopOperationData = {
  reason: string;
  moves: WorkshopRequestMove[];
};

export async function submitWorkshopOperation(
  tx: Tx,
  actorId: string,
  data: WorkshopOperationData,
): Promise<{ operationId: string }> {
  const state = await loadWorkshopState(tx, data.moves);
  const result = validateWorkshopOperation({ ...state, moves: data.moves });
  if (!result.ok)
    throw new AssetRuleError("VALIDATION", result.errors.join(" "));
  await checkWarehouses(tx, data.moves);
  const operation = await tx.assetOperation.create({
    data: { kind: "TALLER", actorId, reason: data.reason },
  });
  for (const move of result.moves) {
    await tx.assetMovement.create({
      data: {
        operationId: operation.id,
        kind: move.kind,
        componentId: move.componentId,
        fromAssetId: move.from.kind === "ASSET" ? move.from.id : null,
        fromWarehouseId: move.from.kind === "WAREHOUSE" ? move.from.id : null,
        toAssetId: move.to.kind === "ASSET" ? move.to.id : null,
        toWarehouseId: move.to.kind === "WAREHOUSE" ? move.to.id : null,
      },
    });
    const installed = move.to.kind === "ASSET";
    await tx.assetComponent.update({
      where: { id: move.componentId },
      data: {
        status: installed ? "INSTALADO" : "SUELTO",
        assetId: installed ? move.to.id : null,
        warehouseId: installed ? null : move.to.id,
      },
    });
  }
  await recordAudit(tx, {
    actorId,
    entity: "activos.operacion",
    entityId: operation.id,
    action: "TALLER",
    after: { reason: data.reason, moves: result.moves },
  });
  await notifyCustodians(tx, state.custodianIds, actorId, data.reason);
  return { operationId: operation.id };
}

// REGLA: una pieza suelta queda en un almacén activo; TRANSITO es solo de los traspasos (§2.12).
async function checkWarehouses(
  tx: Tx,
  moves: readonly WorkshopRequestMove[],
): Promise<void> {
  const ids = [
    ...new Set(
      moves.filter((m) => m.to.kind === "WAREHOUSE").map((m) => m.to.id),
    ),
  ];
  if (ids.length === 0) return;
  const usable = await tx.assetWarehouse.count({
    where: { id: { in: ids }, isActive: true, kind: { not: "TRANSITO" } },
  });
  if (usable !== ids.length)
    throw new AssetRuleError(
      "VALIDATION",
      "Una pieza va a un almacén de baja o de tránsito; elige otro.",
    );
}

async function notifyCustodians(
  tx: Tx,
  userIds: string[],
  actorId: string,
  reason: string,
) {
  await notify(tx, {
    event: "ACTIVO_PIEZAS",
    userIds: userIds.filter((id) => id !== actorId),
    title: "Cambiaron las piezas de tu equipo",
    body: `TI registró un cambio de piezas: «${reason}». Revisa la ficha de tu equipo.`,
    link: "/activos",
  });
}
