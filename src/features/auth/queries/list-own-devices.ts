// src/features/auth/queries/list-own-devices.ts
// Dispositivos del segundo factor de la cuenta de la sesión, con fechas de La Paz (AGENTS.md ADR-05).
import { prisma } from "@/server/db";
import { listTwoFactorDevices } from "@/server/security/second-factor/list-devices";
import type { DeviceView } from "../types";

const DATE = new Intl.DateTimeFormat("es-BO", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "America/La_Paz",
});

export async function listOwnDevices(userId: string): Promise<DeviceView[]> {
  const rows = await listTwoFactorDevices(prisma, userId);
  return rows.map((row) => ({
    id: row.id,
    name: row.name,
    addedOn: DATE.format(row.createdAt),
    lastUsed: row.lastUsedAt ? DATE.format(row.lastUsedAt) : null,
  }));
}
