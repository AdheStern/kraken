// src/features/assets/actions/send-asset-transfer.ts
// Envía equipos y piezas sueltas de un almacén de activos a otro (AGENTS.md §2.12).
"use server";

import { revalidatePath } from "next/cache";
import { type ActionResult, actionError, actionOk } from "@/lib/action-result";
import { toActionError } from "@/server/action-errors";
import { sendAssetTransfer as sendTransfer } from "@/server/assets/transfers/send-asset-transfer";
import { canOperateAssets } from "@/server/authz/asset-permissions";
import { runInTransaction } from "@/server/db";
import { getSessionUser } from "@/server/session";
import {
  type SendAssetTransferInput,
  sendAssetTransferSchema,
} from "../schemas/transfer-disposal-schemas";

export async function sendAssetTransfer(
  input: SendAssetTransferInput,
): Promise<ActionResult<{ id: string; number: number }>> {
  const user = await getSessionUser();
  if (!user)
    return actionError(
      "UNAUTHENTICATED",
      "Tu sesión expiró. Vuelve a iniciar sesión.",
    );
  if (!canOperateAssets(user))
    return actionError("FORBIDDEN", "Solo TI registra traspasos y bajas.");
  const parsed = sendAssetTransferSchema.safeParse(input);
  if (!parsed.success)
    return actionError("VALIDATION", parsed.error.issues[0].message);
  try {
    const result = await runInTransaction((tx) =>
      sendTransfer(tx, user.id, parsed.data),
    );
    revalidatePath("/activos", "layout");
    return actionOk(result);
  } catch (error) {
    return toActionError(error, "sendAssetTransfer");
  }
}
