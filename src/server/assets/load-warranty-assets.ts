// src/server/assets/load-warranty-assets.ts
// Activos vivos cuya garantía termina entre hoy y el umbral mayor, con quién los tiene y los avisos que ya recibió su
// fecha de fin (job assets.warranty-notify, AGENTS.md §2.12). Proceso del sistema: sin alcance y nunca el costo.
import type { PrismaClient } from "@/generated/prisma/client";

export type WarrantyAssetRow = {
  id: string;
  status: string;
  tag: string;
  brand: { name: string } | null;
  model: string | null;
  capacityGb: number | null;
  holder: string;
  warrantyUntil: string;
  sentDays: number[];
};

export async function loadWarrantyAssets(
  db: PrismaClient,
  from: string,
  until: string,
): Promise<WarrantyAssetRow[]> {
  const assets = await db.asset.findMany({
    where: {
      status: { not: "BAJA" },
      warrantyUntil: {
        gte: new Date(`${from}T00:00:00Z`),
        lte: new Date(`${until}T00:00:00Z`),
      },
    },
    orderBy: [{ warrantyUntil: "asc" }, { tag: "asc" }],
    select: {
      id: true,
      status: true,
      tag: true,
      model: true,
      capacityGb: true,
      warrantyUntil: true,
      brand: { select: { name: true } },
      custodian: { select: { user: { select: { name: true } } } },
      warehouse: { select: { name: true } },
      warrantyLog: { select: { days: true, warrantyUntil: true } },
    },
  });
  return assets.map(({ custodian, warehouse, warrantyLog, ...asset }) => {
    const warrantyUntil =
      asset.warrantyUntil?.toISOString().slice(0, 10) ?? from;
    return {
      ...asset,
      warrantyUntil,
      holder: custodian?.user.name ?? warehouse?.name ?? "sin ubicación",
      sentDays: warrantyLog
        .filter(
          (n) => n.warrantyUntil.toISOString().slice(0, 10) === warrantyUntil,
        )
        .map((n) => n.days),
    };
  });
}
