// src/features/assets/actions/confirm-asset-receipt.ts
// La persona que tiene un equipo confirma que lo recibió (AGENTS.md §2.12). Solo su custodio.
"use server";

import { revalidatePath } from "next/cache";
import { type ActionResult, actionError, actionOk } from "@/lib/action-result";
import { toActionError } from "@/server/action-errors";
import { confirmAssetReceipt as confirmReceipt } from "@/server/assets/confirm-asset-receipt";
import { canRequestAssets } from "@/server/authz/asset-permissions";
import { runInTransaction } from "@/server/db";
import { getSessionUser } from "@/server/session";
import {
  type ConfirmAssetReceiptInput,
  confirmAssetReceiptSchema,
} from "../schemas/assignment-schemas";

export async function confirmAssetReceipt(
  input: ConfirmAssetReceiptInput,
): Promise<ActionResult<null>> {
  const user = await getSessionUser();
  if (!user)
    return actionError(
      "UNAUTHENTICATED",
      "Tu sesión expiró. Vuelve a iniciar sesión.",
    );
  if (!canRequestAssets(user))
    return actionError("FORBIDDEN", "Tu cuenta no tiene activos.");
  const parsed = confirmAssetReceiptSchema.safeParse(input);
  if (!parsed.success)
    return actionError("VALIDATION", parsed.error.issues[0].message);
  try {
    await runInTransaction((tx) =>
      confirmReceipt(tx, user.id, parsed.data.assetId, new Date()),
    );
    revalidatePath(`/activos/${parsed.data.assetId}`);
    return actionOk(null);
  } catch (error) {
    return toActionError(error, "confirmAssetReceipt");
  }
}
