// src/features/assets/actions/update-asset-it-profile.ts
// Guarda la ficha de TI de un equipo; cada cambio queda en su historial con el antes y el después
// (AGENTS.md §2.12). Solo TI.
"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { type ActionResult, actionError, actionOk } from "@/lib/action-result";
import { toActionError } from "@/server/action-errors";
import { updateAssetItProfile as updateProfile } from "@/server/assets/update-asset-it-profile";
import { canOperateAssets } from "@/server/authz/asset-permissions";
import { runInTransaction } from "@/server/db";
import { getSessionUser } from "@/server/session";
import { itProfileSchema } from "../schemas/register-asset-schema";

const schema = z.object({ assetId: z.uuid(), profile: itProfileSchema });

export async function updateAssetItProfile(
  input: z.input<typeof schema>,
): Promise<ActionResult<{ changed: number }>> {
  const user = await getSessionUser();
  if (!user)
    return actionError(
      "UNAUTHENTICATED",
      "Tu sesión expiró. Vuelve a iniciar sesión.",
    );
  if (!canOperateAssets(user))
    return actionError("FORBIDDEN", "Solo TI cambia la ficha de un equipo.");
  const parsed = schema.safeParse(input);
  if (!parsed.success)
    return actionError("VALIDATION", parsed.error.issues[0].message);
  try {
    const result = await runInTransaction((tx) =>
      updateProfile(tx, user.id, parsed.data.assetId, parsed.data.profile),
    );
    revalidatePath(`/activos/${parsed.data.assetId}`);
    return actionOk(result);
  } catch (error) {
    return toActionError(error, "updateAssetItProfile");
  }
}
