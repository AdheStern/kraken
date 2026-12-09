// tests/integration/push-dispatch.int.test.ts
// Push de la bandeja (AGENTS.md §7 push.dispatch): notify() marca solo eventos con push y usuarios suscritos;
// el despacho envía a cada dispositivo, borra los retirados, salta perfiles inactivos y no repite.
import { randomUUID } from "node:crypto";
import { afterAll, describe, expect, it } from "vitest";
import { notify } from "@/server/notifications/notify";
import { dispatchPush } from "@/server/push/dispatch-push";
import {
  PushSendError,
  type PushSender,
  type PushTarget,
} from "@/server/push/push-sender";
import { createTestPrisma, createUserWithRoles } from "./test-db";

const db = createTestPrisma();
afterAll(() => db.$disconnect());

const clock = { now: () => new Date() };

class FakeSender implements PushSender {
  readonly sent: { endpoint: string; payload: string }[] = [];
  async send(target: PushTarget, payload: string) {
    if (target.endpoint.includes("retirado"))
      throw new PushSendError("el servicio de push respondió 410", true);
    this.sent.push({ endpoint: target.endpoint, payload });
  }
}

async function subscribe(userId: string, name: string) {
  return db.pushSubscription.create({
    data: {
      userId,
      endpoint: `https://push.example/${name}-${randomUUID()}`,
      p256dh: "p256dh",
      auth: "auth",
    },
  });
}

const SECRET_TITLE = "Cliente Secreto S.A. · 12.345 USD";

describe("dispatchPush", () => {
  it("envía solo lo que lleva push, a dispositivos activos, una sola vez", async () => {
    const ana = await createUserWithRoles(db, "Ana", [{ code: "INGENIERO" }]);
    const beto = await createUserWithRoles(db, "Beto", [{ code: "INGENIERO" }]);
    const caro = await createUserWithRoles(db, "Caro", [{ code: "INGENIERO" }]);
    const good = await subscribe(ana.id, "ana");
    const gone = await subscribe(ana.id, "retirado");
    const betoDevice = await subscribe(beto.id, "beto");

    await db.$transaction(async (tx) => {
      await notify(tx, {
        event: "TICKET_ASIGNADO",
        userIds: [ana.id, beto.id, caro.id],
        title: SECRET_TITLE,
        body: "Detalle con montos",
        link: "/tickets/123",
      });
      await notify(tx, {
        event: "BOLSA_AJUSTADA",
        userIds: [ana.id],
        title: "Ajuste",
        body: "x",
        link: "/horas",
      });
    });
    const pending = await db.inboxItem.findMany({
      where: { userId: { in: [ana.id, beto.id, caro.id] } },
      select: { userId: true, eventType: true, pushPending: true },
    });
    const marked = pending.filter((item) => item.pushPending);
    expect(marked.map((item) => item.userId).sort()).toEqual(
      [ana.id, beto.id].sort(),
    );
    expect(marked.every((item) => item.eventType === "TICKET_ASIGNADO")).toBe(
      true,
    );

    await db.userProfile.update({
      where: { userId: beto.id },
      data: { isActive: false },
    });
    const sender = new FakeSender();
    await dispatchPush(db, sender, clock);
    await dispatchPush(db, sender, clock);

    const mine = sender.sent.filter((push) =>
      [good.endpoint, betoDevice.endpoint].includes(push.endpoint),
    );
    expect(mine.map((push) => push.endpoint)).toEqual([good.endpoint]);
    expect(mine[0].payload).not.toContain("Secreto");
    expect(JSON.parse(mine[0].payload)).toMatchObject({ url: "/tickets/123" });
    expect(
      await db.pushSubscription.findUnique({ where: { id: gone.id } }),
    ).toBeNull();
    expect(
      (await db.pushSubscription.findUniqueOrThrow({ where: { id: good.id } }))
        .lastSentAt,
    ).not.toBeNull();
  });
});
