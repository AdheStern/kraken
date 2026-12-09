// src/worker/handlers/push-dispatch.ts
// push.dispatch (AGENTS.md §7 jobs): cada minuto envía como push los avisos de la bandeja que lo llevan.
// Sin llaves VAPID no envía nada; nadie pudo suscribirse, así que no hay pendientes.
import { systemClock } from "@/server/clock";
import { prisma } from "@/server/db";
import { log } from "@/server/log";
import { dispatchPush } from "@/server/push/dispatch-push";
import { selectPushSender } from "@/server/push/select-push-sender";
import type { JobDefinition } from "../job-registry";

const sender = selectPushSender();

export const pushDispatchJob: JobDefinition = {
  name: "push.dispatch",
  cron: "* * * * *",
  run: async () => {
    if (!sender) return null;
    const result = await dispatchPush(prisma, sender, systemClock);
    if (result.sent + result.failed + result.removed > 0)
      log("info", "push procesado", { job: "push.dispatch", ...result });
    return result;
  },
};
