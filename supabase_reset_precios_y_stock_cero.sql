-- =============================================================================
-- RESPALDO Y LIMPIEZA DE PRECIOS Y EXISTENCIAS (STOCK) A CERO
-- Proyecto: FarmaPOS CR (Supabase / PostgreSQL)
-- Fecha: 2026-12-22
-- =============================================================================
-- ¿QUÉ HACE ESTE SCRIPT?
-- 1. Crea una tabla de respaldo (public.productos_backup_precios_stock_20261222).
-- 2. Ejecuta únicamente UPDATE (SIN DELETE ni TRUNCATE) sobre public.productos:
--      - CONSERVA intactos: id, nombre_comercial y metadatos descriptivos.
--      - DEJA EN 0: precio_costo, precio_venta, margen_utilidad, punto_reorden,
--        stock_maximo y el campo stock de cada lote en la columna JSONB lotes.
-- =============================================================================

BEGIN;

-- 1. Respaldo rápido antes de modificar precios y cantidades
CREATE TABLE IF NOT EXISTS public.productos_backup_precios_stock_20261222 AS
SELECT * FROM public.productos;

-- 2. Función reutilizable para poner únicamente precios y cantidades en 0
CREATE OR REPLACE FUNCTION public.reset_precios_y_stock_productos()
RETURNS INTEGER
LANGUAGE plpgsql
AS $$
DECLARE
  v_actualizados INTEGER;
BEGIN
  UPDATE public.productos
  SET
    precio_costo    = 0,
    precio_venta    = 0,
    margen_utilidad = 0,
    punto_reorden   = 0,
    stock_maximo    = 0,
    lotes           = COALESCE(
      (
        SELECT jsonb_agg(jsonb_set(elem, '{stock}', '0'::jsonb, true))
        FROM jsonb_array_elements(COALESCE(lotes, '[]'::jsonb)) AS elem
      ),
      '[]'::jsonb
    ),
    updated_at      = NOW()
  WHERE id IS NOT NULL;

  GET DIAGNOSTICS v_actualizados = ROW_COUNT;
  RETURN v_actualizados;
END;
$$;

-- 3. Ejecutar actualización
SELECT public.reset_precios_y_stock_productos() AS productos_actualizados;

COMMIT;

-- =============================================================================
-- RESTAURACIÓN DESDE BACKUP (Solo si deseas revertir)
-- =============================================================================
/*
BEGIN;
TRUNCATE TABLE public.productos;
INSERT INTO public.productos SELECT * FROM public.productos_backup_precios_stock_20261222;
COMMIT;
*/
