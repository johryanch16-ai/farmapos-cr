-- =============================================================================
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
INSERT INTO configuracion (id, valor) VALUES 
('consecutivo', '{"actual": 105}'::jsonb),
('tipo_cambio', '{"venta":518.5,"compra":512,"fecha":"2026-11-01"}'::jsonb),
('sucursal', '{"nombre":"Farmacia FarmaVida","sucursal":"Sucursal #01 - San Rafael de Escazú","cedula_juridica":"3-101-789456","actividad_economica":"477201","telefono":"+506 2289-4000","correo":"facturacion@farmavidacr.com","direccion":"Centro Comercial Plaza Los Laureles, Local 4, San José, Costa Rica","regente_sanitario":"Dra. Mariana Rojas V. (Col. Médicos/Farmacéuticos #4512)","terminal_caja":"CAJA-01"}'::jsonb)
ON CONFLICT (id) DO NOTHING;

-- Inserción de Proveedores
INSERT INTO proveedores (id, cedula_juridica, nombre_comercial, contacto_agente, telefono, email, plazo_credito_dias, categoria)
VALUES ('prov-001', '3-101-012458', 'CEFA Central Farmacéutica S.A.', 'Lic. Esteban Madrigal', '2210-8000', 'pedidos@cefa.co.cr', 30, 'Droguería Mayorista')
ON CONFLICT (id) DO NOTHING;
INSERT INTO proveedores (id, cedula_juridica, nombre_comercial, contacto_agente, telefono, email, plazo_credito_dias, categoria)
VALUES ('prov-002', '3-101-088921', 'Cuestamoras Salud / FarmaCentro', 'Ing. Valeria Jiménez', '2209-4500', 'facturacion@cuestamoras.com', 45, 'Distribuidor Farmacéutico')
ON CONFLICT (id) DO NOTHING;
INSERT INTO proveedores (id, cedula_juridica, nombre_comercial, contacto_agente, telefono, email, plazo_credito_dias, categoria)
VALUES ('prov-003', '3-101-005412', 'Laboratorios Gutis S.A.', 'Dr. Mauricio Arias', '2246-7000', 'ventas@gutis.com', 30, 'Laboratorio Nacional')
ON CONFLICT (id) DO NOTHING;
INSERT INTO proveedores (id, cedula_juridica, nombre_comercial, contacto_agente, telefono, email, plazo_credito_dias, categoria)
VALUES ('prov-004', '3-101-112398', 'Calox de Costa Rica S.A.', 'Licda. Paola Solís', '2290-1200', 'cobros@calox.com', 30, 'Laboratorio Genéricos')
ON CONFLICT (id) DO NOTHING;
INSERT INTO proveedores (id, cedula_juridica, nombre_comercial, contacto_agente, telefono, email, plazo_credito_dias, categoria)
VALUES ('prov-005', '3-101-334910', 'Distribuidora Dermocosmética L''Oréal CR', 'Andrea Chavarría', '2201-6600', 'ordenes@loreal-cr.com', 15, 'Dermocosmética & Cuidado')
ON CONFLICT (id) DO NOTHING;

