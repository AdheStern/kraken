// src/features/notifications/actions/unsubscribe-push.ts
// Deja de enviar push a este navegador; solo borra suscripciones propias.
"use server";

import { type ActionResult, actionError, actionOk } from "@/lib/action-result";
import { toActionError } from "@/server/action-errors";
import { prisma } from "@/server/db";
import { getSessionUser } from "@/server/session";
import {
  type UnsubscribePushInput,
  unsubscribePushSchema,
} from "../schemas/push-subscription-schema";

export async function unsubscribePush(
  input: UnsubscribePushInput,
): Promise<ActionResult<{ removed: number }>> {
  const user = await getSessionUser();
  if (!user)
    return actionError(
      "UNAUTHENTICATED",
      "Tu sesión expiró. Vuelve a iniciar sesión.",
    );
  const parsed = unsubscribePushSchema.safeParse(input);
  if (!parsed.success)
    return actionError(
      "VALIDATION",
      "No pudimos identificar este dispositivo.",
    );
  try {
    const { count } = await prisma.pushSubscription.deleteMany({
      where: { endpoint: parsed.data.endpoint, userId: user.id },
    });
    return actionOk({ removed: count });
  } catch (error) {
    return toActionError(error, "unsubscribePush");
  }
}
