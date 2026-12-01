// tests/integration/contact-point-lists.int.test.ts
// Listas de correos y teléfonos (decisión 2026-12-01): mientras conviven con las columnas de un solo valor, el
// trigger core.sincronizar_lista_contacto copia a la entrada principal lo que cambia en la columna (la versión
// anterior de la app), sin pisar la lista cuando la app la escribe ella misma. Ningún dato se pierde.
import { afterAll, describe, expect, it } from "vitest";
import { createTestPrisma } from "./test-db";

const db = createTestPrisma();
afterAll(() => db.$disconnect());

type Point = { value: string; isPrimary: boolean; type: string | null };

const stamp = () => String(Math.floor(Math.random() * 900_000) + 100_000);
const summary = (points: unknown) =>
  (points as Point[]).map((p) => `${p.value}${p.isPrimary ? "*" : ""}`);

describe("sincronización de la columna de un valor con su lista", () => {
  it("al crear con la columna, la lista nace con ese valor como principal", async () => {
    const customer = await db.customer.create({
      data: {
        name: `Lista ${stamp()}`,
        email: "info@banco.bo",
        phone: "+591 2 244 0011",
      },
    });
    expect(summary(customer.emails)).toEqual(["info@banco.bo*"]);
    expect(summary(customer.phones)).toEqual(["+591 2 244 0011*"]);
  });

  it("cambiar la columna reemplaza la principal y conserva las demás", async () => {
    const customer = await db.customer.create({
      data: {
        name: `Lista ${stamp()}`,
        phones: [
          { value: "111", type: "OFICINA", label: null, isPrimary: true },
          { value: "222", type: "MOVIL", label: null, isPrimary: false },
        ],
        phone: "111",
      },
    });
    const changed = await db.customer.update({
      where: { id: customer.id },
      data: { phone: "333" },
    });
    expect(summary(changed.phones)).toEqual(["333*", "222"]);
    expect((changed.phones as Point[])[0].type).toBe("OFICINA");
    const promoted = await db.customer.update({
      where: { id: customer.id },
      data: { phone: "222" },
    });
    expect(summary(promoted.phones)).toEqual(["333", "222*"]);
    const cleared = await db.customer.update({
      where: { id: customer.id },
      data: { phone: null },
    });
    expect(summary(cleared.phones)).toEqual(["333*"]);
  });

  it("si la app escribe la lista, manda la lista", async () => {
    const customer = await db.customer.create({
      data: { name: `Lista ${stamp()}`, phone: "111" },
    });
    const both = await db.customer.update({
      where: { id: customer.id },
      data: {
        phone: "999",
        phones: [{ value: "999", type: null, label: null, isPrimary: true }],
      },
    });
    expect(summary(both.phones)).toEqual(["999*"]);
  });

  it("los datos personales de la persona entran con el tipo Personal", async () => {
    const person = await db.contactPerson.create({
      data: {
        name: `Persona ${stamp()}`,
        normalizedName: "persona",
        personalEmail: "ana@gmail.com",
      },
    });
    expect(person.personalEmails).toEqual([
      {
        value: "ana@gmail.com",
        type: "PERSONAL",
        label: null,
        isPrimary: true,
      },
    ]);
    expect(person.personalPhones).toEqual([]);
  });

  it("la base rechaza una lista que no es un arreglo", async () => {
    const customer = await db.customer.create({
      data: { name: `Lista ${stamp()}` },
    });
    await expect(
      db.customer.update({
        where: { id: customer.id },
        data: { emails: { value: "x" } },
      }),
    ).rejects.toThrow(/cliente_correos_ck/);
  });
});
