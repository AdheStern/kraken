// src/features/auth/actions/change-own-password.ts
// La cuenta de un cliente cambia su contraseña desde el portal (AGENTS.md §2.11); se audita sin la contraseña.
"use server";

import { headers } from "next/headers";
import { type ActionResult, actionError, actionOk } from "@/lib/action-result";
import { recordAudit } from "@/server/audit/record-audit";
import { auth } from "@/server/auth";
import { changeOwnPassword as change } from "@/server/customer-portal/change-own-password";
import { runUserAction } from "@/server/run-user-action";
import {
  type ChangePasswordInput,
  changePasswordSchema,
} from "../schemas/change-password-schema";

export async function changeOwnPassword(
  input: ChangePasswordInput,
): Promise<ActionResult<null>> {
  const parsed = changePasswordSchema.safeParse(input);
  if (!parsed.success)
    return actionError("VALIDATION", parsed.error.issues[0].message);
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session)
    return actionError("UNAUTHENTICATED", "Tu sesión expiró. Vuelve a entrar.");
  return runUserAction("changeOwnPassword", async (tx, user) => {
    if (!user.customer)
      return actionError(
        "FORBIDDEN",
        "Tu cuenta entra con Microsoft: la contraseña se cambia en Microsoft 365.",
      );
    const result = await change(tx, {
      userId: user.id,
      sessionId: session.session.id,
      currentPassword: parsed.data.currentPassword,
      newPassword: parsed.data.newPassword,
    });
    // REGLA: la contraseña nunca va a la auditoría; solo el resultado (ADR-14). Un intento fallido también queda.
    await recordAudit(tx, {
      actorId: user.id,
      entity: "core.usuario_perfil",
      entityId: user.id,
      action: "CAMBIAR_CONTRASENA",
      after: { result },
    });
    if (result === "ACTUAL_INCORRECTA")
      return actionError("VALIDATION", "La contraseña actual no es correcta.");
    if (result === "SIN_CONTRASENA")
      return actionError("INVALID_STATE", "Tu cuenta no entra con contraseña.");
    return actionOk(null);
  });
}
