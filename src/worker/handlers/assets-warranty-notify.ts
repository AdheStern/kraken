// src/worker/handlers/assets-warranty-notify.ts
// assets.warranty-notify (AGENTS.md §7 jobs): a las 07:15 de La Paz avisa a TI las garantías de activos por vencer.
import { notifyWarranties } from "@/server/assets/notify-warranties";
import { systemClock } from "@/server/clock";
import { prisma } from "@/server/db";
import { log } from "@/server/log";
import type { JobDefinition } from "../job-registry";

export const assetsWarrantyNotifyJob: JobDefinition = {
  name: "assets.warranty-notify",
  cron: "15 7 * * *",
  run: async () => {
    const result = await notifyWarranties(prisma, systemClock);
    log("info", "garantías avisadas", {
      job: "assets.warranty-notify",
      ...result,
    });
    return result;
  },
};
