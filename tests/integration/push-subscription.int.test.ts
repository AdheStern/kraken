// tests/integration/push-subscription.int.test.ts
// Suscripción al push (decisión 2026-12-09): el endpoint pasa a quien inicia sesión, cada uno borra solo las
// suyas y la baja de un usuario quita sus dispositivos.
import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { setUserActive } from "@/features/admin/actions/set-user-active";
import { subscribePush } from "@/features/notifications/actions/subscribe-push";
import { unsubscribePush } from "@/features/notifications/actions/unsubscribe-push";
import type { SessionUser } from "@/server/authz/roles";
import { createTestPrisma, createUserWithRoles } from "./test-db";

vi.mock("@/server/db", async () => {
  const { createTestPrisma: create } = await import("./test-db");
  const prisma = create();
  return {
    prisma,
    runInTransaction: (work: never) => prisma.$transaction(work),
  };
});

let sessionUser: SessionUser | null = null;
vi.mock("@/server/session", () => ({
  getSessionUser: async () => sessionUser,
}));
vi.mock("next/headers", () => ({
  headers: async () =>
    new Headers({
      "user-agent": "Mozilla/5.0 (Windows NT 10.0) Chrome/140.0 Edg/140.0",
    }),
}));

const db = createTestPrisma();
beforeAll(() => {
  vi.stubEnv("VAPID_SUBJECT", "mailto:kraken@dima.test");
  vi.stubEnv("VAPID_PUBLIC_KEY", "publica");
  vi.stubEnv("VAPID_PRIVATE_KEY", "privada");
});
afterAll(async () => {
  vi.unstubAllEnvs();
  await db.$disconnect();
});

const device = () => ({
  endpoint: `https://push.example/${randomUUID()}`,
  keys: { p256dh: "B".repeat(87), auth: "a".repeat(22) },
});
const ownerOf = async (endpoint: string) =>
  (await db.pushSubscription.findUnique({ where: { endpoint } }))?.userId;

describe("subscribePush y unsubscribePush", () => {
  it("el endpoint pasa a quien inició sesión y nadie borra la suscripción ajena", async () => {
    const ana = await createUserWithRoles(db, "Ana", [{ code: "INGENIERO" }]);
    const beto = await createUserWithRoles(db, "Beto", [{ code: "INGENIERO" }]);
    const shared = device();

    sessionUser = ana;
    expect((await subscribePush(shared)).ok).toBe(true);
    const row = await db.pushSubscription.findUniqueOrThrow({
      where: { endpoint: shared.endpoint },
    });
    expect(row).toMatchObject({ userId: ana.id, label: "Edge en Windows" });

    sessionUser = beto;
    expect((await subscribePush(shared)).ok).toBe(true);
    expect(await ownerOf(shared.endpoint)).toBe(beto.id);

    sessionUser = ana;
    const foreign = await unsubscribePush({ endpoint: shared.endpoint });
    expect(foreign).toEqual({ ok: true, data: { removed: 0 } });
    expect(await ownerOf(shared.endpoint)).toBe(beto.id);

    sessionUser = beto;
    await unsubscribePush({ endpoint: shared.endpoint });
    expect(await ownerOf(shared.endpoint)).toBeUndefined();
  });

  it("rechaza un endpoint que no es https y exige sesión", async () => {
    sessionUser = await createUserWithRoles(db, "Caro", [
      { code: "INGENIERO" },
    ]);
    const insecure = { ...device(), endpoint: "http://push.example/x" };
    expect(await subscribePush(insecure)).toMatchObject({
      ok: false,
      error: { code: "VALIDATION" },
    });
    sessionUser = null;
    expect(await subscribePush(device())).toMatchObject({
      ok: false,
      error: { code: "UNAUTHENTICATED" },
    });
  });

  it("dar de baja a un usuario quita sus dispositivos", async () => {
    const dani = await createUserWithRoles(db, "Dani", [{ code: "INGENIERO" }]);
    const mine = device();
    sessionUser = dani;
    await subscribePush(mine);
    sessionUser = await createUserWithRoles(db, "Admin", [
      { code: "ADMIN_SISTEMA" },
    ]);
    expect((await setUserActive({ userId: dani.id, isActive: false })).ok).toBe(
      true,
    );
    expect(await ownerOf(mine.endpoint)).toBeUndefined();
  });
});
