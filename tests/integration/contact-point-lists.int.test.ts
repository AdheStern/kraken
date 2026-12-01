// tests/integration/contact-point-lists.int.test.ts
// Listas de correos y teléfonos (decisión 2026-12-01): mientras existan las columnas de un solo valor, el trigger
// core.sincronizar_lista_contacto copia a la entrada principal lo que cambia en la columna (la versión anterior de la
// app durante el despliegue), sin pisar la lista cuando la app la escribe. Las columnas están fuera del cliente de
// Prisma (@ignore), así que se escriben con SQL.
import { afterAll, describe, expect, it } from "vitest";
import { createTestPrisma } from "./test-db";

const db = createTestPrisma();
afterAll(() => db.$disconnect());

type Point = { value: string; isPrimary: boolean; type: string | null };

const stamp = () => String(Math.floor(Math.random() * 900_000) + 100_000);
const summary = (points: unknown) =>
  (points as Point[]).map((p) => `${p.value}${p.isPrimary ? "*" : ""}`);

async function setPhone(id: string, phone: string | null) {
  await db.$executeRaw`UPDATE core.cliente SET telefono = ${phone} WHERE id = ${id}::uuid`;
  return db.customer.findUniqueOrThrow({ where: { id } });
}

describe("sincronización de la columna de un valor con su lista", () => {
  it("cambiar la columna reemplaza la principal, promueve una existente o la quita", async () => {
    const customer = await db.customer.create({
      data: {
        name: `Lista ${stamp()}`,
        phones: [
          { value: "111", type: "OFICINA", label: null, isPrimary: true },
          { value: "222", type: "MOVIL", label: null, isPrimary: false },
        ],
      },
    });
    const changed = await setPhone(customer.id, "333");
    expect(summary(changed.phones)).toEqual(["333*", "222"]);
    expect((changed.phones as Point[])[0].type).toBe("OFICINA");
    expect(summary((await setPhone(customer.id, "222")).phones)).toEqual([
      "333",
      "222*",
    ]);
    expect(summary((await setPhone(customer.id, null)).phones)).toEqual([
      "333*",
    ]);
  });

  it("si la app escribe la lista, manda la lista", async () => {
    const customer = await db.customer.create({
      data: { name: `Lista ${stamp()}` },
    });
    await db.$executeRaw`UPDATE core.cliente SET telefono = '999',
      telefonos = '[{"value":"888","type":null,"label":null,"isPrimary":true}]'::jsonb
      WHERE id = ${customer.id}::uuid`;
    const row = await db.customer.findUniqueOrThrow({
      where: { id: customer.id },
    });
    expect(summary(row.phones)).toEqual(["888*"]);
  });

  it("los datos personales de la persona entran con el tipo Personal", async () => {
    const person = await db.contactPerson.create({
      data: { name: `Persona ${stamp()}`, normalizedName: "persona" },
    });
    await db.$executeRaw`UPDATE core.persona_contacto SET correo_personal = 'ana@gmail.com'
      WHERE id = ${person.id}::uuid`;
    const row = await db.contactPerson.findUniqueOrThrow({
      where: { id: person.id },
    });
    expect(row.personalEmails).toEqual([
      {
        value: "ana@gmail.com",
        type: "PERSONAL",
        label: null,
        isPrimary: true,
      },
    ]);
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
