// src/server/push/select-push-sender.ts
// Lee las llaves VAPID del entorno. Sin ellas no hay push: la campana no lo ofrece y push.dispatch no envía.
import type { PushSender } from "./push-sender";
import { type VapidKeys, WebPushSender } from "./web-push-sender";

type Env = Record<string, string | undefined>;

export function readVapidKeys(env: Env = process.env): VapidKeys | null {
  const { VAPID_SUBJECT, VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY } = env;
  if (!VAPID_SUBJECT || !VAPID_PUBLIC_KEY || !VAPID_PRIVATE_KEY) return null;
  return {
    subject: VAPID_SUBJECT,
    publicKey: VAPID_PUBLIC_KEY,
    privateKey: VAPID_PRIVATE_KEY,
  };
}

export function selectPushSender(env: Env = process.env): PushSender | null {
  const keys = readVapidKeys(env);
  return keys ? new WebPushSender(keys) : null;
}
