// tests/e2e/issue-sessions.ts
// Abre una sesión por rol demo en auth.session y escribe su cookie firmada como storageState de Playwright.
// Lo corre global-setup.ts con tsx (el cliente Prisma es ESM; el cargador de Playwright, no).
// POR QUÉ: en un build de producción solo la cuenta de emergencia entra con contraseña (ADR-05) y Better Auth
// limita los intentos por IP; la regla no se afloja para las pruebas: se emite la sesión como lo haría él.
import { createHmac, randomBytes, randomUUID } from "node:crypto";
import { mkdirSync, writeFileSync } from "node:fs";
import { PrismaPg } from "@prisma/adapter-pg";
import { TOURS } from "@/features/help/tours/tour-registry";
import { PrismaClient } from "@/generated/prisma/client";
import { E2E_PORTAL, E2E_USERS, storageFor } from "./users";

const SESSION_COOKIE = "better-auth.session_token";
const SESSION_MS = 2 * 60 * 60 * 1000;

async function main() {
  const hostname = process.argv[2] ?? "localhost";
  const secret = required("BETTER_AUTH_SECRET");
  const db = new PrismaClient({
    adapter: new PrismaPg({ connectionString: required("DATABASE_URL") }),
  });
  mkdirSync("tests/e2e/.auth", { recursive: true });
  try {
    for (const [role, email] of Object.entries(E2E_USERS))
      await issueSession(
        db,
        secret,
        hostname,
        role as keyof typeof E2E_USERS,
        email,
      );
    await ensurePortalAccount(db);
    await issueSession(db, secret, hostname, "cliente", E2E_PORTAL.email);
  } finally {
    await db.$disconnect();
  }
}

async function issueSession(
  db: PrismaClient,
  secret: string,
  hostname: string,
  role: keyof typeof E2E_USERS | "cliente",
  email: string,
) {
  // POR QUÉ: la cuenta con contraseña (admin@) no usa nada sin su segundo factor (ADR-05); la sesión emitida
  // representa un inicio de sesión que ya lo verificó.
  const user = await db.user.update({
    where: { email },
    data: { twoFactorEnabled: true },
  });
  const token = randomBytes(24).toString("base64url");
  const expiresAt = new Date(Date.now() + SESSION_MS);
  await db.session.create({
    data: { id: randomUUID(), token, userId: user.id, expiresAt },
  });
  // POR QUÉ: el recorrido que se abre solo taparía los clics de las demás pruebas; su prueba lo abre a pedido.
  await db.tourSeen.createMany({
    data: Object.keys(TOURS).map((tourId) => ({ userId: user.id, tourId })),
    skipDuplicates: true,
  });
  // TRAMPA: misma firma que Better Auth (HMAC-SHA256 en base64 tras el último punto).
  const signature = createHmac("sha256", secret).update(token).digest("base64");
  const cookie = {
    name: SESSION_COOKIE,
    value: encodeURIComponent(`${token}.${signature}`),
    domain: hostname,
    path: "/",
    expires: Math.floor(expiresAt.getTime() / 1000),
    httpOnly: true,
    secure: false,
    sameSite: "Lax",
  };
  writeFileSync(
    storageFor(role),
    JSON.stringify({ cookies: [cookie], origins: [] }),
  );
}

// Cuenta del portal de la empresa demo, sin contraseña: la sesión emitida basta para recorrer el portal (§2.11).
async function ensurePortalAccount(db: PrismaClient) {
  const customer = await db.customer.findFirstOrThrow({
    where: { name: E2E_PORTAL.customer },
    select: { id: true },
  });
  const user = await db.user.upsert({
    where: { email: E2E_PORTAL.email },
    create: {
      id: randomUUID(),
      name: "Portal Cooperativa Chiquitana (E2E)",
      email: E2E_PORTAL.email,
    },
    update: {},
  });
  await db.userProfile.upsert({
    where: { userId: user.id },
    create: { userId: user.id, customerId: customer.id },
    update: {
      customerId: customer.id,
      isActive: true,
      mustChangePassword: false,
    },
  });
  const role = await db.role.findUniqueOrThrow({ where: { code: "CLIENTE" } });
  if (
    !(await db.userRole.findFirst({
      where: { userId: user.id, roleId: role.id },
    }))
  )
    await db.userRole.create({
      data: { userId: user.id, roleId: role.id, source: "MANUAL" },
    });
}

function required(name: string): string {
  const value = process.env[name];
  if (!value)
    throw new Error(
      `Define ${name} para las pruebas E2E (la misma del servidor).`,
    );
  return value;
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
