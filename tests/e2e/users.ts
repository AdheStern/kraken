// tests/e2e/users.ts
// Usuarios demo de `pnpm db:seed:dev` que recorren las pruebas E2E, y dónde se guarda la sesión de cada uno.

export const E2E_USERS = {
  gg: "gg@dima.local",
  gerenteNet: "gerente.dimanet@dima.local",
  admin: "admin@dima.local",
  comercial: "comercial@dima.local",
  coordinador: "coordinador@dima.local",
  ingeniero: "ingeniero@dima.local",
  almacen: "almacen@dima.local",
  administracion: "administracion@dima.local",
  ti: "ti@dima.local",
} as const;

// POR QUÉ: el seed no trae cuentas del portal; issue-sessions.ts crea esta para una empresa demo que no usan las
// demás pruebas, porque una cuenta activa abre el ciclo de conformidad de sus tickets (§2.11).
export const E2E_PORTAL = {
  email: "portal.e2e@cooperativa.test",
  customer: "Cooperativa Chiquitana (demo)",
} as const;

export function storageFor(role: keyof typeof E2E_USERS | "cliente"): string {
  return `tests/e2e/.auth/${role}.json`;
}
