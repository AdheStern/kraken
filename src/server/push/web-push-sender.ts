// src/server/push/web-push-sender.ts
// Envía un push con la librería web-push: cifrado aes128gcm (RFC 8291) y firma VAPID (RFC 8292).
import webpush, { WebPushError } from "web-push";
import { PushSendError, type PushSender, type PushTarget } from "./push-sender";

export type VapidKeys = {
  subject: string;
  publicKey: string;
  privateKey: string;
};

// POR QUÉ: un aviso de hace un día ya no sirve en el teléfono; la bandeja lo conserva.
const TTL_SECONDS = 24 * 60 * 60;

export class WebPushSender implements PushSender {
  constructor(private readonly vapid: VapidKeys) {}

  async send(target: PushTarget, payload: string): Promise<void> {
    try {
      await webpush.sendNotification(
        {
          endpoint: target.endpoint,
          keys: { p256dh: target.p256dh, auth: target.auth },
        },
        payload,
        { vapidDetails: this.vapid, TTL: TTL_SECONDS, timeout: 15_000 },
      );
    } catch (error) {
      if (error instanceof WebPushError)
        throw new PushSendError(
          `el servicio de push respondió ${error.statusCode}`,
          error.statusCode === 404 || error.statusCode === 410,
        );
      throw error;
    }
  }
}
