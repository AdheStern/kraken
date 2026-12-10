-- CreateTable
CREATE TABLE "tickets"."proyecto_documentacion" (
    "proyecto_id" UUID NOT NULL,
    "proyecto_documentacion_id" UUID NOT NULL,
    "enlazado_por_id" TEXT NOT NULL,
    "enlazado_en" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "proyecto_documentacion_pkey" PRIMARY KEY ("proyecto_id","proyecto_documentacion_id")
);

-- CreateIndex
CREATE INDEX "proyecto_documentacion_proyecto_documentacion_id_idx" ON "tickets"."proyecto_documentacion"("proyecto_documentacion_id");

-- AddForeignKey
ALTER TABLE "tickets"."proyecto_documentacion" ADD CONSTRAINT "proyecto_documentacion_proyecto_id_fkey" FOREIGN KEY ("proyecto_id") REFERENCES "tickets"."proyecto"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tickets"."proyecto_documentacion" ADD CONSTRAINT "proyecto_documentacion_proyecto_documentacion_id_fkey" FOREIGN KEY ("proyecto_documentacion_id") REFERENCES "doc"."proyecto"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tickets"."proyecto_documentacion" ADD CONSTRAINT "proyecto_documentacion_enlazado_por_id_fkey" FOREIGN KEY ("enlazado_por_id") REFERENCES "core"."usuario_perfil"("usuario_id") ON DELETE RESTRICT ON UPDATE CASCADE;

