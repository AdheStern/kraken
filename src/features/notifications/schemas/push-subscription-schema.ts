// src/features/notifications/schemas/push-subscription-schema.ts
// Entrada de subscribePush y unsubscribePush: la suscripción que entrega el navegador (PushSubscription.toJSON()).
import { z } from "zod";

const BASE64URL = /^[A-Za-z0-9_-]+=*$/;

const endpoint = z
  .url({ protocol: /^https$/ })
  .max(2048, "La dirección del servicio de push es demasiado larga.");

export const subscribePushSchema = z.object({
  endpoint,
  keys: z.object({
    p256dh: z.string().min(40).max(200).regex(BASE64URL),
    auth: z.string().min(16).max(64).regex(BASE64URL),
  }),
});

export const unsubscribePushSchema = z.object({ endpoint });

export type SubscribePushInput = z.infer<typeof subscribePushSchema>;
export type UnsubscribePushInput = z.infer<typeof unsubscribePushSchema>;
