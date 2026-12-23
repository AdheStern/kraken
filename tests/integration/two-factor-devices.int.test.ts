// tests/integration/two-factor-devices.int.test.ts
// Dispositivos del segundo factor contra la base (AGENTS.md ADR-05): alta con su primer código, códigos de
// respaldo solo con el primero, tope de 5, código de un solo uso por dispositivo y baja del último solo al
// restablecer.
import { createHmac, randomUUID } from "node:crypto";
import { symmetricDecrypt } from "better-auth/crypto";
import { afterAll, describe, expect, it } from "vitest";
import {
  clearSecondFactor,
  removeDevice,
  verifyDeviceCode,
} from "@/server/security/second-factor/device-codes";
import {
  confirmDeviceEnrollment,
  startDeviceEnrollment,
} from "@/server/security/second-factor/device-enrollment";
import { toTotpStep, totpCode } from "@/server/security/second-factor/totp";
import {
  countTrustedBrowsers,
  createTrustedBrowser,
} from "@/server/security/second-factor/trusted-browsers";
import { createTestPrisma } from "./test-db";

const db = createTestPrisma();
afterAll(() => db.$disconnect());

const KEY = "clave-de-prueba-de-better-auth-0123456789";
const NOW = new Date("2026-12-08T15:00:00Z");
const codeAt = (secret: string, when = NOW) =>
  totpCode(secret, toTotpStep(when));

async function newUser() {
  const id = randomUUID();
  await db.user.create({
    data: { id, name: "Portal", email: `${id}@cliente.test` },
  });
  return id;
}

async function addDevice(userId: string, name: string, when = NOW) {
  const started = await db.$transaction((tx) =>
    startDeviceEnrollment(tx, KEY, { userId, name }),
  );
  if (started === "LIMITE") throw new Error("límite");
  const result = await db.$transaction((tx) =>
    confirmDeviceEnrollment(tx, KEY, {
      userId,
      deviceId: started.deviceId,
      code: codeAt(started.secret, when),
      now: when,
    }),
  );
  return { ...started, result };
}

