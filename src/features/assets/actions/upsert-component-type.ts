// src/features/assets/actions/upsert-component-type.ts
// Crea o edita un tipo de pieza (procesador, RAM, disco…) (AGENTS.md §2.12).
"use server";

import { revalidatePath } from "next/cache";
import { type ActionResult, actionError, actionOk } from "@/lib/action-result";
import { toActionError } from "@/server/action-errors";
import { upsertComponentType as upsertType } from "@/server/assets/catalog/asset-categories";
import { canOperateAssets } from "@/server/authz/asset-permissions";
import { runInTransaction } from "@/server/db";
import { getSessionUser } from "@/server/session";
import {
  type ComponentTypeInput,
  componentTypeSchema,
} from "../schemas/catalog-schemas";

export async function upsertComponentType(
  input: ComponentTypeInput,
): Promise<ActionResult<{ id: string }>> {
  const user = await getSessionUser();
  if (!user)
    return actionError(
      "UNAUTHENTICATED",
      "Tu sesión expiró. Vuelve a iniciar sesión.",
    );
  if (!canOperateAssets(user))
    return actionError(
      "FORBIDDEN",
      "Solo TI edita los tipos de equipo y de pieza.",
    );
  const parsed = componentTypeSchema.safeParse(input);
  if (!parsed.success)
    return actionError("VALIDATION", parsed.error.issues[0].message);
  try {
    const result = await runInTransaction((tx) =>
      upsertType(tx, user.id, parsed.data),
    );
    revalidatePath("/activos", "layout");
    revalidatePath("/admin/almacenes-activos");
    return actionOk(result);
  } catch (error) {
    if (isUniqueViolation(error))
      return actionError("CONFLICT", "upsert-component-type0");
    return toActionError(error, "upsertComponentType");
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
