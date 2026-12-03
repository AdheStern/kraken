// src/features/assets/actions/update-asset-purchase.ts
// Guarda fecha y costo de compra y garantía de un equipo (AGENTS.md §2.12). Solo Administración y el GG.
"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { type ActionResult, actionError, actionOk } from "@/lib/action-result";
import { toActionError } from "@/server/action-errors";
import { updateAssetPurchase as updatePurchase } from "@/server/assets/update-asset-purchase";
import { canEditAssetCosts } from "@/server/authz/asset-permissions";
import { runInTransaction } from "@/server/db";
import { getSessionUser } from "@/server/session";

const date = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Usa una fecha válida.")
  .nullable();

const schema = z.object({
  assetId: z.uuid(),
  purchasedOn: date,
  warrantyUntil: date,
  purchaseCostUsd: z
    .string()
    .trim()
    .regex(
      /^\d{1,16}(\.\d{1,2})?$/,
      "El costo va en USD con hasta 2 decimales.",
    )
    .nullable(),
});

export async function updateAssetPurchase(
  input: z.input<typeof schema>,
): Promise<ActionResult<null>> {
  const user = await getSessionUser();
  if (!user)
    return actionError(
      "UNAUTHENTICATED",
      "Tu sesión expiró. Vuelve a iniciar sesión.",
    );
  if (!canEditAssetCosts(user))
    return actionError(
      "FORBIDDEN",
      "Los datos de compra los registran Administración y el gerente general.",
    );
  const parsed = schema.safeParse(input);
  if (!parsed.success)
    return actionError("VALIDATION", parsed.error.issues[0].message);
  try {
    await runInTransaction((tx) => updatePurchase(tx, user.id, parsed.data));
    revalidatePath(`/activos/${parsed.data.assetId}`);
    return actionOk(null);
  } catch (error) {
    return toActionError(error, "updateAssetPurchase");
  }
}