-- Inserción de Productos
INSERT INTO productos (id, codigo_barras, codigo_interno, nombre_comercial, principio_activo, concentracion, forma_farmaceutica, unidad_medida, unidades_por_caja, registro_sanitario, laboratorio, proveedor_id, proveedor_nombre, codigo_cabys, categoria_control, ubicacion_anaquel, requiere_receta, tarifa_iva, codigo_tarifa_iva, es_medicamento_oficial, precio_costo, margen_utilidad, precio_venta, punto_reorden, stock_maximo, lotes, sustitutos_ids)
VALUES ('prod-001', '7441001201014', 'MED-001', 'Amoxidal Duo', 'Amoxicilina + Ácido Clavulánico', '875/125 mg', 'Comprimidos recubiertos (Caja x 14)', 'Unid', 14, 'M-CR-21-00412', 'Roemmers', 'prov-001', 'CEFA Central Farmacéutica S.A.', '3526001019900', 'RECETA_MEDICA', 'Gaveta B-12 (Antibióticos)', true, 2, '03', true, 8200, 39.63, 11450, 15, 60, '[{"id":"lot-101","numero_lote":"L-2024-08A","fecha_vencimiento":"2026-12-05","stock":12,"dias_para_vencer":34,"semaforo":"AMARILLO"},{"id":"lot-102","numero_lote":"L-2025-02C","fecha_vencimiento":"2027-05-15","stock":35,"dias_para_vencer":195,"semaforo":"VERDE"}]'::jsonb, '["prod-002","prod-003"]'::jsonb)
ON CONFLICT (id) DO NOTHING;
INSERT INTO productos (id, codigo_barras, codigo_interno, nombre_comercial, principio_activo, concentracion, forma_farmaceutica, unidad_medida, unidades_por_caja, registro_sanitario, laboratorio, proveedor_id, proveedor_nombre, codigo_cabys, categoria_control, ubicacion_anaquel, requiere_receta, tarifa_iva, codigo_tarifa_iva, es_medicamento_oficial, precio_costo, margen_utilidad, precio_venta, punto_reorden, stock_maximo, lotes, sustitutos_ids)
VALUES ('prod-002', '7441001201021', 'MED-002', 'Clavumox Genérico', 'Amoxicilina + Ácido Clavulánico', '875/125 mg', 'Tabletas (Caja x 14)', 'Unid', 14, 'M-CR-19-00891', 'Laboratorios Stein', 'prov-002', 'Cuestamoras Salud / FarmaCentro', '3526001019900', 'RECETA_MEDICA', 'Gaveta B-14 (Genéricos)', true, 2, '03', true, 5100, 53.92, 7850, 15, 50, '[{"id":"lot-103","numero_lote":"L-STEIN-99","fecha_vencimiento":"2027-04-30","stock":8,"dias_para_vencer":180,"semaforo":"VERDE"}]'::jsonb, '["prod-001"]'::jsonb)
ON CONFLICT (id) DO NOTHING;
INSERT INTO productos (id, codigo_barras, codigo_interno, nombre_comercial, principio_activo, concentracion, forma_farmaceutica, unidad_medida, unidades_por_caja, registro_sanitario, laboratorio, proveedor_id, proveedor_nombre, codigo_cabys, categoria_control, ubicacion_anaquel, requiere_receta, tarifa_iva, codigo_tarifa_iva, es_medicamento_oficial, precio_costo, margen_utilidad, precio_venta, punto_reorden, stock_maximo, lotes, sustitutos_ids)
VALUES ('prod-003', '7441001201038', 'MED-003', 'Augmentin BID', 'Amoxicilina + Ácido Clavulánico', '875/125 mg', 'Comprimidos (Caja x 14)', 'Unid', 14, 'M-CR-18-00102', 'GSK (GlaxoSmithKline)', 'prov-002', 'Cuestamoras Salud / FarmaCentro', '3526001019900', 'RECETA_MEDICA', 'Gaveta B-10 (Innovadores)', true, 2, '03', true, 12500, 35.2, 16900, 10, 30, '[{"id":"lot-104","numero_lote":"L-GSK-001","fecha_vencimiento":"2027-08-10","stock":15,"dias_para_vencer":282,"semaforo":"VERDE"}]'::jsonb, '["prod-001","prod-002"]'::jsonb)
ON CONFLICT (id) DO NOTHING;
INSERT INTO productos (id, codigo_barras, codigo_interno, nombre_comercial, principio_activo, concentracion, forma_farmaceutica, unidad_medida, unidades_por_caja, registro_sanitario, laboratorio, proveedor_id, proveedor_nombre, codigo_cabys, categoria_control, ubicacion_anaquel, requiere_receta, tarifa_iva, codigo_tarifa_iva, es_medicamento_oficial, precio_costo, margen_utilidad, precio_venta, punto_reorden, stock_maximo, lotes, sustitutos_ids)
VALUES ('prod-004', '7702057000102', 'MED-004', 'Rivotril', 'Clonazepam', '2.0 mg', 'Comprimidos (Caja x 30)', 'Unid', 30, 'PS-CR-20-00045', 'Roche', 'prov-001', 'CEFA Central Farmacéutica S.A.', '3526002010400', 'PSICOTROPICO_LISTA_2', 'Caja Fuerte #1 (Controlados Regente)', true, 2, '03', true, 9800, 44.9, 14200, 10, 40, '[{"id":"lot-105","numero_lote":"L-ROCHE-741","fecha_vencimiento":"2026-12-15","stock":6,"dias_para_vencer":44,"semaforo":"AMARILLO"}]'::jsonb, '["prod-005"]'::jsonb)
ON CONFLICT (id) DO NOTHING;
INSERT INTO productos (id, codigo_barras, codigo_interno, nombre_comercial, principio_activo, concentracion, forma_farmaceutica, unidad_medida, unidades_por_caja, registro_sanitario, laboratorio, proveedor_id, proveedor_nombre, codigo_cabys, categoria_control, ubicacion_anaquel, requiere_receta, tarifa_iva, codigo_tarifa_iva, es_medicamento_oficial, precio_costo, margen_utilidad, precio_venta, punto_reorden, stock_maximo, lotes, sustitutos_ids)
VALUES ('prod-005', '7441001201052', 'MED-005', 'Clonazepam Calox', 'Clonazepam', '2.0 mg', 'Tabletas (Caja x 30)', 'Unid', 30, 'PS-CR-22-00119', 'Calox Costa Rica', 'prov-004', 'Calox de Costa Rica S.A.', '3526002010400', 'PSICOTROPICO_LISTA_2', 'Caja Fuerte #1 (Controlados Regente)', true, 2, '03', true, 5400, 57.41, 8500, 8, 35, '[{"id":"lot-107","numero_lote":"L-CALOX-512","fecha_vencimiento":"2027-04-10","stock":19,"dias_para_vencer":160,"semaforo":"VERDE"}]'::jsonb, '["prod-004"]'::jsonb)
ON CONFLICT (id) DO NOTHING;
INSERT INTO productos (id, codigo_barras, codigo_interno, nombre_comercial, principio_activo, concentracion, forma_farmaceutica, unidad_medida, unidades_por_caja, registro_sanitario, laboratorio, proveedor_id, proveedor_nombre, codigo_cabys, categoria_control, ubicacion_anaquel, requiere_receta, tarifa_iva, codigo_tarifa_iva, es_medicamento_oficial, precio_costo, margen_utilidad, precio_venta, punto_reorden, stock_maximo, lotes, sustitutos_ids)
VALUES ('prod-006', '7702057000201', 'MED-006', 'Motrin / Advil Max', 'Ibuprofeno', '600 mg', 'Cápsulas blandas de gelatina (Caja x 20)', 'Unid', 20, 'M-CR-17-00511', 'Pfizer', 'prov-001', 'CEFA Central Farmacéutica S.A.', '3526003010100', 'LIBRE_VENTA', 'Estante Analgésicos A-03', false, 2, '03', true, 3800, 56.58, 5950, 20, 80, '[{"id":"lot-108","numero_lote":"L-PFZ-2025","fecha_vencimiento":"2027-11-18","stock":11,"dias_para_vencer":382,"semaforo":"VERDE"}]'::jsonb, '["prod-007"]'::jsonb)
ON CONFLICT (id) DO NOTHING;
INSERT INTO productos (id, codigo_barras, codigo_interno, nombre_comercial, principio_activo, concentracion, forma_farmaceutica, unidad_medida, unidades_por_caja, registro_sanitario, laboratorio, proveedor_id, proveedor_nombre, codigo_cabys, categoria_control, ubicacion_anaquel, requiere_receta, tarifa_iva, codigo_tarifa_iva, es_medicamento_oficial, precio_costo, margen_utilidad, precio_venta, punto_reorden, stock_maximo, lotes, sustitutos_ids)
VALUES ('prod-007', '7441001201076', 'MED-007', 'Ibuprofeno Gutis', 'Ibuprofeno', '600 mg', 'Tabletas recubiertas (Caja x 20)', 'Unid', 20, 'M-CR-20-00330', 'Gutis Costa Rica', 'prov-003', 'Laboratorios Gutis S.A.', '3526003010100', 'LIBRE_VENTA', 'Estante Analgésicos A-05', false, 2, '03', true, 2100, 61.9, 3400, 25, 100, '[{"id":"lot-110","numero_lote":"L-GUTIS-77","fecha_vencimiento":"2027-06-25","stock":60,"dias_para_vencer":236,"semaforo":"VERDE"}]'::jsonb, '["prod-006"]'::jsonb)
ON CONFLICT (id) DO NOTHING;
INSERT INTO productos (id, codigo_barras, codigo_interno, nombre_comercial, principio_activo, concentracion, forma_farmaceutica, unidad_medida, unidades_por_caja, registro_sanitario, laboratorio, proveedor_id, proveedor_nombre, codigo_cabys, categoria_control, ubicacion_anaquel, requiere_receta, tarifa_iva, codigo_tarifa_iva, es_medicamento_oficial, precio_costo, margen_utilidad, precio_venta, punto_reorden, stock_maximo, lotes, sustitutos_ids)
VALUES ('prod-008', '7501001155412', 'MISC-008', 'Bloqueador Solar Anthelios FPS 50+', 'Mexoryl XL + Agua Termal', '50 ml Fluid Ultra Light', 'Fluido protector dérmico', 'Unid', 1, 'C-CR-23-01920', 'La Roche-Posay / L''Oréal', 'prov-005', 'Distribuidora Dermocosmética L''Oréal CR', '3532001010100', 'LIBRE_VENTA', 'Dermocosmética Vitrina Central', false, 13, '08', false, 16500, 44.24, 23800, 8, 25, '[{"id":"lot-111","numero_lote":"L-LRP-800","fecha_vencimiento":"2027-12-31","stock":4,"dias_para_vencer":425,"semaforo":"VERDE"}]'::jsonb, '[]'::jsonb)
ON CONFLICT (id) DO NOTHING;
INSERT INTO productos (id, codigo_barras, codigo_interno, nombre_comercial, principio_activo, concentracion, forma_farmaceutica, unidad_medida, unidades_por_caja, registro_sanitario, laboratorio, proveedor_id, proveedor_nombre, codigo_cabys, categoria_control, ubicacion_anaquel, requiere_receta, tarifa_iva, codigo_tarifa_iva, es_medicamento_oficial, precio_costo, margen_utilidad, precio_venta, punto_reorden, stock_maximo, lotes, sustitutos_ids)
VALUES ('prod-009', '7702057000996', 'MED-009', 'Glucophage XR', 'Metformina Clorhidrato', '850 mg', 'Tabletas de liberación prolongada (Caja x 30)', 'Unid', 30, 'M-CR-19-00774', 'Merck Serono', 'prov-002', 'Cuestamoras Salud / FarmaCentro', '3526004010200', 'RECETA_MEDICA', 'Estante Hipoglucemiantes C-01', true, 2, '03', true, 7900, 41.77, 11200, 12, 45, '[{"id":"lot-112","numero_lote":"L-MERCK-92","fecha_vencimiento":"2027-03-15","stock":22,"dias_para_vencer":134,"semaforo":"VERDE"}]'::jsonb, '[]'::jsonb)
ON CONFLICT (id) DO NOTHING;
INSERT INTO productos (id, codigo_barras, codigo_interno, nombre_comercial, principio_activo, concentracion, forma_farmaceutica, unidad_medida, unidades_por_caja, registro_sanitario, laboratorio, proveedor_id, proveedor_nombre, codigo_cabys, categoria_control, ubicacion_anaquel, requiere_receta, tarifa_iva, codigo_tarifa_iva, es_medicamento_oficial, precio_costo, margen_utilidad, precio_venta, punto_reorden, stock_maximo, lotes, sustitutos_ids)
VALUES ('prod-010', '7441001201106', 'MED-010', 'Panadol Ultra', 'Paracetamol + Cafeína', '500/65 mg', 'Tabletas (Caja x 24)', 'Unid', 24, 'M-CR-16-00210', 'Haleon / GSK', 'prov-001', 'CEFA Central Farmacéutica S.A.', '3526003010200', 'LIBRE_VENTA', 'Mostrador OTC - Caja Rápida', false, 2, '03', true, 2800, 50, 4200, 30, 120, '[{"id":"lot-113","numero_lote":"L-PAN-2024","fecha_vencimiento":"2028-01-20","stock":75,"dias_para_vencer":445,"semaforo":"VERDE"}]'::jsonb, '[]'::jsonb)
ON CONFLICT (id) DO NOTHING;

