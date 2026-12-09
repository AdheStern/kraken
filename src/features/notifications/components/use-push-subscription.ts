// src/features/notifications/components/use-push-subscription.ts
// Estado del push en este navegador y las acciones para activarlo o desactivarlo desde la campana.
"use client";

import { useEffect, useState } from "react";
import {
  createPushSubscription,
  isPushSupported,
  readPushSubscription,
} from "@/components/pwa/push-device";
import { isIos } from "@/components/pwa/use-install-prompt";
import { subscribePush } from "../actions/subscribe-push";
import { unsubscribePush } from "../actions/unsubscribe-push";

export type PushState =
  | "loading"
  | "unsupported"
  | "install-first"
  | "denied"
  | "off"
  | "on";

export function usePushSubscription(publicKey: string | null) {
  const [state, setState] = useState<PushState>("loading");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!publicKey) {
      setState("unsupported");
      return;
    }
    // POR QUÉ: un Chromium sin servicio de push rechaza al leer la suscripción; ahí no hay nada que ofrecer.
    readInitialState()
      .then(setState)
      .catch(() => setState("unsupported"));
  }, [publicKey]);

  async function enable() {
    if (!publicKey) return;
    setError(null);
    try {
      await subscribeThisDevice(publicKey);
    } catch {
      setError("El navegador no pudo activar los avisos. Inténtalo de nuevo.");
    }
  }

  async function subscribeThisDevice(key: string) {
    const permission = await Notification.requestPermission();
    if (permission !== "granted")
      return setState(permission === "denied" ? "denied" : "off");
    const subscription = await createPushSubscription(key);
    if (!subscription) return setState("unsupported");
    const { endpoint, keys } = subscription.toJSON();
    const result = await subscribePush({
      endpoint: endpoint ?? "",
      keys: { p256dh: keys?.p256dh ?? "", auth: keys?.auth ?? "" },
    });
    if (result.ok) return setState("on");
    await subscription.unsubscribe();
    setError(result.error.message);
  }

  async function disable() {
    setError(null);
    const subscription = await readPushSubscription();
    if (subscription) {
      await unsubscribePush({ endpoint: subscription.endpoint });
      await subscription.unsubscribe();
    }
    setState("off");
  }

  return { state, error, enable, disable };
}

async function readInitialState(): Promise<PushState> {
  // POR QUÉ: en iPhone y iPad el push existe solo con Kraken instalado en el inicio (iOS 16.4+).
  const standalone = window.matchMedia("(display-mode: standalone)").matches;
  if (isIos() && !standalone) return "install-first";
  if (!isPushSupported()) return "unsupported";
  if (Notification.permission === "denied") return "denied";
  return (await readPushSubscription()) ? "on" : "off";
}
