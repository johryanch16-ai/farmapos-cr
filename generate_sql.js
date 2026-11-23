import fs from 'fs';
import {
  PRODUCTOS_DB,
  CLIENTES_DB,
  PROVEEDORES_DB,
  VENTAS_HISTORIAL_DB,
  LIBRO_PSICOTROPICOS_DB,
  TIPO_CAMBIO_BCCR,
  SUCURSAL_INFO
} from './src/data.js';

function escapeSql(val) {
  if (val === null || val === undefined) return 'NULL';
  if (typeof val === 'boolean') return val ? 'TRUE' : 'FALSE';
  if (typeof val === 'number') return String(val);
  if (typeof val === 'object') return `'${JSON.stringify(val).replace(/'/g, "''")}'::jsonb`;
  return `'${String(val).replace(/'/g, "''")}'`;
}

let sql = `-- =============================================================================
-- ESQUEMA COMPLETO Y DATOS INICIALES PARA FARMAPOS CR EN SUPABASE
-- =============================================================================
-- Instrucciones:
-- 1. Inicia sesión en tu proyecto de Supabase (https://supabase.com).
-- 2. Ve a la sección 'SQL Editor' en el menú lateral izquierdo.
-- 3. Crea una 'New query', pega todo este contenido y presiona 'Run' (Ctrl+Enter).
-- =============================================================================

-- Habilitar extensión UUID por si se requiere
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- -----------------------------------------------------------------------------
-- 1. TABLA: configuracion
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS configuracion (
  id TEXT PRIMARY KEY,
  valor JSONB NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- -----------------------------------------------------------------------------
-- 2. TABLA: proveedores
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS proveedores (
  id TEXT PRIMARY KEY,
  cedula_juridica TEXT,
  nombre_comercial TEXT NOT NULL,
  contacto_agente TEXT,
  telefono TEXT,
  email TEXT,
  plazo_credito_dias INT DEFAULT 30,
  categoria TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- -----------------------------------------------------------------------------
-- 3. TABLA: productos
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS productos (
  id TEXT PRIMARY KEY,
  codigo_barras TEXT,
  codigo_interno TEXT,
  nombre_comercial TEXT NOT NULL,
  principio_activo TEXT,
  concentracion TEXT,
  forma_farmaceutica TEXT,
  unidad_medida TEXT DEFAULT 'Unid',
  unidades_por_caja INT DEFAULT 1,
  registro_sanitario TEXT,
  laboratorio TEXT,
  proveedor_id TEXT,
  proveedor_nombre TEXT,
  codigo_cabys TEXT,
  categoria_control TEXT,
  ubicacion_anaquel TEXT,
  requiere_receta BOOLEAN DEFAULT FALSE,
  tarifa_iva NUMERIC(5,2) DEFAULT 2.00,
  codigo_tarifa_iva TEXT DEFAULT '03',
  es_medicamento_oficial BOOLEAN DEFAULT TRUE,
  precio_costo NUMERIC(12,2) DEFAULT 0,
  margen_utilidad NUMERIC(5,2) DEFAULT 30.00,
  precio_venta NUMERIC(12,2) DEFAULT 0,
  punto_reorden INT DEFAULT 10,
  stock_maximo INT DEFAULT 50,
  lotes JSONB DEFAULT '[]'::jsonb,
  sustitutos_ids JSONB DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- -----------------------------------------------------------------------------
-- 4. TABLA: clientes
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS clientes (
  id TEXT PRIMARY KEY,
  tipo_id TEXT DEFAULT '01',
  identificacion TEXT NOT NULL,
  nombre TEXT NOT NULL,
  nombre_comercial TEXT,
  email TEXT,
  email_copia TEXT,
  codigo_pais_tel TEXT DEFAULT '506',
  telefono TEXT,
  provincia_cod TEXT DEFAULT '1',
  provincia TEXT DEFAULT 'San José',
  canton_cod TEXT DEFAULT '01',
  canton TEXT DEFAULT 'San José',
  distrito TEXT,
  barrio TEXT,
  otras_senas TEXT,
  actividad_economica TEXT,
  actividad_descripcion TEXT,
  condicion_venta TEXT DEFAULT '01',
  plazo_credito_dias INT DEFAULT 0,
  medio_pago_pref TEXT DEFAULT '01',
  requiere_factura_electronica BOOLEAN DEFAULT TRUE,
  posee_exoneracion BOOLEAN DEFAULT FALSE,
  es_cronico BOOLEAN DEFAULT FALSE,
  diagnostico_cronico TEXT,
  convenio TEXT,
  convenio_descuento NUMERIC(5,2) DEFAULT 0,
  puntos INT DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- -----------------------------------------------------------------------------
-- 5. TABLA: ventas
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS ventas (
  id TEXT PRIMARY KEY,
  fecha TEXT NOT NULL,
  consecutivo TEXT NOT NULL,
  clave TEXT,
  tipo_doc TEXT DEFAULT '04',
  cliente_nombre TEXT,
  cliente_id TEXT,
  metodo_pago TEXT DEFAULT '01',
  estado TEXT DEFAULT 'EMITIDA',
  subtotal NUMERIC(12,2) DEFAULT 0,
  descuento NUMERIC(12,2) DEFAULT 0,
  iva_total NUMERIC(12,2) DEFAULT 0,
  total_cobrado NUMERIC(12,2) DEFAULT 0,
  costo_total NUMERIC(12,2) DEFAULT 0,
  ganancia_neta NUMERIC(12,2) DEFAULT 0,
  items JSONB DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- -----------------------------------------------------------------------------
-- 6. TABLA: libro_psicotropicos
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS libro_psicotropicos (
  id TEXT PRIMARY KEY,
  fecha TEXT NOT NULL,
  producto TEXT NOT NULL,
  lote TEXT,
  tipo TEXT NOT NULL,
  receta_no TEXT,
  medico TEXT,
  paciente TEXT,
  cantidad INT DEFAULT 0,
  saldo INT DEFAULT 0,
  comprobante TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- -----------------------------------------------------------------------------
-- SEGURIDAD RLS (Row Level Security): Permitir lectura y escritura completa
-- -----------------------------------------------------------------------------
ALTER TABLE configuracion ENABLE ROW LEVEL SECURITY;
ALTER TABLE proveedores ENABLE ROW LEVEL SECURITY;
ALTER TABLE productos ENABLE ROW LEVEL SECURITY;
ALTER TABLE clientes ENABLE ROW LEVEL SECURITY;
ALTER TABLE ventas ENABLE ROW LEVEL SECURITY;
ALTER TABLE libro_psicotropicos ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Acceso total configuracion" ON configuracion;
CREATE POLICY "Acceso total configuracion" ON configuracion FOR ALL USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Acceso total proveedores" ON proveedores;
CREATE POLICY "Acceso total proveedores" ON proveedores FOR ALL USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Acceso total productos" ON productos;
CREATE POLICY "Acceso total productos" ON productos FOR ALL USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Acceso total clientes" ON clientes;
CREATE POLICY "Acceso total clientes" ON clientes FOR ALL USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Acceso total ventas" ON ventas;
CREATE POLICY "Acceso total ventas" ON ventas FOR ALL USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Acceso total libro_psicotropicos" ON libro_psicotropicos;
CREATE POLICY "Acceso total libro_psicotropicos" ON libro_psicotropicos FOR ALL USING (true) WITH CHECK (true);

-- -----------------------------------------------------------------------------
-- CARGA DE DATOS INICIALES (SEMILLA)
-- -----------------------------------------------------------------------------
`;

