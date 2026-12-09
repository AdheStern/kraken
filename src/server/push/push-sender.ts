// src/server/push/push-sender.ts
// Contrato de envío de push (Adapter, AGENTS.md §9 L): Web Push con VAPID en producción, un falso en los tests.

export type PushTarget = { endpoint: string; p256dh: string; auth: string };

export interface PushSender {
  send(target: PushTarget, payload: string): Promise<void>;
}

// POR QUÉ: 404 y 410 significan que el navegador retiró la suscripción; se borra en vez de seguir intentando.
export class PushSendError extends Error {
  constructor(
    message: string,
    readonly isGone: boolean,
  ) {
    super(message);
    this.name = "PushSendError";
  }
}
