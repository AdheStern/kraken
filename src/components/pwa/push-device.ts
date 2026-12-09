// src/components/pwa/push-device.ts
// Suscripción push de este navegador (Web Push): leerla, crearla con la llave VAPID y olvidarla al cerrar sesión.
// No habla con el servidor; las actions de notificaciones guardan o borran la fila.
"use client";

export function isPushSupported(): boolean {
  return (
    "serviceWorker" in navigator &&
    "PushManager" in window &&
    "Notification" in window
  );
}

// POR QUÉ: getRegistration y no `ready`; en desarrollo no hay service worker y `ready` nunca resolvería.
export async function readPushSubscription(): Promise<PushSubscription | null> {
  if (!isPushSupported()) return null;
  const registration = await navigator.serviceWorker.getRegistration("/");
  return (await registration?.pushManager.getSubscription()) ?? null;
}

export async function createPushSubscription(
  publicKey: string,
): Promise<PushSubscription | null> {
  const registration = await navigator.serviceWorker.getRegistration("/");
  if (!registration) return null;
  return registration.pushManager.subscribe({
    userVisibleOnly: true,
    applicationServerKey: toKeyBytes(publicKey),
  });
}

// REGLA: el equipo puede ser compartido; al cerrar sesión deja de recibir avisos. La fila del servidor se borra
// sola en el siguiente envío, cuando el servicio de push responde que la suscripción ya no existe.
export async function forgetPushOnThisDevice(): Promise<void> {
  try {
    await (await readPushSubscription())?.unsubscribe();
  } catch {
    // LIMITACIÓN: si el navegador no la suelta, cerrar sesión sigue; el envío borrará la fila al recibir 410.
  }
}

function toKeyBytes(base64url: string): Uint8Array<ArrayBuffer> {
  const base64 = base64url.replace(/-/g, "+").replace(/_/g, "/");
  const padded = base64.padEnd(
    base64.length + ((4 - (base64.length % 4)) % 4),
    "=",
  );
  const binary = atob(padded);
  const bytes = new Uint8Array(new ArrayBuffer(binary.length));
  for (let index = 0; index < binary.length; index++)
    bytes[index] = binary.charCodeAt(index);
  return bytes;
}
