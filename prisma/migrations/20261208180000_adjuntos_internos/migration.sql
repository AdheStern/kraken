-- AlterTable
ALTER TABLE "tickets"."adjunto" ADD COLUMN     "es_publico" BOOLEAN NOT NULL DEFAULT false;


-- POR QUÉ: los adjuntos anteriores ya los veía el cliente; se conservan visibles para no cambiar lo que ya vio.
UPDATE "tickets"."adjunto" SET "es_publico" = true;
