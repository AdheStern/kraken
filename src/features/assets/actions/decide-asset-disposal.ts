// src/features/assets/actions/decide-asset-disposal.ts
// Administración aprueba o rechaza la baja de un equipo; el servidor revalida quién puede con la baja bloqueada (AGENTS.md §2.12).
"use server";

import { revalidatePath } from "next/cache";
import { type ActionResult, actionError, actionOk } from "@/lib/action-result";
import { toActionError } from "@/server/action-errors";
import { decideAssetDisposal as decideDisposal } from "@/server/assets/disposals/asset-disposals";
import { runInTransaction } from "@/server/db";
import { getSessionUser } from "@/server/session";
import {
  type DecideAssetDisposalInput,
  decideAssetDisposalSchema,
} from "../schemas/transfer-disposal-schemas";

export async function decideAssetDisposal(
  input: DecideAssetDisposalInput,
): Promise<ActionResult<null>> {
  const user = await getSessionUser();
  if (!user)
    return actionError(
      "UNAUTHENTICATED",
      "Tu sesión expiró. Vuelve a iniciar sesión.",
    );

  const parsed = decideAssetDisposalSchema.safeParse(input);
  if (!parsed.success)
    return actionError("VALIDATION", parsed.error.issues[0].message);
  try {
    const result = await runInTransaction((tx) =>
      decideDisposal(tx, user, parsed.data, new Date()).then(() => null),
    );
    revalidatePath("/activos", "layout");
    return actionOk(result);
  } catch (error) {
    return toActionError(error, "decideAssetDisposal");
  }
}
