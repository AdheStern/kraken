-- CreateTable
CREATE TABLE "tickets"."plantilla" (
    "id" UUID NOT NULL,
    "area_id" UUID NOT NULL,
    "nombre" TEXT NOT NULL,
    "titulo" TEXT NOT NULL,
    "descripcion" TEXT,
    "prioridad" "tickets"."TicketPriority" NOT NULL,
    "activa" BOOLEAN NOT NULL DEFAULT true,
    "creado_por_id" TEXT NOT NULL,
    "creado_en" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "actualizado_en" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "plantilla_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "tickets"."plantilla_subtarea" (
    "id" UUID NOT NULL,
    "plantilla_id" UUID NOT NULL,
    "orden" INTEGER NOT NULL,
    "titulo" TEXT NOT NULL,

    CONSTRAINT "plantilla_subtarea_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "plantilla_area_id_idx" ON "tickets"."plantilla"("area_id");

-- CreateIndex
CREATE UNIQUE INDEX "plantilla_subtarea_plantilla_id_orden_key" ON "tickets"."plantilla_subtarea"("plantilla_id", "orden");

-- AddForeignKey
ALTER TABLE "tickets"."plantilla" ADD CONSTRAINT "plantilla_area_id_fkey" FOREIGN KEY ("area_id") REFERENCES "core"."area"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tickets"."plantilla" ADD CONSTRAINT "plantilla_creado_por_id_fkey" FOREIGN KEY ("creado_por_id") REFERENCES "core"."usuario_perfil"("usuario_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tickets"."plantilla_subtarea" ADD CONSTRAINT "plantilla_subtarea_plantilla_id_fkey" FOREIGN KEY ("plantilla_id") REFERENCES "tickets"."plantilla"("id") ON DELETE CASCADE ON UPDATE CASCADE;

