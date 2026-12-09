-- AlterTable
ALTER TABLE "doc"."documento" ADD COLUMN     "ticket_id" UUID;

-- CreateTable
CREATE TABLE "tickets"."ticket_documentacion" (
    "ticket_id" UUID NOT NULL,
    "proyecto_id" UUID NOT NULL,
    "enlazado_por_id" TEXT NOT NULL,
    "enlazado_en" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ticket_documentacion_pkey" PRIMARY KEY ("ticket_id","proyecto_id")
);

-- CreateIndex
CREATE INDEX "ticket_documentacion_proyecto_id_idx" ON "tickets"."ticket_documentacion"("proyecto_id");

-- CreateIndex
CREATE INDEX "documento_ticket_id_idx" ON "doc"."documento"("ticket_id");

-- AddForeignKey
ALTER TABLE "doc"."documento" ADD CONSTRAINT "documento_ticket_id_fkey" FOREIGN KEY ("ticket_id") REFERENCES "tickets"."ticket"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tickets"."ticket_documentacion" ADD CONSTRAINT "ticket_documentacion_ticket_id_fkey" FOREIGN KEY ("ticket_id") REFERENCES "tickets"."ticket"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tickets"."ticket_documentacion" ADD CONSTRAINT "ticket_documentacion_proyecto_id_fkey" FOREIGN KEY ("proyecto_id") REFERENCES "doc"."proyecto"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tickets"."ticket_documentacion" ADD CONSTRAINT "ticket_documentacion_enlazado_por_id_fkey" FOREIGN KEY ("enlazado_por_id") REFERENCES "core"."usuario_perfil"("usuario_id") ON DELETE RESTRICT ON UPDATE CASCADE;

