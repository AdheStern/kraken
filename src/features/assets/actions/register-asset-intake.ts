// src/features/assets/actions/register-asset-intake.ts
// Registra de una vez varios activos leídos con el escáner (AGENTS.md §2.12, decisión 2026-12-28). Solo TI.
"use server";

import { revalidatePath } from "next/cache";
import { type ActionResult, actionError, actionOk } from "@/lib/action-result";
import { registerAssetIntake as register } from "@/server/assets/register-asset-intake";
import { canOperateAssets } from "@/server/authz/asset-permissions";
import { runUserAction } from "@/server/run-user-action";
import {
  type AssetIntakeInput,
  assetIntakeSchema,
} from "../schemas/asset-intake-schema";

export async function registerAssetIntake(
  input: AssetIntakeInput,
): Promise<ActionResult<{ created: { tag: string; serial: string }[] }>> {
  const result = await runUserAction(
    "registerAssetIntake",
    async (tx, user) => {
      if (!canOperateAssets(user))
        return actionError("FORBIDDEN", "Solo TI da de alta activos.");
      const parsed = assetIntakeSchema.safeParse(input);
      if (!parsed.success)
        return actionError("VALIDATION", parsed.error.issues[0].message);
      return actionOk({ created: await register(tx, user.id, parsed.data) });
    },
  );
  if (result.ok) revalidatePath("/activos");
  return result;
}
