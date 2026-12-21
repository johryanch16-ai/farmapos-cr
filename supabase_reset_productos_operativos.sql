-- =============================================================================
-- RESPALDO Y LIMPIEZA DE DATOS OPERATIVOS DE PRODUCTOS (SOLO CONSERVA ID Y NOMBRE)
-- Proyecto: FarmaPOS CR (Supabase / PostgreSQL)
-- Fecha: 2026-12-21
-- =============================================================================
-- ¿QUÉ HACE ESTE SCRIPT?
-- 1. Crea una tabla de respaldo completa (public.productos_backup_20261221) antes
--    de modificar cualquier registro.
-- 2. Crea la función reutilizable public.reset_datos_operativos_productos().
-- 3. Ejecuta un UPDATE (SIN DELETE) sobre public.productos conservando intactos:
--      - id (PRIMARY KEY)
--      - nombre_comercial (NOT NULL)
--      - created_at
--    y reiniciando existencias/lotes, precios, costos, impuestos y campos editables
--    con valores seguros (0, '', FALSE, '[]'::jsonb, NULL) para no romper el frontend.
-- =============================================================================

BEGIN;

-- 1. Copia de respaldo completa (Backup) antes de aplicar el cambio
CREATE TABLE IF NOT EXISTS public.productos_backup_20261221 AS
SELECT * FROM public.productos;

-- 2. Función reutilizable de limpieza operativa (sin eliminar filas ni romper IDs)
CREATE OR REPLACE FUNCTION public.reset_datos_operativos_productos()
RETURNS INTEGER
LANGUAGE plpgsql
AS $$
DECLARE
  v_actualizados INTEGER;
BEGIN
  UPDATE public.productos
  SET
    -- Existencias / Stock / Cantidades
    lotes                  = '[]'::jsonb,
    punto_reorden          = 0,
    stock_maximo           = 0,
    unidades_por_caja      = 0,

    -- Precios, costos y márgenes
    precio_costo           = 0,
    precio_venta           = 0,
    margen_utilidad        = 0,

    -- Impuestos
    tarifa_iva             = 0,
    codigo_tarifa_iva      = '',

    -- Otros campos editables ('' en texto para prevenir errores en filtros del frontend)
    codigo_barras          = '',
    codigo_interno         = '',
    codigo_cabys           = '',
    categoria_control      = '',
    principio_activo       = '',
    concentracion          = '',
    forma_farmaceutica     = '',
    unidad_medida          = '',
    registro_sanitario     = '',
    laboratorio            = '',
    ubicacion_anaquel      = '',
    proveedor_id           = NULL,
    proveedor_nombre       = '',
    requiere_receta        = FALSE,
    es_medicamento_oficial = FALSE,
    sustitutos_ids         = '[]'::jsonb,

    updated_at             = NOW()
  WHERE id IS NOT NULL;

  GET DIAGNOSTICS v_actualizados = ROW_COUNT;
  RETURN v_actualizados;
END;
$$;

-- 3. Ejecutar limpieza
SELECT public.reset_datos_operativos_productos() AS productos_reiniciados;

COMMIT;

-- =============================================================================
-- SCRIPT DE RESTAURACIÓN (SOLO SI DESEAS REVERTIR DESDE EL BACKUP)
-- Descomenta y ejecuta este bloque en Supabase SQL Editor para restaurar todo:
-- =============================================================================
/*
BEGIN;
TRUNCATE TABLE public.productos;
INSERT INTO public.productos SELECT * FROM public.productos_backup_20261221;
COMMIT;
*/
