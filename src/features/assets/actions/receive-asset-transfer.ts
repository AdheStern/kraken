// src/features/assets/actions/receive-asset-transfer.ts
// Recibe en el almacén de destino un traspaso de activos en tránsito (AGENTS.md §2.12). Solo TI.
"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { type ActionResult, actionError, actionOk } from "@/lib/action-result";
import { toActionError } from "@/server/action-errors";
import { receiveAssetTransfer as receiveTransfer } from "@/server/assets/transfers/receive-asset-transfer";
import { canOperateAssets } from "@/server/authz/asset-permissions";
import { runInTransaction } from "@/server/db";
import { getSessionUser } from "@/server/session";

const schema = z.object({ transferId: z.uuid() });

export async function receiveAssetTransfer(input: {
  transferId: string;
}): Promise<ActionResult<null>> {
  const user = await getSessionUser();
  if (!user)
    return actionError(
      "UNAUTHENTICATED",
      "Tu sesión expiró. Vuelve a iniciar sesión.",
    );
  if (!canOperateAssets(user))
    return actionError("FORBIDDEN", "Solo TI recibe traspasos.");
  const parsed = schema.safeParse(input);
  if (!parsed.success)
    return actionError("VALIDATION", parsed.error.issues[0].message);
  try {
    await runInTransaction((tx) =>
      receiveTransfer(tx, user.id, parsed.data.transferId, new Date()),
    );
    revalidatePath("/activos", "layout");
    return actionOk(null);
  } catch (error) {
    return toActionError(error, "receiveAssetTransfer");
  }
}
