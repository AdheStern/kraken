// src/features/assets/actions/assign-asset.ts
// Entrega un equipo del almacén general a una persona (AGENTS.md §2.12). Solo TI.
"use server";

import { revalidatePath } from "next/cache";
import { type ActionResult, actionError, actionOk } from "@/lib/action-result";
import { toActionError } from "@/server/action-errors";
import { assignAsset as assignAssetRecord } from "@/server/assets/assign-asset";
import { canOperateAssets } from "@/server/authz/asset-permissions";
import { runInTransaction } from "@/server/db";
import { getSessionUser } from "@/server/session";
import {
  type AssignAssetInput,
  assignAssetSchema,
} from "../schemas/assignment-schemas";

export async function assignAsset(
  input: AssignAssetInput,
): Promise<ActionResult<{ operationId: string }>> {
  const user = await getSessionUser();
  if (!user)
    return actionError(
      "UNAUTHENTICATED",
      "Tu sesión expiró. Vuelve a iniciar sesión.",
    );
  if (!canOperateAssets(user))
    return actionError("FORBIDDEN", "Solo TI entrega equipos.");
  const parsed = assignAssetSchema.safeParse(input);
  if (!parsed.success)
    return actionError("VALIDATION", parsed.error.issues[0].message);
  try {
    const result = await runInTransaction((tx) =>
      assignAssetRecord(tx, user.id, parsed.data),
    );
    revalidatePath(`/activos/${parsed.data.assetId}`);
    return actionOk(result);
  } catch (error) {
    return toActionError(error, "assignAsset");
  }
}
