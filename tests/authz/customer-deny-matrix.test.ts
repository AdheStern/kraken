// tests/authz/customer-deny-matrix.test.ts
// Aislamiento del portal (AGENTS.md §2.11): toda función can* de src/server/authz niega a una cuenta de cliente,
// salvo las del portal, aunque el recurso diga que es suyo (lo subió, lo pidió, es de su empresa). Una can* nueva
// que olvide al cliente rompe esta prueba.
import { describe, expect, it } from "vitest";
import type { SessionUser } from "@/server/authz/roles";

const CUSTOMER_ID = "00000000-0000-4000-8000-0000000000c1";
const customer: SessionUser = {
  id: "cliente-1",
  name: "Cuenta de cliente",
  email: "portal@cliente.test",
  image: null,
  roles: [{ code: "CLIENTE", areaId: null }],
  customer: {
    customerId: CUSTOMER_ID,
    seesBags: true,
    requestsWork: true,
    comments: true,
  },
};

// REGLA: lo único que el portal permite (§2.11); cada entrada se justifica aquí.
const PORTAL_ALLOWED = new Set([
  "canCommentTicket", // comenta y adjunta en los tickets de su empresa, si su empresa lo permite
  "canCustomerRequestWork", // pide trabajo, si su empresa lo permite
  "canSeeCustomerBags", // ve sus bolsas, si su empresa lo permite
  "canWithdrawTicketRequest", // retira y adjunta en su propia solicitud
]);

// POR QUÉ: un recurso que dice ser del cliente en todo lo que pregunten: así una can* que mire solo al dueño
// (y no al rol) aparece aquí.
const permissive = new Proxy(
  {},
  {
    get(_target, prop) {
      if (typeof prop !== "string") return undefined;
      if (prop === "customerId") return CUSTOMER_ID;
      if (prop.endsWith("Ids")) return [customer.id, CUSTOMER_ID];
      if (prop.endsWith("Id")) return customer.id;
      if (prop === "status") return "BORRADOR";
      return undefined;
    },
  },
);

const modules = import.meta.glob<Record<string, unknown>>(
  "../../src/server/authz/*.ts",
  { eager: true },
);
const checks = Object.entries(modules).flatMap(([file, mod]) =>
  Object.entries(mod)
    .filter(
      (entry): entry is [string, (...args: unknown[]) => unknown] =>
        /^can[A-Z]/.test(entry[0]) && typeof entry[1] === "function",
    )
    .map(([name, fn]) => ({ file, name, fn })),
);

describe("una cuenta de cliente no recibe permisos internos", () => {
  it("encuentra las can* de authz", () => {
    expect(checks.length).toBeGreaterThan(50);
  });

  it.each(
    checks.filter((c) => !PORTAL_ALLOWED.has(c.name)),
  )("$name niega al cliente", ({ fn }) => {
    expect(fn(customer, permissive, permissive)).toBe(false);
  });
});
