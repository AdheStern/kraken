-- CreateTable
CREATE TABLE "auth"."dispositivo_doble_factor" (
    "id" UUID NOT NULL,
    "usuario_id" TEXT NOT NULL,
    "nombre" TEXT NOT NULL,
    "secreto" TEXT NOT NULL,
    "confirmado_en" TIMESTAMPTZ,
    "ultimo_paso" INTEGER,
    "ultimo_uso_en" TIMESTAMPTZ,
    "creado_en" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "dispositivo_doble_factor_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "dispositivo_doble_factor_usuario_id_idx" ON "auth"."dispositivo_doble_factor"("usuario_id");

-- AddForeignKey
ALTER TABLE "auth"."dispositivo_doble_factor" ADD CONSTRAINT "dispositivo_doble_factor_usuario_id_fkey" FOREIGN KEY ("usuario_id") REFERENCES "auth"."user"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- POR QUÉ: la clave que ya registró cada cuenta pasa a ser su primer dispositivo; nadie vuelve a registrarse.
-- Va cifrada igual (misma clave de Better Auth), así que se copia tal cual.
INSERT INTO "auth"."dispositivo_doble_factor" ("id", "usuario_id", "nombre", "secreto", "confirmado_en")
SELECT gen_random_uuid(), "userId", 'Dispositivo principal', "secret", CURRENT_TIMESTAMP
FROM "auth"."two_factor"
WHERE "verified" IS DISTINCT FROM false;
