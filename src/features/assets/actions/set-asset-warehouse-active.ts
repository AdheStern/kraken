// src/features/assets/actions/set-asset-warehouse-active.ts
// Da de baja o reactiva un almacén de activos (AGENTS.md §2.12).
"use server";

import { revalidatePath } from "next/cache";
import { type ActionResult, actionError, actionOk } from "@/lib/action-result";
import { toActionError } from "@/server/action-errors";
import { setAssetWarehouseActive as setActive } from "@/server/assets/catalog/asset-warehouses";
import { canManageSystem } from "@/server/authz/admin-permissions";
import { runInTransaction } from "@/server/db";
import { getSessionUser } from "@/server/session";
import { assetWarehouseActiveSchema } from "../schemas/catalog-schemas";

export async function setAssetWarehouseActive(input: {
  id: string;
  isActive: boolean;
}): Promise<ActionResult<null>> {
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
  const parsed = assetWarehouseActiveSchema.safeParse(input);
  if (!parsed.success)
    return actionError("VALIDATION", parsed.error.issues[0].message);
  try {
    const result = await runInTransaction((tx) =>
      setActive(tx, user.id, parsed.data.id, parsed.data.isActive).then(
        () => null,
      ),
    );
    revalidatePath("/activos", "layout");
    revalidatePath("/admin/almacenes-activos");
    return actionOk(result);
  } catch (error) {
    if (isUniqueViolation(error))
      return actionError("CONFLICT", "set-asset-warehouse-active0");
    return toActionError(error, "setAssetWarehouseActive");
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