-- Inserción de Clientes
INSERT INTO clientes (id, tipo_id, identificacion, nombre, nombre_comercial, email, email_copia, codigo_pais_tel, telefono, provincia_cod, provincia, canton_cod, canton, distrito, barrio, otras_senas, actividad_economica, actividad_descripcion, condicion_venta, plazo_credito_dias, medio_pago_pref, requiere_factura_electronica, posee_exoneracion, es_cronico, diagnostico_cronico, convenio, convenio_descuento, puntos)
VALUES ('cli-001', '01', '1-1452-0899', 'Carlos Alvarado Quesada', '', 'carlos.alvarado@gmail.com', '', '506', '8845-9921', '1', 'San José', '02', 'Escazú', 'San Rafael', 'Los Laureles', '200m Norte del Centro Comercial Multiplaza, Condominio Las Palmas #14', '620101', 'Consultoría y desarrollo de sistemas informáticos', '01', 0, '01', true, false, true, 'Diabetes Tipo 2 + Hipertensión', 'MediSmart (15% Cobertura)', 15, 420)
ON CONFLICT (id) DO NOTHING;
INSERT INTO clientes (id, tipo_id, identificacion, nombre, nombre_comercial, email, email_copia, codigo_pais_tel, telefono, provincia_cod, provincia, canton_cod, canton, distrito, barrio, otras_senas, actividad_economica, actividad_descripcion, condicion_venta, plazo_credito_dias, medio_pago_pref, requiere_factura_electronica, posee_exoneracion, es_cronico, diagnostico_cronico, convenio, convenio_descuento, puntos)
VALUES ('cli-002', '01', '1-0988-0412', 'Ana Morales Vega', 'Consultorio Dental Dra. Morales', 'ana.morales@hotmail.com', 'contabilidad.morales@gmail.com', '506', '8311-5500', '1', 'San José', '15', 'Montes de Oca', 'San Pedro', 'Los Yoses', 'Avenida Central, frente al Automercado Los Yoses, Edificio Oficentro Piso 2', '862002', 'Actividades de odontología y clínicas médicas', '01', 0, '02', true, false, false, NULL, 'Ninguno', 0, 110)
ON CONFLICT (id) DO NOTHING;
INSERT INTO clientes (id, tipo_id, identificacion, nombre, nombre_comercial, email, email_copia, codigo_pais_tel, telefono, provincia_cod, provincia, canton_cod, canton, distrito, barrio, otras_senas, actividad_economica, actividad_descripcion, condicion_venta, plazo_credito_dias, medio_pago_pref, requiere_factura_electronica, posee_exoneracion, es_cronico, diagnostico_cronico, convenio, convenio_descuento, puntos)
VALUES ('cli-003', '02', '3-101-554433', 'Constructora del Valle S.A.', 'Grupo Constructor Del Valle', 'contabilidad@delvalle.cr', 'recepcion.fe@delvalle.cr', '506', '2201-9000', '4', 'Heredia', '07', 'Belén', 'La Ribera', 'Zona Industrial', 'Parque Empresarial Forum II, Edificio C, Piso 3', '410001', 'Construcción de edificios residenciales y comerciales', '02', 30, '04', true, false, false, NULL, 'Crédito Corporativo (5%)', 5, 890)
ON CONFLICT (id) DO NOTHING;

