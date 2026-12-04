// src/features/assets/actions/change-asset-tag.ts
// TI corrige la etiqueta de un equipo con motivo (p. ej. para que coincida con la física); queda en su historial y
// la anterior no se reutiliza (AGENTS.md §2.12, decisión 2026-12-04).
"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { parseAssetTag } from "@/domain/assets/parse-asset-tag";
import { type ActionResult, actionError, actionOk } from "@/lib/action-result";
import { toActionError } from "@/server/action-errors";
import { changeAssetTag as changeTag } from "@/server/assets/change-asset-tag";
import { canOperateAssets } from "@/server/authz/asset-permissions";
import { runInTransaction } from "@/server/db";
import { getSessionUser } from "@/server/session";

const schema = z.object({
  assetId: z.uuid(),
  tag: z.string().transform((value, ctx) => {
    const tag = parseAssetTag(value);
    if (!tag)
      ctx.addIssue({
        code: "custom",
        message: "Escribe la etiqueta como DIMA-00123 o solo el número.",
      });
    return tag ?? "";
  }),
  reason: z
    .string()
    .trim()
    .min(3, "Escribe el motivo del cambio.")
    .max(500, "El motivo admite hasta 500 caracteres."),
});

export async function changeAssetTag(
  input: z.input<typeof schema>,
): Promise<ActionResult<{ tag: string }>> {
  const user = await getSessionUser();
  if (!user)
    return actionError(
      "UNAUTHENTICATED",
      "Tu sesión expiró. Vuelve a iniciar sesión.",
    );
  if (!canOperateAssets(user))
    return actionError("FORBIDDEN", "Solo TI cambia la etiqueta de un equipo.");
  const parsed = schema.safeParse(input);
  if (!parsed.success)
    return actionError("VALIDATION", parsed.error.issues[0].message);
  try {
    await runInTransaction((tx) => changeTag(tx, user.id, parsed.data));
    revalidatePath(`/activos/${parsed.data.assetId}`);
    revalidatePath("/activos");
    return actionOk({ tag: parsed.data.tag });
  } catch (error) {
    return toActionError(error, "changeAssetTag");
  }
}
