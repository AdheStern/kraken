// src/server/assets/load-workshop-state.ts
// Bloquea las piezas que se mueven y los equipos que tocan, siempre en el mismo orden, y arma la foto que valida
// validateWorkshopOperation (AGENTS.md §2.12): ranuras de cada equipo y lugar real de cada pieza.

import { toSizeLabel } from "@/domain/assets/to-configuration-summary";
import type {
  WorkshopAsset,
  WorkshopComponent,
  WorkshopLocation,
} from "@/domain/assets/validate-workshop-operation";
import type { Tx } from "@/server/db";

export type WorkshopRequestMove = {
  componentId: string;
  from: WorkshopLocation;
  to: WorkshopLocation;
};

export type WorkshopState = {
  assets: WorkshopAsset[];
  components: WorkshopComponent[];
  custodianIds: string[];
};

export async function loadWorkshopState(
  tx: Tx,
  moves: readonly WorkshopRequestMove[],
): Promise<WorkshopState> {
  const movedIds = [...new Set(moves.map((m) => m.componentId))].sort();
  // TRAMPA: bloquear en orden de id evita el abrazo mortal entre dos operaciones de taller simultáneas.
  await tx.$queryRaw`SELECT id FROM activos.componente WHERE id = ANY(${movedIds}::uuid[]) ORDER BY id FOR UPDATE`;
  const moved = await tx.assetComponent.findMany({
    where: { id: { in: movedIds } },
    select: { assetId: true },
  });
  const assetIds = [
    ...new Set([
      ...moved.flatMap((c) => (c.assetId ? [c.assetId] : [])),
      ...moves.flatMap((m) =>
        [m.from, m.to].filter((p) => p.kind === "ASSET").map((p) => p.id),
      ),
    ]),
  ].sort();
  await tx.$queryRaw`SELECT id FROM activos.activo WHERE id = ANY(${assetIds}::uuid[]) ORDER BY id FOR UPDATE`;
  const assets = await loadAssets(tx, assetIds);
  const components = await tx.assetComponent.findMany({
    where: { OR: [{ id: { in: movedIds } }, { assetId: { in: assetIds } }] },
    include: { componentType: { select: { code: true, name: true } } },
  });
  return {
    assets: assets.map(toWorkshopAsset),
    components: components.map((c) => ({
      id: c.id,
      label: pieceLabel(c),
      typeCode: c.componentType.code,
      typeName: c.componentType.name,
      location: c.assetId
        ? { kind: "ASSET", id: c.assetId }
        : { kind: "WAREHOUSE", id: c.warehouseId ?? "" },
    })),
    custodianIds: assets.flatMap((a) => (a.custodianId ? [a.custodianId] : [])),
  };
}

async function loadAssets(tx: Tx, assetIds: string[]) {
  return tx.asset.findMany({
    where: { id: { in: assetIds } },
    select: {
      id: true,
      tag: true,
      status: true,
      custodianId: true,
      category: {
        select: {
          slots: {
            select: {
              maxCount: true,
              componentType: { select: { code: true } },
            },
          },
        },
      },
    },
  });
}

type LoadedAsset = Awaited<ReturnType<typeof loadAssets>>[number];

function toWorkshopAsset(a: LoadedAsset): WorkshopAsset {
  return {
    id: a.id,
    tag: a.tag,
    isDisposed: a.status === "BAJA",
    slots: Object.fromEntries(
      a.category.slots.map((s) => [s.componentType.code, s.maxCount]),
    ),
  };
}

function pieceLabel(c: {
  model: string | null;
  capacityGb: number | null;
  serial: string | null;
  componentType: { name: string };
}): string {
  const value = c.capacityGb ? toSizeLabel(c.capacityGb) : c.model;
  const name = value
    ? `${c.componentType.name} ${value}`
    : c.componentType.name;
  return c.serial ? `${name} (S/N ${c.serial})` : name;
}
