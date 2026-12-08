// src/server/security/second-factor/lock-account.ts
// Bloquea la fila de la cuenta para que las altas, bajas y verificaciones de sus dispositivos no se pisen.
import type { Tx } from "@/server/db";

// TRAMPA: sin el bloqueo, dos altas a la vez podrían pasar ambas el tope de 5 dispositivos.
export async function lockAccount(tx: Tx, userId: string): Promise<void> {
  await tx.$queryRaw`SELECT id FROM auth."user" WHERE id = ${userId} FOR UPDATE`;
}
