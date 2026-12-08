// src/server/security/second-factor/list-devices.ts
// Dispositivos confirmados de una cuenta, sin su clave: para «Mi seguridad» y la ficha del administrador (ADR-05).
import type { Tx } from "@/server/db";

export type TwoFactorDeviceRow = {
  id: string;
  name: string;
  createdAt: Date;
  lastUsedAt: Date | null;
};

export function listTwoFactorDevices(
  db: Pick<Tx, "twoFactorDevice">,
  userId: string,
): Promise<TwoFactorDeviceRow[]> {
  return db.twoFactorDevice.findMany({
    where: { userId, confirmedAt: { not: null } },
    select: { id: true, name: true, createdAt: true, lastUsedAt: true },
    orderBy: { createdAt: "asc" },
  });
}
