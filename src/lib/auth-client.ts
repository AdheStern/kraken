// src/lib/auth-client.ts
// Cliente de Better Auth para el navegador; usa el mismo origen que la app (/api/auth/*). Incluye el segundo
// factor (TOTP) de las cuentas con contraseña (AGENTS.md ADR-05).
import { twoFactorClient } from "better-auth/client/plugins";
import { createAuthClient } from "better-auth/react";

export const authClient = createAuthClient({ plugins: [twoFactorClient()] });
