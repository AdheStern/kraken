-- prisma/migrations/20261207120000_cv_varios_preventa_postventa/migration.sql
-- Varios preventa y postventa por versión, como los vendedores (AGENTS.md §2.1, decisión 2026-12-07). Las columnas
-- preventa_id y postventa_id quedan para la versión anterior durante el despliegue y se borran en la migración siguiente.
-- DropForeignKey
ALTER TABLE "cv"."version" DROP CONSTRAINT "version_preventa_id_fkey";

-- DropForeignKey
ALTER TABLE "cv"."version" DROP CONSTRAINT "version_postventa_id_fkey";

-- CreateTable
CREATE TABLE "cv"."version_preventa" (
    "version_id" UUID NOT NULL,
    "usuario_id" TEXT NOT NULL,

    CONSTRAINT "version_preventa_pkey" PRIMARY KEY ("version_id","usuario_id")
);

-- CreateTable
CREATE TABLE "cv"."version_postventa" (
    "version_id" UUID NOT NULL,
    "usuario_id" TEXT NOT NULL,

    CONSTRAINT "version_postventa_pkey" PRIMARY KEY ("version_id","usuario_id")
);

-- CreateIndex
CREATE INDEX "version_preventa_usuario_id_idx" ON "cv"."version_preventa"("usuario_id");

-- CreateIndex
CREATE INDEX "version_postventa_usuario_id_idx" ON "cv"."version_postventa"("usuario_id");

-- AddForeignKey
ALTER TABLE "cv"."version_preventa" ADD CONSTRAINT "version_preventa_version_id_fkey" FOREIGN KEY ("version_id") REFERENCES "cv"."version"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cv"."version_preventa" ADD CONSTRAINT "version_preventa_usuario_id_fkey" FOREIGN KEY ("usuario_id") REFERENCES "core"."usuario_perfil"("usuario_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cv"."version_postventa" ADD CONSTRAINT "version_postventa_version_id_fkey" FOREIGN KEY ("version_id") REFERENCES "cv"."version"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cv"."version_postventa" ADD CONSTRAINT "version_postventa_usuario_id_fkey" FOREIGN KEY ("usuario_id") REFERENCES "core"."usuario_perfil"("usuario_id") ON DELETE RESTRICT ON UPDATE CASCADE;


-- POR QUÉ: el preventa y el postventa que ya tenía cada versión pasan a su lista.
INSERT INTO cv.version_preventa (version_id, usuario_id)
SELECT id, preventa_id FROM cv.version WHERE preventa_id IS NOT NULL;
INSERT INTO cv.version_postventa (version_id, usuario_id)
SELECT id, postventa_id FROM cv.version WHERE postventa_id IS NOT NULL;
