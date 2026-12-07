// tests/integration/list-users.int.test.ts
// Usuarios y roles en dos pestañas (decisión 2026-12-07): «Cuentas DIMA» lista el personal y «Cuentas de clientes»
// las cuentas del portal con su empresa (AGENTS.md §2.11).
import { randomUUID } from "node:crypto";
import { afterAll, describe, expect, it, vi } from "vitest";
import {
  countUsersByKind,
  listUsers,
} from "@/features/admin/queries/list-users";
import { createTestPrisma } from "./test-db";

vi.mock("@/server/db", async () => {
  const { createTestPrisma: create } = await import("./test-db");
  return { prisma: create() };
});

const db = createTestPrisma();
afterAll(() => db.$disconnect());

async function profile(tag: string, customerId: string | null) {
  const userId = randomUUID();
  await db.user.create({
    data: { id: userId, name: `${tag} ${userId}`, email: `${userId}@x.test` },
  });
  await db.userProfile.create({ data: { userId, customerId } });
  return userId;
}

describe("listUsers por tipo de cuenta", () => {
  it("separa el personal de DIMA de las cuentas de clientes", async () => {
    const tag = `Pestañas-${randomUUID().slice(0, 8)}`;
    const customer = await db.customer.create({
      data: { name: `Empresa ${tag}` },
    });
    const before = await countUsersByKind();
    const staff = await profile(tag, null);
    const account = await profile(tag, customer.id);

    const dima = await listUsers(tag, "dima");
    const clientes = await listUsers(tag, "clientes");
    expect(dima.map((u) => u.id)).toEqual([staff]);
    expect(clientes.map((u) => [u.id, u.customerName])).toEqual([
      [account, customer.name],
    ]);
    expect(await countUsersByKind()).toEqual({
      dima: before.dima + 1,
      clientes: before.clientes + 1,
    });
  });
});