// Configuracion inicial
sql += `INSERT INTO configuracion (id, valor) VALUES 
('consecutivo', '{"actual": 105}'::jsonb),
('tipo_cambio', '${JSON.stringify(TIPO_CAMBIO_BCCR)}'::jsonb),
('sucursal', '${JSON.stringify(SUCURSAL_INFO).replace(/'/g, "''")}'::jsonb)
ON CONFLICT (id) DO NOTHING;\n\n`;

// Proveedores
sql += '-- Inserción de Proveedores\n';
PROVEEDORES_DB.forEach(p => {
  sql += `INSERT INTO proveedores (id, cedula_juridica, nombre_comercial, contacto_agente, telefono, email, plazo_credito_dias, categoria)
VALUES (${escapeSql(p.id)}, ${escapeSql(p.cedula_juridica)}, ${escapeSql(p.nombre_comercial)}, ${escapeSql(p.contacto_agente)}, ${escapeSql(p.telefono)}, ${escapeSql(p.email)}, ${p.plazo_credito_dias}, ${escapeSql(p.categoria)})
ON CONFLICT (id) DO NOTHING;\n`;
});
sql += '\n';

// Productos
sql += '-- Inserción de Productos\n';
PRODUCTOS_DB.forEach(p => {
  sql += `INSERT INTO productos (id, codigo_barras, codigo_interno, nombre_comercial, principio_activo, concentracion, forma_farmaceutica, unidad_medida, unidades_por_caja, registro_sanitario, laboratorio, proveedor_id, proveedor_nombre, codigo_cabys, categoria_control, ubicacion_anaquel, requiere_receta, tarifa_iva, codigo_tarifa_iva, es_medicamento_oficial, precio_costo, margen_utilidad, precio_venta, punto_reorden, stock_maximo, lotes, sustitutos_ids)
VALUES (${escapeSql(p.id)}, ${escapeSql(p.codigo_barras)}, ${escapeSql(p.codigo_interno)}, ${escapeSql(p.nombre_comercial)}, ${escapeSql(p.principio_activo)}, ${escapeSql(p.concentracion)}, ${escapeSql(p.forma_farmaceutica)}, ${escapeSql(p.unidad_medida)}, ${p.unidades_por_caja}, ${escapeSql(p.registro_sanitario)}, ${escapeSql(p.laboratorio)}, ${escapeSql(p.proveedor_id)}, ${escapeSql(p.proveedor_nombre)}, ${escapeSql(p.codigo_cabys)}, ${escapeSql(p.categoria_control)}, ${escapeSql(p.ubicacion_anaquel)}, ${p.requiere_receta}, ${p.tarifa_iva}, ${escapeSql(p.codigo_tarifa_iva)}, ${p.es_medicamento_oficial}, ${p.precio_costo}, ${p.margen_utilidad}, ${p.precio_venta}, ${p.punto_reorden}, ${p.stock_maximo}, ${escapeSql(p.lotes)}, ${escapeSql(p.sustitutos_ids)})
ON CONFLICT (id) DO NOTHING;\n`;
});
sql += '\n';

