-- prisma/migrations/20261202120000_cv_ajuste_tc/migration.sql
-- Administración ajusta el TC de costo y el de venta en cualquier estado de la versión, porque factura; queda quién
-- y cuándo (AGENTS.md §2.3, decisión 2026-12-02).
ALTER TABLE "cv"."version" ADD COLUMN "tc_ajustado_en" TIMESTAMPTZ,
ADD COLUMN "tc_ajustado_por_id" TEXT;

ALTER TABLE "cv"."version" ADD CONSTRAINT "version_tc_ajustado_por_id_fkey" FOREIGN KEY ("tc_ajustado_por_id") REFERENCES "core"."usuario_perfil"("usuario_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- prisma/sql/cv.sql: proteger_version admite el TC y su marca de ajuste en cualquier estado
-- REGLA: fuera de BORRADOR solo cambian el estado y sus marcas de tiempo (máquina de estados, AGENTS.md §8), la
-- cabecera, que gerentes y Administración corrigen en cualquier estado (§2.3, decisión 2026-11-03), el TC de costo y
-- el de venta que ajusta Administración con su marca (decisión 2026-12-02) y el precio final que fijan Administración
-- y el GG (decisión 2026-11-19). Montos de las líneas, totales, umbral y número siguen inmutables.
CREATE OR REPLACE FUNCTION cv.proteger_version() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
  c_mutables CONSTANT text[] := ARRAY['estado', 'aprobada_en', 'observada_en', 'reemplazada_en', 'anulada_en', 'actualizado_en',
    'titulo', 'fecha', 'preventa_id', 'postventa_id', 'linea_principal_id', 'tipo_servicio_id', 'nueva_tecnologia',
    'cliente_final_id', 'datos_cliente', 'oc_numero', 'oc_fecha', 'terminos_pago', 'pago_exterior', 'fecha_entrega', 'notas',
    'precio_final_usd', 'precio_final_bs', 'precio_final_base_usd', 'precio_final_motivo', 'precio_final_por_id',
    'precio_final_en', 'tc_costo', 'tc_venta', 'tc_ajustado_en', 'tc_ajustado_por_id'];
BEGIN
  IF OLD.estado = 'BORRADOR' THEN
    RETURN COALESCE(NEW, OLD);
  END IF;
  IF TG_OP = 'DELETE' OR (to_jsonb(NEW) - c_mutables) IS DISTINCT FROM (to_jsonb(OLD) - c_mutables) THEN
    RAISE EXCEPTION 'La versión % está en % y es inmutable', OLD.id, OLD.estado
      USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END $$;
