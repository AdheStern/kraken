// src/features/tickets/actions/link-project-doc-project.ts
// Enlaza un proyecto de tickets con un proyecto de documentación del mismo cliente; sus tickets lo heredan (AGENTS.md §2.10; decisión 2026-12-10).
"use server";

import { type ActionResult, actionError } from "@/lib/action-result";
import { runUserAction } from "@/server/run-user-action";
import { linkProjectDocProject as run } from "@/server/tickets/project-doc-links";
import {
  type ProjectDocLinkInput,
  projectDocLinkSchema,
} from "../schemas/ticket-doc-schemas";

export async function linkProjectDocProject(
  input: ProjectDocLinkInput,
): Promise<ActionResult<null>> {
  const parsed = projectDocLinkSchema.safeParse(input);
  if (!parsed.success)
    return actionError("VALIDATION", "Elige los dos proyectos.");
  return runUserAction("linkProjectDocProject", (tx, user) =>
    run(tx, user, parsed.data),
  );
}
