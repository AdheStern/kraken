// src/server/assets/requests/lock-asset-request.ts
// Bloquea una solicitud de activo hasta el fin de la transacción: dos decisiones o atenciones a la vez no ganan
// ambas (AGENTS.md §2.12).
import type { Tx } from "@/server/db";
import { AssetRuleError } from "../asset-errors";

export async function lockAssetRequest(tx: Tx, id: string) {
  await tx.$queryRaw`SELECT id FROM activos.solicitud WHERE id = ${id}::uuid FOR UPDATE`;
  const request = await tx.assetRequest.findUnique({ where: { id } });
  if (!request)
    throw new AssetRuleError(
      "NOT_FOUND",
      "La solicitud ya no existe; vuelve a cargar la pantalla.",
    );
  return request;
}
