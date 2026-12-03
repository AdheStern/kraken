// src/worker/handlers/assets-sync-devices.ts
// assets.sync-devices (AGENTS.md §7 jobs): a las 03:00 de La Paz sincroniza la ficha de TI con Intune y Entra.
// Sin el registro de app de dispositivos no corre (§2.12).

import { selectDeviceDirectory } from "@/server/assets/device-sync/select-device-directory";
import { syncDevices } from "@/server/assets/device-sync/sync-devices";
import { systemClock } from "@/server/clock";
import { prisma } from "@/server/db";
import { log } from "@/server/log";
import type { JobDefinition } from "../job-registry";

export const assetsSyncDevicesJob: JobDefinition = {
  name: "assets.sync-devices",
  cron: "0 3 * * *",
  run: async () => {
    const directory = selectDeviceDirectory();
    if (!directory) {
      log("info", "sin DEVICES_CLIENT_ID: no se sincronizan los equipos", {
        job: "assets.sync-devices",
      });
      return null;
    }
    const result = await syncDevices(prisma, directory, systemClock);
    log("info", "equipos sincronizados con Intune y Entra", {
      job: "assets.sync-devices",
      ...result,
    });
    return result;
  },
};
