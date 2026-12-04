// src/features/assets/actions/change-asset-condition.ts
// TI cambia la condición física de un equipo o una pieza con motivo; queda en su historial (AGENTS.md §2.12).
"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { ASSET_CONDITIONS } from "@/domain/assets/asset-condition";
import { type ActionResult, actionError, actionOk } from "@/lib/action-result";
import { toActionError } from "@/server/action-errors";
import { changeAssetCondition as changeCondition } from "@/server/assets/change-asset-condition";
import { canOperateAssets } from "@/server/authz/asset-permissions";
import { runInTransaction } from "@/server/db";
import { getSessionUser } from "@/server/session";

const schema = z.object({
  target: z.union([
    z.object({ assetId: z.uuid() }),
    z.object({ componentId: z.uuid() }),
  ]),
  condition: z.enum(ASSET_CONDITIONS, "Elige la condición."),
  reason: z
    .string()
    .trim()
    .min(3, "Escribe el motivo del cambio.")
    .max(500, "El motivo admite hasta 500 caracteres."),
});

export async function changeAssetCondition(
  input: z.input<typeof schema>,
): Promise<ActionResult<null>> {
  const user = await getSessionUser();
  if (!user)
    return actionError(
      "UNAUTHENTICATED",
      "Tu sesión expiró. Vuelve a iniciar sesión.",
    );
  if (!canOperateAssets(user))
    return actionError(
      "FORBIDDEN",
      "Solo TI cambia la condición de un equipo.",
    );
  const parsed = schema.safeParse(input);
  if (!parsed.success)
    return actionError("VALIDATION", parsed.error.issues[0].message);
  try {
    const ids = await runInTransaction((tx) =>
      changeCondition(tx, user.id, parsed.data),
    );
    if (ids.assetId) revalidatePath(`/activos/${ids.assetId}`);
    if (ids.componentId) revalidatePath(`/activos/piezas/${ids.componentId}`);
    revalidatePath("/activos");
    return actionOk(null);
  } catch (error) {
    return toActionError(error, "changeAssetCondition");
  }
}
