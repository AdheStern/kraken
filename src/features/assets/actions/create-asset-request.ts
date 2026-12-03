// src/features/assets/actions/create-asset-request.ts
// Pide un equipo nuevo, un reemplazo o una devolución, para uno mismo o (el gerente) para alguien de su área (AGENTS.md §2.12).
"use server";

import { revalidatePath } from "next/cache";
import { type ActionResult, actionError, actionOk } from "@/lib/action-result";
import { toActionError } from "@/server/action-errors";
import { createAssetRequest as createRequest } from "@/server/assets/requests/create-asset-request";
import { canRequestAssets } from "@/server/authz/asset-permissions";
import { runInTransaction } from "@/server/db";
import { getSessionUser } from "@/server/session";
import {
  type CreateAssetRequestInput,
  createAssetRequestSchema,
} from "../schemas/asset-request-schemas";

export async function createAssetRequest(
  input: CreateAssetRequestInput,
): Promise<ActionResult<{ id: string; number: number }>> {
  const user = await getSessionUser();
  if (!user)
    return actionError(
      "UNAUTHENTICATED",
      "Tu sesión expiró. Vuelve a iniciar sesión.",
    );
  if (!canRequestAssets(user))
    return actionError("FORBIDDEN", "Tu cuenta no pide activos.");
  const parsed = createAssetRequestSchema.safeParse(input);
  if (!parsed.success)
    return actionError("VALIDATION", parsed.error.issues[0].message);
  try {
    const result = await runInTransaction((tx) =>
      createRequest(tx, user, parsed.data),
    );
    revalidatePath("/activos/solicitudes");
    return actionOk(result);
  } catch (error) {
    return toActionError(error, "createAssetRequest");
  }
}
