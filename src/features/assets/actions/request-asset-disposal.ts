// src/features/assets/actions/request-asset-disposal.ts
// TI pide la baja de un equipo en almacén, con motivo (AGENTS.md §2.12).
"use server";

import { revalidatePath } from "next/cache";
import { type ActionResult, actionError, actionOk } from "@/lib/action-result";
import { toActionError } from "@/server/action-errors";
import { requestAssetDisposal as requestDisposal } from "@/server/assets/disposals/asset-disposals";
import { canOperateAssets } from "@/server/authz/asset-permissions";
import { runInTransaction } from "@/server/db";
import { getSessionUser } from "@/server/session";
import {
  type RequestAssetDisposalInput,
  requestAssetDisposalSchema,
} from "../schemas/transfer-disposal-schemas";

export async function requestAssetDisposal(
  input: RequestAssetDisposalInput,
): Promise<ActionResult<{ id: string; number: number }>> {
  const user = await getSessionUser();
  if (!user)
    return actionError(
      "UNAUTHENTICATED",
      "Tu sesión expiró. Vuelve a iniciar sesión.",
    );
  if (!canOperateAssets(user))
    return actionError("FORBIDDEN", "Solo TI registra traspasos y bajas.");
  const parsed = requestAssetDisposalSchema.safeParse(input);
  if (!parsed.success)
    return actionError("VALIDATION", parsed.error.issues[0].message);
  try {
    const result = await runInTransaction((tx) =>
      requestDisposal(tx, user.id, parsed.data),
    );
    revalidatePath("/activos", "layout");
    return actionOk(result);
  } catch (error) {
    return toActionError(error, "requestAssetDisposal");
  }
}
