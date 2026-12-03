// src/features/assets/queries/list-asset-requests.ts
// Solicitudes de activos visibles para el usuario, con lo que cada uno puede hacer en cada una (AGENTS.md §2.12).
// REGLA: pasa por scopeAssetRequestQuery (regla 7); los permisos por fila salen de las mismas funciones de authz
// que revalida el servidor.
import {
  canDecideAssetRequest,
  canOperateAssets,
} from "@/server/authz/asset-permissions";
import type { SessionUser } from "@/server/authz/roles";
import { scopeAssetRequestQuery } from "@/server/authz/scope-asset-query";
import { prisma } from "@/server/db";
import type { AssetRequestRow } from "../types";

const LIMIT = 200;

export async function listAssetRequests(
  user: SessionUser,
): Promise<AssetRequestRow[]> {
  const rows = await prisma.assetRequest.findMany({
    where: scopeAssetRequestQuery(user),
    orderBy: { number: "desc" },
    take: LIMIT,
    include: {
      requester: { select: { user: { select: { name: true } } } },
      beneficiary: {
        select: {
          user: { select: { name: true } },
          roles: { select: { areaId: true } },
        },
      },
      category: { select: { id: true, name: true } },
      asset: { select: { tag: true } },
    },
  });
  const isTi = canOperateAssets(user);
  return rows.map((r) => {
    const areas = r.beneficiary.roles.flatMap((role) =>
      role.areaId ? [role.areaId] : [],
    );
    return {
      id: r.id,
      number: r.number,
      kind: r.kind,
      status: r.status,
      requesterName: r.requester.user.name,
      beneficiaryName: r.beneficiary.user.name,
      categoryId: r.category?.id ?? null,
      what: r.asset?.tag ?? r.category?.name ?? "—",
      reason: r.reason,
      decisionComment: r.decisionComment,
      createdAt: r.createdAt.toISOString(),
      canDecide:
        r.status === "PENDIENTE" &&
        canDecideAssetRequest(user, {
          beneficiaryId: r.beneficiaryId,
          beneficiaryAreaIds: areas,
        }),
      canWithdraw: r.status === "PENDIENTE" && r.requesterId === user.id,
      canFulfill: r.status === "APROBADA" && isTi,
    };
  });
}
