// src/features/tickets/actions/set-ticket-schedule.ts
// Programa un ticket para una fecha y hora, la cambia o la quita (AGENTS.md §2.6, §7).
"use server";

import { type ActionResult, actionError, actionOk } from "@/lib/action-result";
import { recordAudit } from "@/server/audit/record-audit";
import { runUserAction } from "@/server/run-user-action";
import { setTicketScheduleRecord } from "@/server/tickets/set-ticket-schedule";
import {
  type SetTicketScheduleInput,
  setTicketScheduleSchema,
  toScheduledInstant,
} from "../schemas/scheduled-for-schema";

export async function setTicketSchedule(
  input: SetTicketScheduleInput,
): Promise<ActionResult<{ ticketId: string }>> {
  const parsed = setTicketScheduleSchema.safeParse(input);
  if (!parsed.success)
    return actionError("VALIDATION", parsed.error.issues[0].message);
  const { ticketId } = parsed.data;
  const scheduledFor = toScheduledInstant(parsed.data.scheduledFor);
  return runUserAction("setTicketSchedule", async (tx, user) => {
    const result = await setTicketScheduleRecord(
      tx,
      user,
      { ticketId, scheduledFor },
      new Date(),
    );
    if (!result.ok) return result;
    await recordAudit(tx, {
      actorId: user.id,
      entity: "tickets.ticket",
      entityId: ticketId,
      action: "PROGRAMAR",
      before: { scheduledFor: result.data.before?.toISOString() ?? null },
      after: { scheduledFor: result.data.after?.toISOString() ?? null },
    });
    return actionOk({ ticketId });
  });
}