describe("dispositivos del segundo factor", () => {
  it("el primero activa el segundo factor con 10 códigos de respaldo; el segundo, no", async () => {
    const userId = await newUser();
    const started = await db.$transaction((tx) =>
      startDeviceEnrollment(tx, KEY, { userId, name: "Celular de Ana" }),
    );
    if (started === "LIMITE") throw new Error("límite");
    const wrong = await db.$transaction((tx) =>
      confirmDeviceEnrollment(tx, KEY, {
        userId,
        deviceId: started.deviceId,
        code: "000000",
        now: NOW,
      }),
    );
    expect(wrong).toBe("CODIGO");
    const first = await addDevice(userId, "Celular de Ana");
    expect(first.result).toMatchObject({ backupCodes: expect.any(Array) });
    const row = await db.twoFactor.findFirstOrThrow({ where: { userId } });
    const stored = JSON.parse(
      await symmetricDecrypt({ key: KEY, data: row.backupCodes }),
    );
    expect(stored).toHaveLength(10);
    expect(
      await db.user.findUniqueOrThrow({ where: { id: userId } }),
    ).toMatchObject({ twoFactorEnabled: true });
    const second = await addDevice(userId, "Celular de Luis");
    expect(second.result).toEqual({ backupCodes: null });
  });

  it("explica el rechazo: código de un alta abandonada o de otro dispositivo, o reloj desfasado", async () => {
    const userId = await newUser();
    const ana = await addDevice(userId, "Ana");
    const start = () =>
      db.$transaction((tx) =>
        startDeviceEnrollment(tx, KEY, { userId, name: "Luis" }),
      );
    const abandoned = await start();
    const current = await start();
    if (abandoned === "LIMITE" || current === "LIMITE")
      throw new Error("límite");
    const later = new Date(NOW.getTime() + 120_000);
    const confirm = (code: string) =>
      db.$transaction((tx) =>
        confirmDeviceEnrollment(tx, KEY, {
          userId,
          deviceId: current.deviceId,
          code,
          now: later,
        }),
      );
    expect(await confirm(codeAt(abandoned.secret, later))).toBe("CODIGO");
    expect(await confirm(codeAt(ana.secret, later))).toBe("OTRO_DISPOSITIVO");
    const skewed = new Date(later.getTime() - 3 * 60_000);
    expect(await confirm(codeAt(current.secret, skewed))).toBe("RELOJ");
    expect(await confirm(codeAt(current.secret, later))).toEqual({
      backupCodes: null,
    });
  });

  it("no pasa de 5 dispositivos", async () => {
    const userId = await newUser();
    for (const n of [1, 2, 3, 4, 5]) await addDevice(userId, `Teléfono ${n}`);
    const sixth = await db.$transaction((tx) =>
      startDeviceEnrollment(tx, KEY, { userId, name: "Teléfono 6" }),
    );
    expect(sixth).toBe("LIMITE");
  });

  it("acepta el código de cualquier dispositivo, una sola vez", async () => {
    const userId = await newUser();
    const ana = await addDevice(userId, "Ana");
    const luis = await addDevice(userId, "Luis");
    const later = new Date(NOW.getTime() + 60_000);
    const verify = (code: string) =>
      verifyDeviceCode(db, KEY, { userId, code, now: later });
    const luisCode = codeAt(luis.secret, later);
    expect(await verify(luisCode)).toBe(luis.deviceId);
    expect(await verify(luisCode)).toBeNull();
    expect(await verify(codeAt(ana.secret, later))).toBe(ana.deviceId);
    expect(await verify("123456")).toBeNull();
  });

  it("no deja quitar el último salvo al restablecer, que apaga todo", async () => {
    const userId = await newUser();
    const ana = await addDevice(userId, "Ana");
    const luis = await addDevice(userId, "Luis");
    const remove = (deviceId: string, allowLast: boolean) =>
      db.$transaction((tx) =>
        removeDevice(tx, { userId, deviceId, allowLast }),
      );
    expect(await remove(luis.deviceId, false)).toBe("OK");
    expect(await remove(ana.deviceId, false)).toBe("ULTIMO");
    expect(await remove(ana.deviceId, true)).toBe("OK");
    expect(await db.twoFactorDevice.count({ where: { userId } })).toBe(0);
    expect(await db.twoFactor.count({ where: { userId } })).toBe(0);
    expect(
      await db.user.findUniqueOrThrow({ where: { id: userId } }),
    ).toMatchObject({ twoFactorEnabled: false });
  });

  it("restablecer borra dispositivos, respaldo y sesiones", async () => {
    const userId = await newUser();
    await addDevice(userId, "Ana");
    await db.session.create({
      data: {
        id: randomUUID(),
        userId,
        token: randomUUID(),
        expiresAt: new Date(Date.now() + 3_600_000),
      },
    });
    await db.$transaction((tx) => clearSecondFactor(tx, userId));
    expect(await db.twoFactorDevice.count({ where: { userId } })).toBe(0);
    expect(await db.session.count({ where: { userId } })).toBe(0);
  });
});

describe("navegadores de confianza", () => {
  it("la firma es la que valida Better Auth y se revocan al quitar un dispositivo o restablecer", async () => {
    const userId = await newUser();
    await addDevice(userId, "Ana");
    const luis = await addDevice(userId, "Luis");
    const value = await createTrustedBrowser(db, {
      userId,
      secret: KEY,
      now: new Date(),
    });
    const [token, identifier] = value.split("!");
    expect(identifier).toMatch(/^trust-device-/);
    expect(token).toBe(
      createHmac("sha256", KEY)
        .update(`${userId}!${identifier}`)
        .digest("base64url"),
    );
    expect(await countTrustedBrowsers(db, userId, new Date())).toBe(1);
    await db.$transaction((tx) =>
      removeDevice(tx, { userId, deviceId: luis.deviceId, allowLast: false }),
    );
    expect(await countTrustedBrowsers(db, userId, new Date())).toBe(0);
    await createTrustedBrowser(db, { userId, secret: KEY, now: new Date() });
    await db.$transaction((tx) => clearSecondFactor(tx, userId));
    expect(await countTrustedBrowsers(db, userId, new Date())).toBe(0);
  });
});
