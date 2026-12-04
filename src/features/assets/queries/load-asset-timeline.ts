// src/features/assets/queries/load-asset-timeline.ts
// Línea de tiempo de un equipo: sus movimientos y los de las piezas que entraron o salieron de él, del más
// reciente al más antiguo (AGENTS.md §2.12). REGLA: el libro pasa por scopeAssetMovementQuery (regla 7).
import { toSizeLabel } from "@/domain/assets/to-configuration-summary";
import type { SessionUser } from "@/server/authz/roles";
import { scopeAssetMovementQuery } from "@/server/authz/scope-asset-query";
import { prisma } from "@/server/db";
import { describeMovement, type MovementPlace } from "../describe-movement";
import type { TimelineEvent } from "../types";

const LIMIT = 200;

export async function loadAssetTimeline(
  user: SessionUser,
  assetId: string,
): Promise<TimelineEvent[]> {
  const rows = await prisma.assetMovement.findMany({
    where: {
      AND: [
        scopeAssetMovementQuery(user),
        { OR: [{ assetId }, { fromAssetId: assetId }, { toAssetId: assetId }] },
      ],
    },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take: LIMIT,
    include: {
      operation: {
        select: {
          reason: true,
          actor: { select: { user: { select: { name: true } } } },
        },
      },
      component: {
        select: {
          model: true,
          capacityGb: true,
          componentType: { select: { name: true } },
        },
      },
      fromWarehouse: { select: { name: true } },
      toWarehouse: { select: { name: true } },
      fromCustodian: { select: { user: { select: { name: true } } } },
      toCustodian: { select: { user: { select: { name: true } } } },
      fromAsset: { select: { id: true, tag: true } },
      toAsset: { select: { id: true, tag: true } },
    },
  });
  // POR QUÉ: el alta de un equipo registra un movimiento por pieza; en la línea de tiempo van junto al equipo.
  const altaPieces = new Map<string, string[]>();
  for (const row of rows)
    if (row.kind === "ALTA" && row.component && row.toAssetId === assetId)
      altaPieces.set(row.operationId, [
        ...(altaPieces.get(row.operationId) ?? []),
        pieceText(row.component),
      ]);
  const shown = rows.filter(
    (row) =>
      !(
        row.kind === "ALTA" &&
        row.component &&
        altaPieces.has(row.operationId) &&
        hasAssetAlta(rows, row.operationId)
      ),
  );
  return shown.map((row) => {
    const text = describeMovement(
      {
        kind: row.kind,
        assetId: row.assetId,
        piece: row.component ? pieceText(row.component) : null,
        from: place(row.fromWarehouse, row.fromCustodian, row.fromAsset),
        to: place(row.toWarehouse, row.toCustodian, row.toAsset),
        profileBefore: asRecord(row.profileBefore),
        profileAfter: asRecord(row.profileAfter),
        conditionBefore: row.conditionBefore,
        conditionAfter: row.conditionAfter,
        tagBefore: row.tagBefore,
        tagAfter: row.tagAfter,
        registeredPieces: row.componentId
          ? undefined
          : [...(altaPieces.get(row.operationId) ?? [])].reverse(),
      },
      assetId,
    );
    return {
      id: row.id,
      operationId: row.operationId,
      at: row.createdAt.toISOString(),
      kind: row.kind,
      componentId: row.componentId,
      ...text,
      actorName: row.operation.actor?.user.name ?? "Sincronización automática",
      reason: row.operation.reason,
    };
  });
}

function hasAssetAlta(
  rows: { kind: string; assetId: string | null; operationId: string }[],
  operationId: string,
) {
  return rows.some(
    (r) =>
      r.kind === "ALTA" && r.assetId !== null && r.operationId === operationId,
  );
}

function pieceText(c: {
  model: string | null;
  capacityGb: number | null;
  componentType: { name: string };
}) {
  const value = c.capacityGb ? toSizeLabel(c.capacityGb) : c.model;
  return value ? `${c.componentType.name} ${value}` : c.componentType.name;
}

function place(
  warehouse: { name: string } | null,
  custodian: { user: { name: string } } | null,
  asset: { id: string; tag: string } | null,
): MovementPlace {
  return {
    warehouse: warehouse?.name ?? null,
    person: custodian?.user.name ?? null,
    assetTag: asset?.tag ?? null,
    assetId: asset?.id ?? null,
  };
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}
