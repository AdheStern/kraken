-- AlterTable
ALTER TABLE "notif"."bandeja" ADD COLUMN     "push_pendiente" BOOLEAN NOT NULL DEFAULT false;

-- CreateTable
CREATE TABLE "notif"."suscripcion_push" (
    "id" UUID NOT NULL,
    "usuario_id" TEXT NOT NULL,
    "endpoint" TEXT NOT NULL,
    "p256dh" TEXT NOT NULL,
    "auth" TEXT NOT NULL,
    "etiqueta" TEXT,
    "creado_en" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "ultimo_envio_en" TIMESTAMPTZ,

    CONSTRAINT "suscripcion_push_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "suscripcion_push_endpoint_key" ON "notif"."suscripcion_push"("endpoint");

-- CreateIndex
CREATE INDEX "suscripcion_push_usuario_id_idx" ON "notif"."suscripcion_push"("usuario_id");

-- CreateIndex
CREATE INDEX "bandeja_push_pendiente_idx" ON "notif"."bandeja"("creado_en") WHERE (push_pendiente);

-- AddForeignKey
ALTER TABLE "notif"."suscripcion_push" ADD CONSTRAINT "suscripcion_push_usuario_id_fkey" FOREIGN KEY ("usuario_id") REFERENCES "core"."usuario_perfil"("usuario_id") ON DELETE CASCADE ON UPDATE CASCADE;

