// src/features/assets/actions/submit-workshop-operation.ts
// Registra un intercambio de piezas entre equipos y almacenes en una sola operación (AGENTS.md §2.12). Solo TI.
"use server";

import { revalidatePath } from "next/cache";
import { type ActionResult, actionError, actionOk } from "@/lib/action-result";
import { toActionError } from "@/server/action-errors";
import { submitWorkshopOperation as submitOperation } from "@/server/assets/submit-workshop-operation";
import { canOperateAssets } from "@/server/authz/asset-permissions";
import { runInTransaction } from "@/server/db";
import { getSessionUser } from "@/server/session";
import {
  type WorkshopOperationInput,
  workshopOperationSchema,
} from "../schemas/workshop-schema";

export async function submitWorkshopOperation(
  input: WorkshopOperationInput,
): Promise<ActionResult<{ operationId: string }>> {
  const user = await getSessionUser();
  if (!user)
    return actionError(
      "UNAUTHENTICATED",
      "Tu sesión expiró. Vuelve a iniciar sesión.",
    );
  if (!canOperateAssets(user))
    return actionError("FORBIDDEN", "Solo TI registra cambios de piezas.");
  const parsed = workshopOperationSchema.safeParse(input);
  if (!parsed.success)
    return actionError("VALIDATION", parsed.error.issues[0].message);
  try {
    const result = await runInTransaction((tx) =>
      submitOperation(tx, user.id, parsed.data),
    );
    revalidatePath("/activos");
    return actionOk(result);
  } catch (error) {
    return toActionError(error, "submitWorkshopOperation");
  }
}