// Clientes
sql += '-- Inserción de Clientes\n';
CLIENTES_DB.forEach(c => {
  sql += `INSERT INTO clientes (id, tipo_id, identificacion, nombre, nombre_comercial, email, email_copia, codigo_pais_tel, telefono, provincia_cod, provincia, canton_cod, canton, distrito, barrio, otras_senas, actividad_economica, actividad_descripcion, condicion_venta, plazo_credito_dias, medio_pago_pref, requiere_factura_electronica, posee_exoneracion, es_cronico, diagnostico_cronico, convenio, convenio_descuento, puntos)
VALUES (${escapeSql(c.id)}, ${escapeSql(c.tipo_id)}, ${escapeSql(c.identificacion)}, ${escapeSql(c.nombre)}, ${escapeSql(c.nombre_comercial)}, ${escapeSql(c.email)}, ${escapeSql(c.email_copia)}, ${escapeSql(c.codigo_pais_tel)}, ${escapeSql(c.telefono)}, ${escapeSql(c.provincia_cod)}, ${escapeSql(c.provincia)}, ${escapeSql(c.canton_cod)}, ${escapeSql(c.canton)}, ${escapeSql(c.distrito)}, ${escapeSql(c.barrio)}, ${escapeSql(c.otras_senas)}, ${escapeSql(c.actividad_economica)}, ${escapeSql(c.actividad_descripcion)}, ${escapeSql(c.condicion_venta)}, ${c.plazo_credito_dias}, ${escapeSql(c.medio_pago_pref)}, ${c.requiere_factura_electronica}, ${c.posee_exoneracion}, ${c.es_cronico}, ${escapeSql(c.diagnostico_cronico)}, ${escapeSql(c.convenio)}, ${c.convenio_descuento}, ${c.puntos})
ON CONFLICT (id) DO NOTHING;\n`;
});
sql += '\n';

// Ventas iniciales
sql += '-- Inserción de Historial de Ventas\n';
VENTAS_HISTORIAL_DB.forEach(v => {
  sql += `INSERT INTO ventas (id, fecha, consecutivo, clave, tipo_doc, cliente_nombre, cliente_id, metodo_pago, estado, subtotal, descuento, iva_total, total_cobrado, costo_total, ganancia_neta, items)
VALUES (${escapeSql(v.id)}, ${escapeSql(v.fecha)}, ${escapeSql(v.consecutivo)}, ${escapeSql(v.clave)}, ${escapeSql(v.tipo_doc)}, ${escapeSql(v.cliente_nombre)}, ${escapeSql(v.cliente_id)}, ${escapeSql(v.metodo_pago)}, ${escapeSql(v.estado)}, ${v.subtotal}, ${v.descuento}, ${v.iva_total}, ${v.total_cobrado}, ${v.costo_total}, ${v.ganancia_neta}, ${escapeSql(v.items)})
ON CONFLICT (id) DO NOTHING;\n`;
});
sql += '\n';

// Libro Psicotropicos
sql += '-- Inserción de Libro de Psicotrópicos\n';
LIBRO_PSICOTROPICOS_DB.forEach(lp => {
  sql += `INSERT INTO libro_psicotropicos (id, fecha, producto, lote, tipo, receta_no, medico, paciente, cantidad, saldo, comprobante)
VALUES (${escapeSql(lp.id)}, ${escapeSql(lp.fecha)}, ${escapeSql(lp.producto)}, ${escapeSql(lp.lote)}, ${escapeSql(lp.tipo)}, ${escapeSql(lp.receta_no)}, ${escapeSql(lp.medico)}, ${escapeSql(lp.paciente)}, ${lp.cantidad}, ${lp.saldo}, ${escapeSql(lp.comprobante)})
ON CONFLICT (id) DO NOTHING;\n`;
});

fs.writeFileSync('supabase_setup.sql', sql, 'utf8');
console.log('supabase_setup.sql generado correctamente!');
