// src/features/assets/actions/decide-asset-request.ts
// Aprueba o rechaza una solicitud de activo; quién puede, lo revalida el servidor con la solicitud bloqueada (AGENTS.md §2.12).
"use server";

import { revalidatePath } from "next/cache";
import { type ActionResult, actionError, actionOk } from "@/lib/action-result";
import { toActionError } from "@/server/action-errors";
import { decideAssetRequest as decideRequest } from "@/server/assets/requests/decide-asset-request";
import { runInTransaction } from "@/server/db";
import { getSessionUser } from "@/server/session";
import {
  type DecideAssetRequestInput,
  decideAssetRequestSchema,
} from "../schemas/asset-request-schemas";

export async function decideAssetRequest(
  input: DecideAssetRequestInput,
): Promise<ActionResult<null>> {
  const user = await getSessionUser();
  if (!user)
    return actionError(
      "UNAUTHENTICATED",
      "Tu sesión expiró. Vuelve a iniciar sesión.",
    );

  const parsed = decideAssetRequestSchema.safeParse(input);
  if (!parsed.success)
    return actionError("VALIDATION", parsed.error.issues[0].message);
  try {
    const result = await runInTransaction((tx) =>
      decideRequest(tx, user, parsed.data, new Date()).then(() => null),
    );
    revalidatePath("/activos/solicitudes");
    return actionOk(result);
  } catch (error) {
    return toActionError(error, "decideAssetRequest");
  }
}
