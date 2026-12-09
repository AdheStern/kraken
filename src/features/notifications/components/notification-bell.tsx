// src/features/notifications/components/notification-bell.tsx
// Carga la bandeja del usuario para la campana de la barra superior. Va dentro de un <Suspense>.
import { readVapidKeys } from "@/server/push/select-push-sender";
import { requireUser } from "@/server/session";
import { getInbox } from "../queries/get-inbox";
import { NotificationMenu } from "./notification-menu";

export async function NotificationBell() {
  const user = await requireUser();
  // POR QUÉ: la llave pública llega desde el servidor; staging y producción comparten la imagen (§10).
  return (
    <NotificationMenu
      summary={await getInbox(user)}
      pushKey={readVapidKeys()?.publicKey ?? null}
    />
  );
}