-- Inserción de Historial de Ventas
INSERT INTO ventas (id, fecha, consecutivo, clave, tipo_doc, cliente_nombre, cliente_id, metodo_pago, estado, subtotal, descuento, iva_total, total_cobrado, costo_total, ganancia_neta, items)
VALUES ('vta-101', '2026-11-01 09:15', '00100001010000000101', '506011126000310178945600100001010000000101189451203', '01', 'Carlos Alvarado Quesada', '1-1452-0899', '02', 'EMITIDA', 22650, 3397.5, 385.05, 19637.55, 16100, 3152.5, '[{"prod_id":"prod-001","nombre":"Amoxidal Duo 875/125 mg","cantidad":1,"precio_unit":11450,"costo_unit":8200,"iva_pct":2},{"prod_id":"prod-009","nombre":"Glucophage XR 850 mg","cantidad":1,"precio_unit":11200,"costo_unit":7900,"iva_pct":2}]'::jsonb)
ON CONFLICT (id) DO NOTHING;
INSERT INTO ventas (id, fecha, consecutivo, clave, tipo_doc, cliente_nombre, cliente_id, metodo_pago, estado, subtotal, descuento, iva_total, total_cobrado, costo_total, ganancia_neta, items)
VALUES ('vta-102', '2026-11-01 11:40', '00100001040000000102', '506011126000310178945600100001040000000102145120984', '04', 'Cliente de Contado', 'Contado', '01', 'EMITIDA', 32200, 0, 3262, 35462, 22100, 10100, '[{"prod_id":"prod-008","nombre":"Bloqueador Solar Anthelios FPS 50+","cantidad":1,"precio_unit":23800,"costo_unit":16500,"iva_pct":13},{"prod_id":"prod-010","nombre":"Panadol Ultra 500/65 mg","cantidad":2,"precio_unit":4200,"costo_unit":2800,"iva_pct":2}]'::jsonb)
ON CONFLICT (id) DO NOTHING;
INSERT INTO ventas (id, fecha, consecutivo, clave, tipo_doc, cliente_nombre, cliente_id, metodo_pago, estado, subtotal, descuento, iva_total, total_cobrado, costo_total, ganancia_neta, items)
VALUES ('vta-103', '2026-11-01 14:22', '00100001010000000103', '506011126000310178945600100001010000000103177412589', '01', 'Ana Morales Vega', '1-0988-0412', '04', 'EMITIDA', 29900, 0, 598, 30498, 19100, 10800, '[{"prod_id":"prod-002","nombre":"Clavumox Genérico 875/125 mg","cantidad":2,"precio_unit":7850,"costo_unit":5100,"iva_pct":2},{"prod_id":"prod-004","nombre":"Rivotril 2.0 mg","cantidad":1,"precio_unit":14200,"costo_unit":8900,"iva_pct":2}]'::jsonb)
ON CONFLICT (id) DO NOTHING;
INSERT INTO ventas (id, fecha, consecutivo, clave, tipo_doc, cliente_nombre, cliente_id, metodo_pago, estado, subtotal, descuento, iva_total, total_cobrado, costo_total, ganancia_neta, items)
VALUES ('vta-104', '2026-11-01 16:05', '00100001040000000104', '506011126000310178945600100001040000000104133258941', '04', 'Cliente de Contado', 'Contado', '01', 'EMITIDA', 16150, 0, 323, 16473, 10100, 6050, '[{"prod_id":"prod-006","nombre":"Motrin / Advil Max 600 mg","cantidad":1,"precio_unit":5950,"costo_unit":3800,"iva_pct":2},{"prod_id":"prod-007","nombre":"Ibuprofeno Gutis 600 mg","cantidad":3,"precio_unit":3400,"costo_unit":2100,"iva_pct":2}]'::jsonb)
ON CONFLICT (id) DO NOTHING;

