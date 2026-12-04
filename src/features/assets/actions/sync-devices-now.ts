// src/features/assets/actions/sync-devices-now.ts
// TI corre al momento la sincronización de la ficha de TI con Intune y Entra, la misma del job nocturno
// (AGENTS.md §2.12). Se audita quién la pidió; los cambios de ficha quedan sin actor, como los del job.
"use server";

import { revalidatePath } from "next/cache";
import { type ActionResult, actionError, actionOk } from "@/lib/action-result";
import { toActionError } from "@/server/action-errors";
import { DeviceDirectoryError } from "@/server/assets/device-sync/device-directory";
import { selectDeviceDirectory } from "@/server/assets/device-sync/select-device-directory";
import {
  type SyncDevicesResult,
  syncDevices,
} from "@/server/assets/device-sync/sync-devices";
import { recordAudit } from "@/server/audit/record-audit";
import { canOperateAssets } from "@/server/authz/asset-permissions";
import { systemClock } from "@/server/clock";
import { prisma } from "@/server/db";
import { getSessionUser } from "@/server/session";

// POR QUÉ: HAProxy corta la respuesta a los 60 s; si la pasada tarda más, sigue en el servidor y la pantalla
// la muestra «en curso».
const WAIT_MS = 45_000;

export type SyncNowResult =
  | { status: "DONE"; result: SyncDevicesResult }
  | { status: "RUNNING" };

export async function syncDevicesNow(): Promise<ActionResult<SyncNowResult>> {
  const user = await getSessionUser();
  if (!user)
    return actionError(
      "UNAUTHENTICATED",
      "Tu sesión expiró. Vuelve a iniciar sesión.",
    );
  if (!canOperateAssets(user))
    return actionError("FORBIDDEN", "Solo TI sincroniza los equipos.");
  const directory = selectDeviceDirectory();
  if (!directory)
    return actionError(
      "INVALID_STATE",
      "Falta el registro de app de dispositivos (DEVICES_CLIENT_ID y DEVICES_CLIENT_SECRET). Pídeselo a DIMASOFT.",
    );
  try {
    await recordAudit(prisma, {
      actorId: user.id,
      entity: "activos.sincronizacion",
      entityId: "dispositivos",
      action: "SINCRONIZAR",
    });
    const pass = syncDevices(prisma, directory, systemClock);
    // POR QUÉ: si la espera vence, la pasada sigue sola; su error ya queda en el log y en activos.sincronizacion.
    pass.catch(() => undefined);
    const result = await Promise.race([
      pass,
      new Promise<null>((resolve) => setTimeout(resolve, WAIT_MS, null)),
    ]);
    revalidatePath("/activos/sin-enlazar");
    return actionOk(
      result ? { status: "DONE", result } : { status: "RUNNING" },
    );
  } catch (error) {
    if (error instanceof DeviceDirectoryError)
      return actionError(error.code, error.message);
    return toActionError(error, "syncDevicesNow");
  }
}
