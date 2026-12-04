// src/features/assets/queries/get-asset-handover.ts
// Datos del acta de entrega de un equipo: la operación ASIGNACION, el equipo, sus piezas con serial, de qué
// almacén salió y quién lo recibe (AGENTS.md §2.12). Sin costos (regla 12).
// REGLA: el movimiento pasa por scopeAssetMovementQuery (regla 7): lo ven TI, quien lo recibió y su gerente.
// LIMITACIÓN: las piezas son las de hoy; un acta reimpresa después de un cambio de piezas muestra las actuales.
import { toAssetDescription } from "@/domain/assets/to-asset-description";
import { toSizeLabel } from "@/domain/assets/to-configuration-summary";
import type { SessionUser } from "@/server/authz/roles";
import { scopeAssetMovementQuery } from "@/server/authz/scope-asset-query";
import { prisma } from "@/server/db";
import type { ReceiptData } from "@/server/inventory/receipt-pdf";

const WHEN = new Intl.DateTimeFormat("es-BO", {
  dateStyle: "long",
  timeStyle: "short",
  timeZone: "America/La_Paz",
});

export async function getAssetHandover(
  user: SessionUser,
  operationId: string,
): Promise<ReceiptData | null> {
  const move = await prisma.assetMovement.findFirst({
    where: {
      AND: [scopeAssetMovementQuery(user), { operationId, kind: "ASIGNACION" }],
    },
    include: {
      operation: {
        select: {
          reason: true,
          createdAt: true,
          actor: { select: { user: { select: { name: true } } } },
        },
      },
      fromWarehouse: { select: { name: true } },
      toCustodian: { select: { user: { select: { name: true } } } },
      asset: {
        include: {
          brand: { select: { name: true } },
          category: { select: { name: true } },
          components: {
            include: { componentType: { select: { name: true } } },
          },
        },
      },
    },
  });
  if (!move?.asset) return null;
  const { asset } = move;
  return {
    title: "Acta de entrega de equipo",
    number: asset.tag,
    issuedAt: WHEN.format(move.operation.createdAt),
    warehouse: move.fromWarehouse?.name ?? "—",
    destination: move.toCustodian?.user.name ?? "—",
    documentRef: null,
    notes: move.operation.reason,
    actor: move.operation.actor?.user.name ?? "—",
    customer: null,
    lines: [
      {
        quantity: "1",
        code: asset.tag,
        description: [asset.category.name, toAssetDescription(asset)]
          .filter(Boolean)
          .join(" "),
        serials: asset.serial ? [asset.serial] : [],
      },
      ...asset.components.map((c) => ({
        quantity: "1",
        code: c.componentType.name,
        description: c.capacityGb
          ? toSizeLabel(c.capacityGb)
          : (c.model ?? "—"),
        serials: c.serial ? [c.serial] : [],
      })),
    ],
    signatureLabels: ["Entrega (TI)", "Recibe: nombre, firma y fecha"],
  };
}