-- Inserción de Libro de Psicotrópicos
INSERT INTO libro_psicotropicos (id, fecha, producto, lote, tipo, receta_no, medico, paciente, cantidad, saldo, comprobante)
VALUES ('psico-01', '2026-09-15 09:30', 'Clonazepam Calox 2mg', 'L-CALOX-512', 'SALIDA_VENTA', 'REC-2026-4410', 'Dr. Roberto Solano C. (Col. #5812)', 'Ana Morales Vega (1-0988-0412)', 30, 19, '00100001040000004521')
ON CONFLICT (id) DO NOTHING;
INSERT INTO libro_psicotropicos (id, fecha, producto, lote, tipo, receta_no, medico, paciente, cantidad, saldo, comprobante)
VALUES ('psico-02', '2026-09-12 14:15', 'Rivotril 2mg (Roche)', 'L-ROCHE-741', 'SALIDA_VENTA', 'REC-2026-3982', 'Dra. Sofía Mora T. (Col. #9914)', 'Rodrigo Vargas Ch. (2-0544-0199)', 30, 32, '00100001040000004510')
ON CONFLICT (id) DO NOTHING;
INSERT INTO libro_psicotropicos (id, fecha, producto, lote, tipo, receta_no, medico, paciente, cantidad, saldo, comprobante)
VALUES ('psico-03', '2026-09-08 11:00', 'Rivotril 2mg (Roche)', 'L-ROCHE-882', 'ENTRADA_COMPRA', 'FAC-PROV-99812', 'Droguería FarmaCentro CR', 'Ingreso Bodega Suplidor', 50, 62, '00100001080000000984')
ON CONFLICT (id) DO NOTHING;
