// src/features/tickets/actions/unlink-project-doc-project.ts
// Quita el enlace de un proyecto de tickets con un proyecto de documentación; las lecciones escritas quedan (AGENTS.md §2.10; decisión 2026-12-10).
"use server";

import { type ActionResult, actionError } from "@/lib/action-result";
import { runUserAction } from "@/server/run-user-action";
import { unlinkProjectDocProject as run } from "@/server/tickets/project-doc-links";
import {
  type ProjectDocLinkInput,
  projectDocLinkSchema,
} from "../schemas/ticket-doc-schemas";

export async function unlinkProjectDocProject(
  input: ProjectDocLinkInput,
): Promise<ActionResult<null>> {
  const parsed = projectDocLinkSchema.safeParse(input);
  if (!parsed.success)
    return actionError("VALIDATION", "Elige los dos proyectos.");
  return runUserAction("unlinkProjectDocProject", (tx, user) =>
    run(tx, user, parsed.data),
  );
}
