-- Avisos de garantía por vencer enviados a TI, uno por activo, umbral y fecha de fin (job assets.warranty-notify, AGENTS.md §2.12, §7).
CREATE TABLE "activos"."aviso_garantia" (
    "id" UUID NOT NULL,
    "activo_id" UUID NOT NULL,
    "dias" INTEGER NOT NULL,
    "garantia_hasta" DATE NOT NULL,
    "enviado_en" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "aviso_garantia_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "aviso_garantia_activo_id_dias_garantia_hasta_key" ON "activos"."aviso_garantia"("activo_id", "dias", "garantia_hasta");

-- AddForeignKey
ALTER TABLE "activos"."aviso_garantia" ADD CONSTRAINT "aviso_garantia_activo_id_fkey" FOREIGN KEY ("activo_id") REFERENCES "activos"."activo"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

