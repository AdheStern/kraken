// src/features/auth/actions/forget-trusted-browsers.ts
// La cuenta del portal deja de confiar en todos sus navegadores: en cada uno se vuelve a pedir el código al entrar
// (AGENTS.md ADR-05, §2.11).
"use server";

import { type ActionResult, actionError, actionOk } from "@/lib/action-result";
import { toActionError } from "@/server/action-errors";
import { recordAudit } from "@/server/audit/record-audit";
import { runInTransaction } from "@/server/db";
import { getPasswordAccount } from "@/server/security/second-factor/password-account";
import { revokeTrustedBrowsers } from "@/server/security/second-factor/trusted-browsers";
import {
  type ForgetBrowsersInput,
  forgetBrowsersSchema,
} from "../schemas/two-factor-device-schemas";

export async function forgetTrustedBrowsers(
  input: ForgetBrowsersInput,
): Promise<ActionResult<null>> {
  const parsed = forgetBrowsersSchema.safeParse(input);
  if (!parsed.success)
    return actionError("VALIDATION", parsed.error.issues[0].message);
  const account = await getPasswordAccount();
  if (!account)
    return actionError("UNAUTHENTICATED", "Tu sesión expiró. Vuelve a entrar.");
  if (!(await account.checkPassword(parsed.data.password)))
    return actionError("VALIDATION", "La contraseña no es correcta.");
  try {
    return await runInTransaction(async (tx) => {
      await revokeTrustedBrowsers(tx, account.userId);
      await recordAudit(tx, {
        actorId: account.userId,
        entity: "auth.user",
        entityId: account.userId,
        action: "OLVIDAR_NAVEGADORES",
      });
      return actionOk(null);
    });
  } catch (error) {
    return toActionError(error, "forgetTrustedBrowsers");
  }
}
