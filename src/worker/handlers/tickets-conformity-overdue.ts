// src/worker/handlers/tickets-conformity-overdue.ts
// tickets.conformity-overdue (AGENTS.md §7 jobs): a las 08:00 de lunes a viernes marca los tickets resueltos sin
// respuesta del cliente en el plazo como listos para cerrar y avisa a quienes cierran (§2.11).
import { systemClock } from "@/server/clock";
import { prisma } from "@/server/db";
import { log } from "@/server/log";
import { flagUnansweredConformity } from "@/server/tickets/flag-unanswered-conformity";
import type { JobDefinition } from "../job-registry";

export const ticketsConformityOverdueJob: JobDefinition = {
  name: "tickets.conformity-overdue",
  cron: "0 8 * * 1-5",
  run: async () => {
    const result = await flagUnansweredConformity(prisma, systemClock);
    log("info", "conformidades sin respuesta marcadas", {
      job: "tickets.conformity-overdue",
      ...result,
    });
    return result;
  },
};
