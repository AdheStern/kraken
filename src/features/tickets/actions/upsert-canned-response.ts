// src/features/tickets/actions/upsert-canned-response.ts
// Crea o edita una respuesta predefinida desde Administración (AGENTS.md §2.6, §7; decisión 2026-12-10).
"use server";

import { type ActionResult, actionError } from "@/lib/action-result";
import { runUserAction } from "@/server/run-user-action";
import { saveCannedResponse } from "@/server/tickets/save-canned-response";
import {
  type CannedResponseInput,
  cannedResponseSchema,
} from "../schemas/canned-response-schemas";

export async function upsertCannedResponse(
  input: CannedResponseInput,
): Promise<ActionResult<{ id: string }>> {
  const parsed = cannedResponseSchema.safeParse(input);
  if (!parsed.success)
    return actionError("VALIDATION", parsed.error.issues[0].message);
  return runUserAction("upsertCannedResponse", (tx, user) =>
    saveCannedResponse(tx, user, parsed.data),
  );
}
