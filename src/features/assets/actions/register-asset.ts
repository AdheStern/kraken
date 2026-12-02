// src/features/assets/actions/register-asset.ts
// Da de alta un activo con etiqueta, su ficha de TI y sus piezas (AGENTS.md §2.12). Solo TI.
"use server";

import { revalidatePath } from "next/cache";
import { type ActionResult, actionError, actionOk } from "@/lib/action-result";
import { toActionError } from "@/server/action-errors";
import { registerAsset as registerAssetRecord } from "@/server/assets/register-asset";
import { canOperateAssets } from "@/server/authz/asset-permissions";
import { runInTransaction } from "@/server/db";
import { getSessionUser } from "@/server/session";
import {
  type RegisterAssetInput,
  registerAssetSchema,
} from "../schemas/register-asset-schema";

export async function registerAsset(
  input: RegisterAssetInput,
): Promise<ActionResult<{ id: string; tag: string }>> {
  const user = await getSessionUser();
  if (!user)
    return actionError(
      "UNAUTHENTICATED",
      "Tu sesión expiró. Vuelve a iniciar sesión.",
    );
  if (!canOperateAssets(user))
    return actionError("FORBIDDEN", "Solo TI da de alta activos.");
  const parsed = registerAssetSchema.safeParse(input);
  if (!parsed.success)
    return actionError("VALIDATION", parsed.error.issues[0].message);
  try {
    const created = await runInTransaction((tx) =>
      registerAssetRecord(tx, user.id, parsed.data),
    );
    revalidatePath("/activos");
    return actionOk(created);
  } catch (error) {
    return toActionError(error, "registerAsset");
  }
}
