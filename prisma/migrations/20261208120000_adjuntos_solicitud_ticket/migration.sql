-- AlterTable
ALTER TABLE "tickets"."adjunto" ADD COLUMN     "solicitud_id" UUID,
ALTER COLUMN "ticket_id" DROP NOT NULL;

-- CreateIndex
CREATE INDEX "adjunto_solicitud_id_idx" ON "tickets"."adjunto"("solicitud_id");

-- AddForeignKey
ALTER TABLE "tickets"."adjunto" ADD CONSTRAINT "adjunto_solicitud_id_fkey" FOREIGN KEY ("solicitud_id") REFERENCES "tickets"."solicitud"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- REGLA: un adjunto es de un ticket, de una solicitud o de ambas cuando el ticket nació de ella (AGENTS.md §2.6).
ALTER TABLE tickets.adjunto
  ADD CONSTRAINT adjunto_duenio_ck CHECK (ticket_id IS NOT NULL OR solicitud_id IS NOT NULL);
