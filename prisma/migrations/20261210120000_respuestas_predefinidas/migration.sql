-- CreateTable
CREATE TABLE "tickets"."respuesta_predefinida" (
    "id" UUID NOT NULL,
    "area_id" UUID NOT NULL,
    "nombre" TEXT NOT NULL,
    "cuerpo" TEXT NOT NULL,
    "es_publica" BOOLEAN NOT NULL DEFAULT false,
    "activa" BOOLEAN NOT NULL DEFAULT true,
    "creado_por_id" TEXT NOT NULL,
    "creado_en" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "actualizado_en" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "respuesta_predefinida_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "respuesta_predefinida_area_id_idx" ON "tickets"."respuesta_predefinida"("area_id");

-- AddForeignKey
ALTER TABLE "tickets"."respuesta_predefinida" ADD CONSTRAINT "respuesta_predefinida_area_id_fkey" FOREIGN KEY ("area_id") REFERENCES "core"."area"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tickets"."respuesta_predefinida" ADD CONSTRAINT "respuesta_predefinida_creado_por_id_fkey" FOREIGN KEY ("creado_por_id") REFERENCES "core"."usuario_perfil"("usuario_id") ON DELETE RESTRICT ON UPDATE CASCADE;

