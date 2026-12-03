// src/features/assets/queries/get-component-trajectory.ts
// Recorrido de una pieza: por qué equipos y almacenes pasó y cuándo, en tramos para el diagrama de carriles
// (AGENTS.md §2.12, buildTrajectory). REGLA: la pieza pasa por scopeAssetComponentQuery y su libro por
// scopeAssetMovementQuery (regla 7): quien no ve todo solo ve los pasos por sus equipos.
import { buildTrajectory, type Place } from "@/domain/assets/build-trajectory";
import { toSizeLabel } from "@/domain/assets/to-configuration-summary";
import type { SessionUser } from "@/server/authz/roles";
import {
  scopeAssetComponentQuery,
  scopeAssetMovementQuery,
} from "@/server/authz/scope-asset-query";
import { prisma } from "@/server/db";
import type { ComponentTrajectory } from "../types";

export async function getComponentTrajectory(
  user: SessionUser,
  componentId: string,
): Promise<ComponentTrajectory | null> {
  const component = await prisma.assetComponent.findFirst({
    where: { AND: [scopeAssetComponentQuery(user), { id: componentId }] },
    include: { componentType: { select: { name: true } } },
  });
  if (!component) return null;
  const moves = await prisma.assetMovement.findMany({
    where: { AND: [scopeAssetMovementQuery(user), { componentId }] },
    orderBy: { createdAt: "asc" },
    include: {
      operation: { select: { reason: true } },
      toAsset: { select: { id: true, tag: true } },
      toWarehouse: { select: { id: true, name: true } },
    },
  });
  const names = new Map<string, string>();
  const changes = moves.map((m) => {
    const to: Place | null = m.toAsset
      ? { kind: "ASSET", id: m.toAsset.id }
      : m.toWarehouse
        ? { kind: "WAREHOUSE", id: m.toWarehouse.id }
        : null;
    if (m.toAsset) names.set(m.toAsset.id, m.toAsset.tag);
    if (m.toWarehouse) names.set(m.toWarehouse.id, m.toWarehouse.name);
    return { at: m.createdAt, to, reason: m.operation.reason };
  });
  const segments = buildTrajectory(changes);
  const value = component.capacityGb
    ? toSizeLabel(component.capacityGb)
    : component.model;
  return {
    id: component.id,
    label: [component.componentType.name, value].filter(Boolean).join(" "),
    serial: component.serial,
    segments: segments.map((s) => ({
      kind: s.place.kind === "ASSET" ? "ASSET" : "WAREHOUSE",
      placeId: s.place.id,
      placeName: names.get(s.place.id) ?? "—",
      from: s.from.toISOString(),
      until: s.until?.toISOString() ?? null,
      reason:
        changes.find((c) => c.at.getTime() === s.from.getTime())?.reason ??
        null,
    })),
  };
}
