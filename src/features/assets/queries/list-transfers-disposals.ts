// src/features/assets/queries/list-transfers-disposals.ts
// Traspasos entre almacenes de activos y bajas, con lo que necesita su pantalla (AGENTS.md §2.12).
// REGLA: pasan por scopeAssetTransferQuery y scopeAssetDisposalQuery (regla 7).
import { canDecideAssetDisposal } from "@/server/authz/asset-permissions";
import type { SessionUser } from "@/server/authz/roles";
import {
  scopeAssetDisposalQuery,
  scopeAssetTransferQuery,
} from "@/server/authz/scope-asset-query";
import { prisma } from "@/server/db";
import type { DisposalRow, TransferRow } from "../types";

const LIMIT = 100;

export async function listAssetTransfers(
  user: SessionUser,
): Promise<TransferRow[]> {
  const rows = await prisma.assetTransfer.findMany({
    where: scopeAssetTransferQuery(user),
    orderBy: { number: "desc" },
    take: LIMIT,
    include: {
      origin: { select: { name: true } },
      destination: { select: { name: true } },
      sentBy: { select: { user: { select: { name: true } } } },
      lines: {
        select: {
          asset: { select: { tag: true } },
          component: {
            select: {
              capacityGb: true,
              model: true,
              componentType: { select: { name: true } },
            },
          },
        },
      },
    },
  });
  return rows.map((t) => ({
    id: t.id,
    number: t.number,
    status: t.status,
    originName: t.origin.name,
    destinationName: t.destination.name,
    sentByName: t.sentBy.user.name,
    sentAt: t.sentAt.toISOString(),
    receivedAt: t.receivedAt?.toISOString() ?? null,
    items: t.lines.map((l) =>
      l.asset
        ? l.asset.tag
        : [
            l.component?.componentType.name,
            l.component?.capacityGb
              ? `${l.component.capacityGb} GB`
              : l.component?.model,
          ]
            .filter(Boolean)
            .join(" "),
    ),
  }));
}

export async function listAssetDisposals(
  user: SessionUser,
): Promise<DisposalRow[]> {
  const rows = await prisma.assetDisposal.findMany({
    where: scopeAssetDisposalQuery(user),
    orderBy: { number: "desc" },
    take: LIMIT,
    include: {
      asset: {
        select: {
          id: true,
          tag: true,
          brand: { select: { name: true } },
          model: true,
        },
      },
      requestedBy: { select: { user: { select: { name: true } } } },
      decidedBy: { select: { user: { select: { name: true } } } },
    },
  });
  return rows.map((d) => ({
    id: d.id,
    number: d.number,
    status: d.status,
    assetId: d.asset.id,
    assetLabel: [d.asset.tag, d.asset.brand?.name, d.asset.model]
      .filter(Boolean)
      .join(" "),
    reason: d.reason,
    requestedByName: d.requestedBy.user.name,
    requestedAt: d.requestedAt.toISOString(),
    decidedByName: d.decidedBy?.user.name ?? null,
    decisionComment: d.decisionComment,
    canDecide:
      d.status === "PENDIENTE" &&
      canDecideAssetDisposal(user, { requestedById: d.requestedById }),
  }));
}
