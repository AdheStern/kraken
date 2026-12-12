// src/features/sla/actions/set-sla-breach-cause.ts
// Indica, cambia o quita por qué se incumplió el SLA de un ticket (AGENTS.md §2.7, decisión 2026-12-12).
"use server";

import { type ActionResult, actionError } from "@/lib/action-result";
import { systemClock } from "@/server/clock";
import { runUserAction } from "@/server/run-user-action";
import { setSlaBreachCause as saveCause } from "@/server/sla/set-sla-breach-cause";
import {
  type SlaBreachCauseInput,
  slaBreachCauseSchema,
} from "../schemas/sla-breach-cause-schema";

export async function setSlaBreachCause(
  input: SlaBreachCauseInput,
): Promise<ActionResult<null>> {
  const parsed = slaBreachCauseSchema.safeParse(input);
  if (!parsed.success)
    return actionError("VALIDATION", parsed.error.issues[0].message);
  return runUserAction("setSlaBreachCause", (tx, user) =>
    saveCause(tx, user, parsed.data, systemClock.now()),
  );
}
