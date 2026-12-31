// src/features/tickets/schemas/scheduled-for-schema.ts
// Fecha y hora de La Paz para la que se programa un ticket, "yyyy-MM-ddTHH:mm" (AGENTS.md §2.6, regla 5). El mismo zod
// valida el alta y el cambio; que sea futura lo valida el servidor con su hora.
import { fromZonedTime } from "date-fns-tz";
import { z } from "zod";
import { BUSINESS_TIME_ZONE } from "@/domain/calendar/business-date";

const INCOMPLETE = "Completa la fecha y la hora, o deja ambas vacías.";

export const scheduledForSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/, INCOMPLETE)
  .refine((v) => !Number.isNaN(toScheduledInstant(v)?.getTime()), INCOMPLETE)
  .nullish();

export const setTicketScheduleSchema = z.object({
  ticketId: z.uuid(),
  scheduledFor: scheduledForSchema,
});

export type SetTicketScheduleInput = z.infer<typeof setTicketScheduleSchema>;

export function toScheduledInstant(
  local: string | null | undefined,
): Date | null {
  return local ? fromZonedTime(local, BUSINESS_TIME_ZONE) : null;
}
