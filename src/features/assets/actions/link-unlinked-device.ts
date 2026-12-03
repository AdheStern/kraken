// src/features/assets/actions/link-unlinked-device.ts
// TI enlaza a un activo un dispositivo de Intune o Entra que la sincronización no pudo enlazar (AGENTS.md §2.12).
"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { type ActionResult, actionError, actionOk } from "@/lib/action-result";
import { toActionError } from "@/server/action-errors";
import { linkUnlinkedDevice as linkDevice } from "@/server/assets/link-unlinked-device";
import { canOperateAssets } from "@/server/authz/asset-permissions";
import { runInTransaction } from "@/server/db";
import { getSessionUser } from "@/server/session";

const schema = z.object({
  unlinkedId: z.uuid(),
  assetId: z.uuid("Elige el equipo al que corresponde."),
});

export async function linkUnlinkedDevice(
  input: z.input<typeof schema>,
): Promise<ActionResult<{ tag: string }>> {
  const user = await getSessionUser();
  if (!user)
    return actionError(
      "UNAUTHENTICATED",
      "Tu sesión expiró. Vuelve a iniciar sesión.",
    );
  if (!canOperateAssets(user))
    return actionError("FORBIDDEN", "Solo TI enlaza dispositivos.");
  const parsed = schema.safeParse(input);
  if (!parsed.success)
    return actionError("VALIDATION", parsed.error.issues[0].message);
  try {
    const result = await runInTransaction((tx) =>
      linkDevice(tx, user.id, parsed.data),
    );
    revalidatePath("/activos/sin-enlazar");
    revalidatePath(`/activos/${parsed.data.assetId}`);
    return actionOk(result);
  } catch (error) {
    return toActionError(error, "linkUnlinkedDevice");
  }
}
