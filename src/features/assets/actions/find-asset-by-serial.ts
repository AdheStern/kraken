// src/features/assets/actions/find-asset-by-serial.ts
// Antes de llenar el alta con la lectura del script, busca si el serial del equipo ya tiene un activo vigente para
// abrir su ficha en vez de duplicarlo (AGENTS.md §2.12, decisión 2026-12-05). Solo TI.
"use server";

import { z } from "zod";
import { type ActionResult, actionError, actionOk } from "@/lib/action-result";
import { canOperateAssets } from "@/server/authz/asset-permissions";
import { scopeAssetQuery } from "@/server/authz/scope-asset-query";
import { runUserAction } from "@/server/run-user-action";

const serialSchema = z.string().trim().min(1).max(80);

export async function findAssetBySerial(
  input: string,
): Promise<ActionResult<{ id: string; tag: string } | null>> {
  return runUserAction("findAssetBySerial", async (tx, user) => {
    if (!canOperateAssets(user))
      return actionError("FORBIDDEN", "Solo TI da de alta activos.");
    const parsed = serialSchema.safeParse(input);
    if (!parsed.success)
      return actionError("VALIDATION", "El equipo no trae un serial válido.");
    const asset = await tx.asset.findFirst({
      where: {
        AND: [
          scopeAssetQuery(user),
          { serial: { equals: parsed.data, mode: "insensitive" } },
          { status: { not: "BAJA" } },
        ],
      },
      select: { id: true, tag: true },
    });
    return actionOk(asset);
  });
}
