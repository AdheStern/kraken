// src/server/assets/requests/create-asset-request.ts
// Registra una solicitud de equipo nuevo, reemplazo o devolución y avisa a quienes la deciden (AGENTS.md §2.12).
// Se pide para uno mismo o, el gerente, para alguien de su área; reemplazo y devolución nombran un equipo suyo.

import { recordAudit } from "@/server/audit/record-audit";
import {
  areaIdsWithRole,
  hasRole,
  type SessionUser,
} from "@/server/authz/roles";
import type { Tx } from "@/server/db";
import { notify } from "@/server/notifications/notify";
import { AssetRuleError } from "../asset-errors";
import { beneficiaryAreaIds, requestDeciderIds } from "./request-people";

export type NewAssetRequest = {
  kind: "NUEVO" | "REEMPLAZO" | "DEVOLUCION";
  beneficiaryId: string;
  categoryId: string | null;
  assetId: string | null;
  reason: string;
};

const KIND_TEXT = {
  NUEVO: "un equipo nuevo",
  REEMPLAZO: "un reemplazo",
  DEVOLUCION: "una devolución",
};

export async function createAssetRequest(
  tx: Tx,
  user: SessionUser,
  data: NewAssetRequest,
): Promise<{ id: string; number: number }> {
  const areas = await beneficiaryAreaIds(tx, data.beneficiaryId);
  await checkBeneficiary(user, data.beneficiaryId, areas);
  await checkSubject(tx, data);
  const request = await tx.assetRequest.create({
    data: {
      kind: data.kind,
      requesterId: user.id,
      beneficiaryId: data.beneficiaryId,
      categoryId: data.kind === "NUEVO" ? data.categoryId : null,
      assetId: data.kind === "NUEVO" ? null : data.assetId,
      reason: data.reason,
    },
  });
  await recordAudit(tx, {
    actorId: user.id,
    entity: "activos.solicitud",
    entityId: request.id,
    action: "CREAR",
    after: data,
  });
  await notify(tx, {
    event: "ACTIVO_SOLICITUD",
    userIds: (await requestDeciderIds(tx, areas)).filter(
      (id) => id !== data.beneficiaryId,
    ),
    title: `Solicitud de activo N.º ${request.number}`,
    body: `${user.name} pide ${KIND_TEXT[data.kind]}: «${data.reason}». Apruébala o recházala.`,
    link: "/activos/solicitudes",
  });
  return { id: request.id, number: request.number };
}

// REGLA: para otra persona solo pide su gerente de área o el GG (§2.12).
async function checkBeneficiary(
  user: SessionUser,
  beneficiaryId: string,
  areas: string[],
) {
  if (beneficiaryId === user.id || hasRole(user, "GERENTE_GENERAL")) return;
  const managed = areaIdsWithRole(user, "GERENTE_AREA");
  if (!areas.some((area) => managed.includes(area)))
    throw new AssetRuleError(
      "VALIDATION",
      "Solo puedes pedir para ti o para alguien de tu área.",
    );
}

async function checkSubject(tx: Tx, data: NewAssetRequest) {
  if (data.kind === "NUEVO") {
    const category = data.categoryId
      ? await tx.assetCategory.findUnique({ where: { id: data.categoryId } })
      : null;
    if (!category?.isActive)
      throw new AssetRuleError(
        "VALIDATION",
        "Elige qué tipo de equipo necesitas.",
      );
    return;
  }
  const asset = data.assetId
    ? await tx.asset.findUnique({
        where: { id: data.assetId },
        select: { custodianId: true },
      })
    : null;
  if (!asset || asset.custodianId !== data.beneficiaryId)
    throw new AssetRuleError(
      "VALIDATION",
      "Elige un equipo que la persona tenga a su nombre.",
    );
}
