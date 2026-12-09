// src/features/notifications/actions/subscribe-push.ts
// Suscribe este navegador al push de la bandeja (decisión 2026-12-09). El mismo endpoint pasa a quien inició
// sesión: un equipo compartido no sigue avisando a la persona anterior.
"use server";

import { headers } from "next/headers";
import { type ActionResult, actionError, actionOk } from "@/lib/action-result";
import { toActionError } from "@/server/action-errors";
import { prisma } from "@/server/db";
import { toDeviceLabel } from "@/server/push/device-label";
import { readVapidKeys } from "@/server/push/select-push-sender";
import { getSessionUser } from "@/server/session";
import {
  type SubscribePushInput,
  subscribePushSchema,
} from "../schemas/push-subscription-schema";

export async function subscribePush(
  input: SubscribePushInput,
): Promise<ActionResult<null>> {
  const user = await getSessionUser();
  if (!user)
    return actionError(
      "UNAUTHENTICATED",
      "Tu sesión expiró. Vuelve a iniciar sesión.",
    );
  if (!readVapidKeys())
    return actionError(
      "INVALID_STATE",
      "Los avisos en el dispositivo no están habilitados en Kraken. Pide al administrador que los configure.",
    );
  const parsed = subscribePushSchema.safeParse(input);
  if (!parsed.success)
    return actionError(
      "VALIDATION",
      "El navegador entregó una suscripción no válida.",
    );
  try {
    const { endpoint, keys } = parsed.data;
    const label = toDeviceLabel((await headers()).get("user-agent"));
    const data = {
      userId: user.id,
      p256dh: keys.p256dh,
      auth: keys.auth,
      label,
    };
    await prisma.pushSubscription.upsert({
      where: { endpoint },
      create: { endpoint, ...data },
      update: data,
    });
    return actionOk(null);
  } catch (error) {
    return toActionError(error, "subscribePush");
  }
}
