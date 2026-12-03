// src/features/assets/actions/import-assets.ts
// Carga inicial de equipos pegada desde Excel (AGENTS.md §2.12). Solo TI. El servidor vuelve a validar el texto con
// el mismo parser que la vista previa y devuelve el resultado de cada fila.
"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { parseAssetImportRows } from "@/domain/assets/parse-asset-import-rows";
import { type ActionResult, actionError, actionOk } from "@/lib/action-result";
import { toActionError } from "@/server/action-errors";
import {
  type AssetImportResult,
  importAssetRows,
} from "@/server/assets/import-asset-rows";
import { canOperateAssets } from "@/server/authz/asset-permissions";
import { getSessionUser } from "@/server/session";

const MAX_ROWS = 500;

const schema = z.object({ text: z.string().max(500_000) });

export async function importAssets(input: {
  text: string;
}): Promise<ActionResult<AssetImportResult[]>> {
  const user = await getSessionUser();
  if (!user)
    return actionError(
      "UNAUTHENTICATED",
      "Tu sesión expiró. Vuelve a iniciar sesión.",
    );
  if (!canOperateAssets(user))
    return actionError("FORBIDDEN", "Solo TI carga equipos.");
  const parsed = schema.safeParse(input);
  if (!parsed.success)
    return actionError("VALIDATION", "El texto pegado es demasiado grande.");
  const { rows, issues } = parseAssetImportRows(parsed.data.text);
  if (issues.length > 0)
    return actionError(
      "VALIDATION",
      `Corrige la fila ${issues[0].row}: ${issues[0].message}`,
    );
  if (rows.length === 0 || rows.length > MAX_ROWS)
    return actionError(
      "VALIDATION",
      `Pega entre 1 y ${MAX_ROWS} equipos por carga.`,
    );
  try {
    const results = await importAssetRows(user.id, rows);
    revalidatePath("/activos");
    return actionOk(results);
  } catch (error) {
    return toActionError(error, "importAssets");
  }
}
