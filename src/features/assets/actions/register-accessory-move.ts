// src/features/assets/actions/register-accessory-move.ts
// Ingreso, entrega o devolución de un accesorio por cantidad (AGENTS.md §2.12). Solo TI.
"use server";

import { revalidatePath } from "next/cache";
import { type ActionResult, actionError, actionOk } from "@/lib/action-result";
import { toActionError } from "@/server/action-errors";
import { registerAccessoryMove as registerMove } from "@/server/assets/register-accessory-move";
import { canOperateAssets } from "@/server/authz/asset-permissions";
import { runInTransaction } from "@/server/db";
import { getSessionUser } from "@/server/session";
import {
  type AccessoryMoveInput,
  accessoryMoveSchema,
} from "../schemas/accessory-move-schema";

export async function registerAccessoryMove(
  input: AccessoryMoveInput,
): Promise<ActionResult<{ operationId: string }>> {
  const user = await getSessionUser();
  if (!user)
    return actionError(
      "UNAUTHENTICATED",
      "Tu sesión expiró. Vuelve a iniciar sesión.",
    );
  if (!canOperateAssets(user))
    return actionError("FORBIDDEN", "Solo TI registra accesorios.");
  const parsed = accessoryMoveSchema.safeParse(input);
  if (!parsed.success)
    return actionError("VALIDATION", parsed.error.issues[0].message);
  try {
    const result = await runInTransaction((tx) =>
      registerMove(tx, user.id, parsed.data),
    );
    revalidatePath("/activos/accesorios");
    return actionOk(result);
  } catch (error) {
    return toActionError(error, "registerAccessoryMove");
  }
}
