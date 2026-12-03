// src/features/assets/actions/return-asset.ts
// Registra la devolución de un equipo a un almacén general (AGENTS.md §2.12). Solo TI.
"use server";

import { revalidatePath } from "next/cache";
import { type ActionResult, actionError, actionOk } from "@/lib/action-result";
import { toActionError } from "@/server/action-errors";
import { returnAsset as returnAssetRecord } from "@/server/assets/return-asset";
import { canOperateAssets } from "@/server/authz/asset-permissions";
import { runInTransaction } from "@/server/db";
import { getSessionUser } from "@/server/session";
import {
  type ReturnAssetInput,
  returnAssetSchema,
} from "../schemas/assignment-schemas";

export async function returnAsset(
  input: ReturnAssetInput,
): Promise<ActionResult<{ operationId: string }>> {
  const user = await getSessionUser();
  if (!user)
    return actionError(
      "UNAUTHENTICATED",
      "Tu sesión expiró. Vuelve a iniciar sesión.",
    );
  if (!canOperateAssets(user))
    return actionError("FORBIDDEN", "Solo TI registra devoluciones.");
  const parsed = returnAssetSchema.safeParse(input);
  if (!parsed.success)
    return actionError("VALIDATION", parsed.error.issues[0].message);
  try {
    const result = await runInTransaction((tx) =>
      returnAssetRecord(tx, user.id, parsed.data),
    );
    revalidatePath(`/activos/${parsed.data.assetId}`);
    return actionOk(result);
  } catch (error) {
    return toActionError(error, "returnAsset");
  }
}
