-- prisma/migrations/20261203120000_activos_etiqueta_dima/migration.sql
-- Correlativo único de la etiqueta DIMA-nnnnn (AGENTS.md §2.12, decisión 2026-12-03). activos.numerador queda sin uso.
-- CreateTable
CREATE TABLE "activos"."correlativo_etiqueta" (
    "id" INTEGER NOT NULL DEFAULT 1,
    "ultimo_numero" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "correlativo_etiqueta_pkey" PRIMARY KEY ("id")
);


-- prisma/sql/assets.sql: una sola fila
ALTER TABLE activos.correlativo_etiqueta ADD CONSTRAINT correlativo_etiqueta_unica_ck CHECK (id = 1);
