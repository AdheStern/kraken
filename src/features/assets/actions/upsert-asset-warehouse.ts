// src/features/assets/actions/upsert-asset-warehouse.ts
// Crea o edita un almacén de activos (AGENTS.md §2.12).
"use server";

import { revalidatePath } from "next/cache";
import { type ActionResult, actionError, actionOk } from "@/lib/action-result";
import { toActionError } from "@/server/action-errors";
import { upsertAssetWarehouse as upsertWarehouse } from "@/server/assets/catalog/asset-warehouses";
import { canManageSystem } from "@/server/authz/admin-permissions";
import { runInTransaction } from "@/server/db";
import { getSessionUser } from "@/server/session";
import {
  type AssetWarehouseInput,
  assetWarehouseSchema,
} from "../schemas/catalog-schemas";

export async function upsertAssetWarehouse(
  input: AssetWarehouseInput,
): Promise<ActionResult<{ id: string }>> {
  const user = await getSessionUser();
  if (!user)
    return actionError(
      "UNAUTHENTICATED",
      "Tu sesión expiró. Vuelve a iniciar sesión.",
    );
  if (!canManageSystem(user))
    return actionError(
      "FORBIDDEN",
      "Solo el administrador del sistema gestiona los almacenes de activos.",
    );
  const parsed = assetWarehouseSchema.safeParse(input);
  if (!parsed.success)
    return actionError("VALIDATION", parsed.error.issues[0].message);
  try {
    const result = await runInTransaction((tx) =>
      upsertWarehouse(tx, user.id, parsed.data),
    );
    revalidatePath("/activos", "layout");
    revalidatePath("/admin/almacenes-activos");
    return actionOk(result);
  } catch (error) {
    if (isUniqueViolation(error))
      return actionError("CONFLICT", "upsert-asset-warehouse0");
    return toActionError(error, "upsertAssetWarehouse");
  }
}

function isUniqueViolation(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    error.code === "P2002"
  );
}
