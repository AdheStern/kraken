// src/features/assets/actions/withdraw-asset-request.ts
// Quien pidió una solicitud la retira mientras está pendiente (AGENTS.md §2.12).
"use server";

import { revalidatePath } from "next/cache";
import { type ActionResult, actionError, actionOk } from "@/lib/action-result";
import { toActionError } from "@/server/action-errors";
import { withdrawAssetRequest as withdrawRequest } from "@/server/assets/requests/fulfill-asset-request";
import { runInTransaction } from "@/server/db";
import { getSessionUser } from "@/server/session";
import { withdrawAssetRequestSchema } from "../schemas/asset-request-schemas";

export async function withdrawAssetRequest(input: {
  requestId: string;
}): Promise<ActionResult<null>> {
  const user = await getSessionUser();
  if (!user)
    return actionError(
      "UNAUTHENTICATED",
      "Tu sesión expiró. Vuelve a iniciar sesión.",
    );

  const parsed = withdrawAssetRequestSchema.safeParse(input);
  if (!parsed.success)
    return actionError("VALIDATION", parsed.error.issues[0].message);
  try {
    const result = await runInTransaction((tx) =>
      withdrawRequest(tx, user.id, parsed.data.requestId).then(() => null),
    );
    revalidatePath("/activos/solicitudes");
    return actionOk(result);
  } catch (error) {
    return toActionError(error, "withdrawAssetRequest");
  }
}
