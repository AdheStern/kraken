// src/server/push/dispatch-push.ts
// Envía como push las entradas de la bandeja marcadas en notify() (outbox, ADR-08; AGENTS.md §7 push.dispatch).
// Mejor esfuerzo: cada entrada se intenta una vez; la bandeja y el correo siguen siendo el canal seguro.
import type { Clock } from "@/domain/clock";
import type { prisma } from "@/server/db";
import { log } from "@/server/log";
import { toPushPayload } from "./push-payload";
import { PushSendError, type PushSender } from "./push-sender";

type Db = typeof prisma;
type Claimed = {
  usuario_id: string;
  tipo_evento: string;
  enlace: string | null;
  creado_en: Date;
};

export type PushDispatchResult = {
  sent: number;
  failed: number;
  removed: number;
};

const BATCH = 100;
// POR QUÉ: con el worker detenido un día, mandar avisos viejos al teléfono confunde; quedan en la bandeja.
const MAX_AGE_MS = 24 * 60 * 60_000;

export async function dispatchPush(
  db: Db,
  sender: PushSender,
  clock: Clock,
): Promise<PushDispatchResult> {
  const result: PushDispatchResult = { sent: 0, failed: 0, removed: 0 };
  const oldest = clock.now().getTime() - MAX_AGE_MS;
  for (const item of await claimBatch(db)) {
    if (item.creado_en.getTime() < oldest) continue;
    await deliver(db, sender, clock, item, result);
  }
  return result;
}

// POR QUÉ: se apaga la marca en la misma transacción del reclamo (SKIP LOCKED): dos workers nunca envían la
// misma entrada; si el worker cae a mitad del envío, ese push se pierde y el aviso sigue en la bandeja.
async function claimBatch(db: Db): Promise<Claimed[]> {
  return db.$transaction(async (tx) => {
    const rows = await tx.$queryRaw<(Claimed & { id: string })[]>`
      SELECT id, usuario_id, tipo_evento, enlace, creado_en FROM notif.bandeja
      WHERE push_pendiente ORDER BY creado_en LIMIT ${BATCH}
      FOR UPDATE SKIP LOCKED`;
    if (rows.length > 0)
      await tx.inboxItem.updateMany({
        where: { id: { in: rows.map((row) => row.id) } },
        data: { pushPending: false },
      });
    return rows;
  });
}

async function deliver(
  db: Db,
  sender: PushSender,
  clock: Clock,
  item: Claimed,
  result: PushDispatchResult,
): Promise<void> {
  const targets = await db.pushSubscription.findMany({
    where: { userId: item.usuario_id, user: { isActive: true } },
    select: { id: true, endpoint: true, p256dh: true, auth: true },
  });
  const payload = JSON.stringify(toPushPayload(item.tipo_evento, item.enlace));
  for (const target of targets) {
    try {
      await sender.send(target, payload);
      await db.pushSubscription.update({
        where: { id: target.id },
        data: { lastSentAt: clock.now() },
      });
      result.sent++;
    } catch (error) {
      if (error instanceof PushSendError && error.isGone) {
        await db.pushSubscription.deleteMany({ where: { id: target.id } });
        result.removed++;
        continue;
      }
      result.failed++;
      log("warn", "push no enviado", {
        subscriptionId: target.id,
        error: error instanceof Error ? error.message : String(error),
      });
    }
  }
}
