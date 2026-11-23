// Catálogo Maestro y Datos de Prueba del Sistema POS Farmacéutico Costa Rica
export const TIPO_CAMBIO_BCCR = {
  venta: 518.50,
  compra: 512.00,
  fecha: '2026-11-01'
};

export const SUCURSAL_INFO = {
  nombre: "Farmacia FarmaVida",
  sucursal: "Sucursal #01 - San Rafael de Escazú",
  cedula_juridica: "3-101-789456",
  actividad_economica: "477201",
  telefono: "+506 2289-4000",
  correo: "facturacion@farmavidacr.com",
  direccion: "Centro Comercial Plaza Los Laureles, Local 4, San José, Costa Rica",
  regente_sanitario: "Dra. Mariana Rojas V. (Col. Médicos/Farmacéuticos #4512)",
  terminal_caja: "CAJA-01"
};

export const CODIGOS_CABYS_COMUNES = [
  { codigo: "3526001019900", descripcion: "Medicamentos antibióticos penicilánicos y derivados (IVA 2%)", iva: 2.00 },
  { codigo: "3526002010400", descripcion: "Medicamentos psicotrópicos y sistema nervioso central (IVA 2%)", iva: 2.00 },
  { codigo: "3526003010100", descripcion: "Analgésicos y antiinflamatorios no esteroideos AINEs (IVA 2%)", iva: 2.00 },
  { codigo: "3526003010200", descripcion: "Antipiréticos y analgésicos a base de paracetamol (IVA 2%)", iva: 2.00 },
  { codigo: "3526004010200", descripcion: "Medicamentos hipoglucemiantes y antidiabéticos (IVA 2%)", iva: 2.00 },
  { codigo: "3526005000000", descripcion: "Vitaminas, minerales y suplementos nutricionales (IVA 2%)", iva: 2.00 },
  { codigo: "3532001010100", descripcion: "Productos dermocosméticos, bloqueadores y cuidado de la piel (IVA 13%)", iva: 13.00 },
  { codigo: "3529001000000", descripcion: "Insumos médicos, gasas, jeringas y material de curación (IVA 2%)", iva: 2.00 },
  { codigo: "4815000000000", descripcion: "Equipos médicos de medición (glucómetros, tensiómetros) (IVA 2%)", iva: 2.00 }
];

export const PROVEEDORES_DB = [
  {
    id: "prov-001",
    cedula_juridica: "3-101-012458",
    nombre_comercial: "CEFA Central Farmacéutica S.A.",
    contacto_agente: "Lic. Esteban Madrigal",
    telefono: "2210-8000",
    email: "pedidos@cefa.co.cr",
    plazo_credito_dias: 30,
    categoria: "Droguería Mayorista"
  },
  {
    id: "prov-002",
    cedula_juridica: "3-101-088921",
    nombre_comercial: "Cuestamoras Salud / FarmaCentro",
    contacto_agente: "Ing. Valeria Jiménez",
    telefono: "2209-4500",
    email: "facturacion@cuestamoras.com",
    plazo_credito_dias: 45,
    categoria: "Distribuidor Farmacéutico"
  },
  {
    id: "prov-003",
    cedula_juridica: "3-101-005412",
    nombre_comercial: "Laboratorios Gutis S.A.",
    contacto_agente: "Dr. Mauricio Arias",
    telefono: "2246-7000",
    email: "ventas@gutis.com",
    plazo_credito_dias: 30,
    categoria: "Laboratorio Nacional"
  },
  {
    id: "prov-004",
    cedula_juridica: "3-101-112398",
    nombre_comercial: "Calox de Costa Rica S.A.",
    contacto_agente: "Licda. Paola Solís",
    telefono: "2290-1200",
    email: "cobros@calox.com",
    plazo_credito_dias: 30,
    categoria: "Laboratorio Genéricos"
  },
  {
    id: "prov-005",
    cedula_juridica: "3-101-334910",
    nombre_comercial: "Distribuidora Dermocosmética L'Oréal CR",
    contacto_agente: "Andrea Chavarría",
    telefono: "2201-6600",
    email: "ordenes@loreal-cr.com",
    plazo_credito_dias: 15,
    categoria: "Dermocosmética & Cuidado"
  }
];

export const PROVINCIAS_CR = {
  "1": {
    nombre: "San José",
    cantones: {
      "01": { nombre: "San José", distritos: ["Carmen", "Merced", "Hospital", "Catedral", "Zapote", "San Francisco de Dos Ríos", "Uruca", "Mata Redonda", "Pavas", "Hatillo", "San Sebastián"] },
      "02": { nombre: "Escazú", distritos: ["Escazú", "San Antonio", "San Rafael"] },
      "03": { nombre: "Desamparados", distritos: ["Desamparados", "San Miguel", "San Juan de Dios", "San Rafael Arriba", "San Antonio", "Frailes", "Patarrá"] },
      "08": { nombre: "Goicoechea", distritos: ["Guadalupe", "San Francisco", "Calle Blancos", "Mata de Plátano", "Ipís", "Rancho Redondo", "Purral"] },
      "09": { nombre: "Santa Ana", distritos: ["Santa Ana", "Salitral", "Pozos", "Uruca", "Piedades", "Brasil"] },
      "13": { nombre: "Tibás", distritos: ["San Juan", "Cinco Esquinas", "Anselmo Llorente", "León XIII", "Colima"] },
      "14": { nombre: "Moravia", distritos: ["San Vicente", "San Jerónimo", "La Trinidad"] },
      "15": { nombre: "Montes de Oca", distritos: ["San Pedro", "Sabanilla", "Mercedes", "San Rafael"] },
      "18": { nombre: "Curridabat", distritos: ["Curridabat", "Granadilla", "Sánchez", "Tirrases"] }
    }
  },
  "2": {
    nombre: "Alajuela",
    cantones: {
      "01": { nombre: "Alajuela", distritos: ["Alajuela", "San José", "Carrizal", "San Antonio", "Guácima", "San Isidro", "Sabanilla", "San Rafael", "Río Segundo", "Desamparados"] },
      "02": { nombre: "San Ramón", distritos: ["San Ramón", "Santiago", "San Juan", "Piedades Norte", "Piedades Sur", "San Rafael"] },
      "03": { nombre: "Grecia", distritos: ["Grecia", "San Isidro", "San José", "San Roque", "Tacares"] },
      "10": { nombre: "San Carlos", distritos: ["Quesada", "Florencia", "Buenavista", "Aguas Zarcas", "Venecia", "Pital", "La Fortuna"] }
    }
  },
  "3": {
    nombre: "Cartago",
    cantones: {
      "01": { nombre: "Cartago", distritos: ["Oriental", "Occidental", "Carmen", "San Nicolás", "Aguacaliente", "Guadalupe", "Corralillo", "Tierra Blanca", "Dulce Nombre"] },
      "02": { nombre: "Paraíso", distritos: ["Paraíso", "Santiago", "Orosi", "Cachí", "Llanos de Santa Lucía"] },
      "03": { nombre: "La Unión", distritos: ["Tres Ríos", "San Diego", "San Juan", "San Rafael", "Concepción", "Dulce Nombre", "San Ramón", "Río Azul"] }
    }
  },
  "4": {
    nombre: "Heredia",
    cantones: {
      "01": { nombre: "Heredia", distritos: ["Heredia", "Mercedes", "San Francisco", "Ulloa", "Varablanca"] },
      "02": { nombre: "Barva", distritos: ["Barva", "San Pedro", "San Pablo", "San Roque", "Santa Lucía"] },
      "03": { nombre: "Santo Domingo", distritos: ["Santo Domingo", "San Vicente", "San Miguel", "Paracito", "Santo Tomás", "Santa Rosa"] },
      "07": { nombre: "Belén", distritos: ["San Antonio", "La Ribera", "La Asunción"] },
      "08": { nombre: "Flores", distritos: ["San Joaquín", "Barrantes", "Llorente"] },
      "09": { nombre: "San Pablo", distritos: ["San Pablo", "Rincón de Sabanilla"] }
    }
  },
  "5": {
    nombre: "Guanacaste",
    cantones: {
      "01": { nombre: "Liberia", distritos: ["Liberia", "Cañas Dulces", "Mayorga", "Nacascolo", "Curubandé"] },
      "02": { nombre: "Nicoya", distritos: ["Nicoya", "Mansión", "San Antonio", "Quebrada Honda", "Sámara", "Nosara"] },
      "03": { nombre: "Santa Cruz", distritos: ["Santa Cruz", "Bolsón", "Veintisiete de Abril", "Tempate", "Cabo Velas", "Tamarindo"] }
    }
  },
  "6": {
    nombre: "Puntarenas",
    cantones: {
      "01": { nombre: "Puntarenas", distritos: ["Puntarenas", "Pitahaya", "Chomes", "Lepanto", "Paquera", "Chacarita", "Barranca", "El Roble", "Cóbano"] },
      "02": { nombre: "Esparza", distritos: ["Espíritu Santo", "San Juan Grande", "Macacona", "San Rafael", "San Jerónimo"] },
      "11": { nombre: "Garabito", distritos: ["Jacó", "Tárcoles"] }
    }
  },
  "7": {
    nombre: "Limón",
    cantones: {
      "01": { nombre: "Limón", distritos: ["Limón", "Valle La Estrella", "Río Blanco", "Matama"] },
      "02": { nombre: "Pococí", distritos: ["Guápiles", "Jiménez", "Rita", "Roxana", "Cariari", "Colorado"] },
      "03": { nombre: "Siquirres", distritos: ["Siquirres", "Pacuarito", "Florida", "Germania", "Cairo", "Alegría"] }
    }
  }
};

export const PRODUCTOS_DB = [
  {
    id: "prod-001",
    codigo_barras: "7441001201014",
    codigo_interno: "MED-001",
    nombre_comercial: "Amoxidal Duo",
    principio_activo: "Amoxicilina + Ácido Clavulánico",
    concentracion: "875/125 mg",
    forma_farmaceutica: "Comprimidos recubiertos (Caja x 14)",
    unidad_medida: "Unid",
    unidades_por_caja: 14,
    registro_sanitario: "M-CR-21-00412",
    laboratorio: "Roemmers",
    proveedor_id: "prov-001",
    proveedor_nombre: "CEFA Central Farmacéutica S.A.",
    codigo_cabys: "3526001019900",
    categoria_control: "RECETA_MEDICA",
    ubicacion_anaquel: "Gaveta B-12 (Antibióticos)",
    requiere_receta: true,
    tarifa_iva: 2.00,
    codigo_tarifa_iva: "03",
    es_medicamento_oficial: true,
    precio_costo: 8200.00,
    margen_utilidad: 39.63,
    precio_venta: 11450.00,
    punto_reorden: 15, // Rango Mínimo
    stock_maximo: 60,  // Rango Máximo
    lotes: [
      { id: "lot-101", numero_lote: "L-2024-08A", fecha_vencimiento: "2026-12-05", stock: 12, dias_para_vencer: 34, semaforo: "AMARILLO" },
      { id: "lot-102", numero_lote: "L-2025-02C", fecha_vencimiento: "2027-05-15", stock: 35, dias_para_vencer: 195, semaforo: "VERDE" }
    ],
    sustitutos_ids: ["prod-002", "prod-003"]
  },
  {
    id: "prod-002",
    codigo_barras: "7441001201021",
    codigo_interno: "MED-002",
    nombre_comercial: "Clavumox Genérico",
    principio_activo: "Amoxicilina + Ácido Clavulánico",
    concentracion: "875/125 mg",
    forma_farmaceutica: "Tabletas (Caja x 14)",
    unidad_medida: "Unid",
    unidades_por_caja: 14,
    registro_sanitario: "M-CR-19-00891",
    laboratorio: "Laboratorios Stein",
    proveedor_id: "prov-002",
    proveedor_nombre: "Cuestamoras Salud / FarmaCentro",
    codigo_cabys: "3526001019900",
    categoria_control: "RECETA_MEDICA",
    ubicacion_anaquel: "Gaveta B-14 (Genéricos)",
    requiere_receta: true,
    tarifa_iva: 2.00,
    codigo_tarifa_iva: "03",
    es_medicamento_oficial: true,
    precio_costo: 5100.00,
    margen_utilidad: 53.92,
    precio_venta: 7850.00,
    punto_reorden: 15,
    stock_maximo: 50,
    lotes: [
      { id: "lot-103", numero_lote: "L-STEIN-99", fecha_vencimiento: "2027-04-30", stock: 8, dias_para_vencer: 180, semaforo: "VERDE" }
    ],
    sustitutos_ids: ["prod-001"]
  },
  {
    id: "prod-003",
    codigo_barras: "7441001201038",
    codigo_interno: "MED-003",
    nombre_comercial: "Augmentin BID",
    principio_activo: "Amoxicilina + Ácido Clavulánico",
    concentracion: "875/125 mg",
    forma_farmaceutica: "Comprimidos (Caja x 14)",
    unidad_medida: "Unid",
    unidades_por_caja: 14,
    registro_sanitario: "M-CR-18-00102",
    laboratorio: "GSK (GlaxoSmithKline)",
    proveedor_id: "prov-002",
    proveedor_nombre: "Cuestamoras Salud / FarmaCentro",
    codigo_cabys: "3526001019900",
    categoria_control: "RECETA_MEDICA",
    ubicacion_anaquel: "Gaveta B-10 (Innovadores)",
    requiere_receta: true,
    tarifa_iva: 2.00,
    codigo_tarifa_iva: "03",
    es_medicamento_oficial: true,
    precio_costo: 12500.00,
    margen_utilidad: 35.20,
    precio_venta: 16900.00,
    punto_reorden: 10,
    stock_maximo: 30,
    lotes: [
      { id: "lot-104", numero_lote: "L-GSK-001", fecha_vencimiento: "2027-08-10", stock: 15, dias_para_vencer: 282, semaforo: "VERDE" }
    ],
    sustitutos_ids: ["prod-001", "prod-002"]
  },
  {
    id: "prod-004",
    codigo_barras: "7702057000102",
    codigo_interno: "MED-004",
    nombre_comercial: "Rivotril",
    principio_activo: "Clonazepam",
    concentracion: "2.0 mg",
    forma_farmaceutica: "Comprimidos (Caja x 30)",
    unidad_medida: "Unid",
    unidades_por_caja: 30,
    registro_sanitario: "PS-CR-20-00045",
    laboratorio: "Roche",
    proveedor_id: "prov-001",
    proveedor_nombre: "CEFA Central Farmacéutica S.A.",
    codigo_cabys: "3526002010400",
    categoria_control: "PSICOTROPICO_LISTA_2",
    ubicacion_anaquel: "Caja Fuerte #1 (Controlados Regente)",
    requiere_receta: true,
    tarifa_iva: 2.00,
    codigo_tarifa_iva: "03",
    es_medicamento_oficial: true,
    precio_costo: 9800.00,
    margen_utilidad: 44.90,
    precio_venta: 14200.00,
    punto_reorden: 10,
    stock_maximo: 40,
    lotes: [
      { id: "lot-105", numero_lote: "L-ROCHE-741", fecha_vencimiento: "2026-12-15", stock: 6, dias_para_vencer: 44, semaforo: "AMARILLO" }
    ],
    sustitutos_ids: ["prod-005"]
  },
  {
    id: "prod-005",
    codigo_barras: "7441001201052",
    codigo_interno: "MED-005",
    nombre_comercial: "Clonazepam Calox",
    principio_activo: "Clonazepam",
    concentracion: "2.0 mg",
    forma_farmaceutica: "Tabletas (Caja x 30)",
    unidad_medida: "Unid",
    unidades_por_caja: 30,
    registro_sanitario: "PS-CR-22-00119",
    laboratorio: "Calox Costa Rica",
    proveedor_id: "prov-004",
    proveedor_nombre: "Calox de Costa Rica S.A.",
    codigo_cabys: "3526002010400",
    categoria_control: "PSICOTROPICO_LISTA_2",
    ubicacion_anaquel: "Caja Fuerte #1 (Controlados Regente)",
    requiere_receta: true,
    tarifa_iva: 2.00,
    codigo_tarifa_iva: "03",
    es_medicamento_oficial: true,
    precio_costo: 5400.00,
    margen_utilidad: 57.41,
    precio_venta: 8500.00,
    punto_reorden: 8,
    stock_maximo: 35,
    lotes: [
      { id: "lot-107", numero_lote: "L-CALOX-512", fecha_vencimiento: "2027-04-10", stock: 19, dias_para_vencer: 160, semaforo: "VERDE" }
    ],
    sustitutos_ids: ["prod-004"]
  },
  {
    id: "prod-006",
    codigo_barras: "7702057000201",
    codigo_interno: "MED-006",
    nombre_comercial: "Motrin / Advil Max",
    principio_activo: "Ibuprofeno",
    concentracion: "600 mg",
    forma_farmaceutica: "Cápsulas blandas de gelatina (Caja x 20)",
    unidad_medida: "Unid",
    unidades_por_caja: 20,
    registro_sanitario: "M-CR-17-00511",
    laboratorio: "Pfizer",
    proveedor_id: "prov-001",
    proveedor_nombre: "CEFA Central Farmacéutica S.A.",
    codigo_cabys: "3526003010100",
    categoria_control: "LIBRE_VENTA",
    ubicacion_anaquel: "Estante Analgésicos A-03",
    requiere_receta: false,
    tarifa_iva: 2.00,
    codigo_tarifa_iva: "03",
    es_medicamento_oficial: true,
    precio_costo: 3800.00,
    margen_utilidad: 56.58,
    precio_venta: 5950.00,
    punto_reorden: 20,
    stock_maximo: 80,
    lotes: [
      { id: "lot-108", numero_lote: "L-PFZ-2025", fecha_vencimiento: "2027-11-18", stock: 11, dias_para_vencer: 382, semaforo: "VERDE" }
    ],
    sustitutos_ids: ["prod-007"]
  },
  {
    id: "prod-007",
    codigo_barras: "7441001201076",
    codigo_interno: "MED-007",
    nombre_comercial: "Ibuprofeno Gutis",
    principio_activo: "Ibuprofeno",
    concentracion: "600 mg",
    forma_farmaceutica: "Tabletas recubiertas (Caja x 20)",
    unidad_medida: "Unid",
    unidades_por_caja: 20,
    registro_sanitario: "M-CR-20-00330",
    laboratorio: "Gutis Costa Rica",
    proveedor_id: "prov-003",
    proveedor_nombre: "Laboratorios Gutis S.A.",
    codigo_cabys: "3526003010100",
    categoria_control: "LIBRE_VENTA",
    ubicacion_anaquel: "Estante Analgésicos A-05",
    requiere_receta: false,
    tarifa_iva: 2.00,
    codigo_tarifa_iva: "03",
    es_medicamento_oficial: true,
    precio_costo: 2100.00,
    margen_utilidad: 61.90,
    precio_venta: 3400.00,
    punto_reorden: 25,
    stock_maximo: 100,
    lotes: [
      { id: "lot-110", numero_lote: "L-GUTIS-77", fecha_vencimiento: "2027-06-25", stock: 60, dias_para_vencer: 236, semaforo: "VERDE" }
    ],
    sustitutos_ids: ["prod-006"]
  },
  {
    id: "prod-008",
    codigo_barras: "7501001155412",
    codigo_interno: "MISC-008",
    nombre_comercial: "Bloqueador Solar Anthelios FPS 50+",
    principio_activo: "Mexoryl XL + Agua Termal",
    concentracion: "50 ml Fluid Ultra Light",
    forma_farmaceutica: "Fluido protector dérmico",
    unidad_medida: "Unid",
    unidades_por_caja: 1,
    registro_sanitario: "C-CR-23-01920",
    laboratorio: "La Roche-Posay / L'Oréal",
    proveedor_id: "prov-005",
    proveedor_nombre: "Distribuidora Dermocosmética L'Oréal CR",
    codigo_cabys: "3532001010100",
    categoria_control: "LIBRE_VENTA",
    ubicacion_anaquel: "Dermocosmética Vitrina Central",
    requiere_receta: false,
    tarifa_iva: 13.00,
    codigo_tarifa_iva: "08",
    es_medicamento_oficial: false,
    precio_costo: 16500.00,
    margen_utilidad: 44.24,
    precio_venta: 23800.00,
    punto_reorden: 8,
    stock_maximo: 25,
    lotes: [
      { id: "lot-111", numero_lote: "L-LRP-800", fecha_vencimiento: "2027-12-31", stock: 4, dias_para_vencer: 425, semaforo: "VERDE" }
    ],
    sustitutos_ids: []
  },
  {
    id: "prod-009",
    codigo_barras: "7702057000996",
    codigo_interno: "MED-009",
    nombre_comercial: "Glucophage XR",
    principio_activo: "Metformina Clorhidrato",
    concentracion: "850 mg",
    forma_farmaceutica: "Tabletas de liberación prolongada (Caja x 30)",
    unidad_medida: "Unid",
    unidades_por_caja: 30,
    registro_sanitario: "M-CR-19-00774",
    laboratorio: "Merck Serono",
    proveedor_id: "prov-002",
    proveedor_nombre: "Cuestamoras Salud / FarmaCentro",
    codigo_cabys: "3526004010200",
    categoria_control: "RECETA_MEDICA",
    ubicacion_anaquel: "Estante Hipoglucemiantes C-01",
    requiere_receta: true,
    tarifa_iva: 2.00,
    codigo_tarifa_iva: "03",
    es_medicamento_oficial: true,
    precio_costo: 7900.00,
    margen_utilidad: 41.77,
    precio_venta: 11200.00,
    punto_reorden: 12,
    stock_maximo: 45,
    lotes: [
      { id: "lot-112", numero_lote: "L-MERCK-92", fecha_vencimiento: "2027-03-15", stock: 22, dias_para_vencer: 134, semaforo: "VERDE" }
    ],
    sustitutos_ids: []
  },
  {
    id: "prod-010",
    codigo_barras: "7441001201106",
    codigo_interno: "MED-010",
    nombre_comercial: "Panadol Ultra",
    principio_activo: "Paracetamol + Cafeína",
    concentracion: "500/65 mg",
    forma_farmaceutica: "Tabletas (Caja x 24)",
    unidad_medida: "Unid",
    unidades_por_caja: 24,
    registro_sanitario: "M-CR-16-00210",
    laboratorio: "Haleon / GSK",
    proveedor_id: "prov-001",
    proveedor_nombre: "CEFA Central Farmacéutica S.A.",
    codigo_cabys: "3526003010200",
    categoria_control: "LIBRE_VENTA",
    ubicacion_anaquel: "Mostrador OTC - Caja Rápida",
    requiere_receta: false,
    tarifa_iva: 2.00,
    codigo_tarifa_iva: "03",
    es_medicamento_oficial: true,
    precio_costo: 2800.00,
    margen_utilidad: 50.00,
    precio_venta: 4200.00,
    punto_reorden: 30,
    stock_maximo: 120,
    lotes: [
      { id: "lot-113", numero_lote: "L-PAN-2024", fecha_vencimiento: "2028-01-20", stock: 75, dias_para_vencer: 445, semaforo: "VERDE" }
    ],
    sustitutos_ids: []
  }
];

export const CLIENTES_DB = [
  {
    id: "cli-001",
    tipo_id: "01",
    identificacion: "1-1452-0899",
    nombre: "Carlos Alvarado Quesada",
    nombre_comercial: "",
    email: "carlos.alvarado@gmail.com",
    email_copia: "",
    codigo_pais_tel: "506",
    telefono: "8845-9921",
    provincia_cod: "1",
    provincia: "San José",
    canton_cod: "02",
    canton: "Escazú",
    distrito: "San Rafael",
    barrio: "Los Laureles",
    otras_senas: "200m Norte del Centro Comercial Multiplaza, Condominio Las Palmas #14",
    actividad_economica: "620101",
    actividad_descripcion: "Consultoría y desarrollo de sistemas informáticos",
    condicion_venta: "01",
    plazo_credito_dias: 0,
    medio_pago_pref: "01",
    requiere_factura_electronica: true,
    posee_exoneracion: false,
    es_cronico: true,
    diagnostico_cronico: "Diabetes Tipo 2 + Hipertensión",
    convenio: "MediSmart (15% Cobertura)",
    convenio_descuento: 15,
    puntos: 420
  },
  {
    id: "cli-002",
    tipo_id: "01",
    identificacion: "1-0988-0412",
    nombre: "Ana Morales Vega",
    nombre_comercial: "Consultorio Dental Dra. Morales",
    email: "ana.morales@hotmail.com",
    email_copia: "contabilidad.morales@gmail.com",
    codigo_pais_tel: "506",
    telefono: "8311-5500",
    provincia_cod: "1",
    provincia: "San José",
    canton_cod: "15",
    canton: "Montes de Oca",
    distrito: "San Pedro",
    barrio: "Los Yoses",
    otras_senas: "Avenida Central, frente al Automercado Los Yoses, Edificio Oficentro Piso 2",
    actividad_economica: "862002",
    actividad_descripcion: "Actividades de odontología y clínicas médicas",
    condicion_venta: "01",
    plazo_credito_dias: 0,
    medio_pago_pref: "02",
    requiere_factura_electronica: true,
    posee_exoneracion: false,
    es_cronico: false,
    diagnostico_cronico: null,
    convenio: "Ninguno",
    convenio_descuento: 0,
    puntos: 110
  },
  {
    id: "cli-003",
    tipo_id: "02",
    identificacion: "3-101-554433",
    nombre: "Constructora del Valle S.A.",
    nombre_comercial: "Grupo Constructor Del Valle",
    email: "contabilidad@delvalle.cr",
    email_copia: "recepcion.fe@delvalle.cr",
    codigo_pais_tel: "506",
    telefono: "2201-9000",
    provincia_cod: "4",
    provincia: "Heredia",
    canton_cod: "07",
    canton: "Belén",
    distrito: "La Ribera",
    barrio: "Zona Industrial",
    otras_senas: "Parque Empresarial Forum II, Edificio C, Piso 3",
    actividad_economica: "410001",
    actividad_descripcion: "Construcción de edificios residenciales y comerciales",
    condicion_venta: "02",
    plazo_credito_dias: 30,
    medio_pago_pref: "04",
    requiere_factura_electronica: true,
    posee_exoneracion: false,
    es_cronico: false,
    diagnostico_cronico: null,
    convenio: "Crédito Corporativo (5%)",
    convenio_descuento: 5,
    puntos: 890
  }
];

export const VENTAS_HISTORIAL_DB = [
  {
    id: "vta-101",
    fecha: "2026-11-01 09:15",
    consecutivo: "00100001010000000101",
    clave: "506011126000310178945600100001010000000101189451203",
    tipo_doc: "01",
    cliente_nombre: "Carlos Alvarado Quesada",
    cliente_id: "1-1452-0899",
    metodo_pago: "02",
    estado: "EMITIDA",
    subtotal: 22650.00,
    descuento: 3397.50,
    iva_total: 385.05,
    total_cobrado: 19637.55,
    costo_total: 16100.00,
    ganancia_neta: 3152.50,
    items: [
      { prod_id: "prod-001", nombre: "Amoxidal Duo 875/125 mg", cantidad: 1, precio_unit: 11450.00, costo_unit: 8200.00, iva_pct: 2 },
      { prod_id: "prod-009", nombre: "Glucophage XR 850 mg", cantidad: 1, precio_unit: 11200.00, costo_unit: 7900.00, iva_pct: 2 }
    ]
  },
  {
    id: "vta-102",
    fecha: "2026-11-01 11:40",
    consecutivo: "00100001040000000102",
    clave: "506011126000310178945600100001040000000102145120984",
    tipo_doc: "04",
    cliente_nombre: "Cliente de Contado",
    cliente_id: "Contado",
    metodo_pago: "01",
    estado: "EMITIDA",
    subtotal: 32200.00,
    descuento: 0,
    iva_total: 3262.00,
    total_cobrado: 35462.00,
    costo_total: 22100.00,
    ganancia_neta: 10100.00,
    items: [
      { prod_id: "prod-008", nombre: "Bloqueador Solar Anthelios FPS 50+", cantidad: 1, precio_unit: 23800.00, costo_unit: 16500.00, iva_pct: 13 },
      { prod_id: "prod-010", nombre: "Panadol Ultra 500/65 mg", cantidad: 2, precio_unit: 4200.00, costo_unit: 2800.00, iva_pct: 2 }
    ]
  },
  {
    id: "vta-103",
    fecha: "2026-11-01 14:22",
    consecutivo: "00100001010000000103",
    clave: "506011126000310178945600100001010000000103177412589",
    tipo_doc: "01",
    cliente_nombre: "Ana Morales Vega",
    cliente_id: "1-0988-0412",
    metodo_pago: "04",
    estado: "EMITIDA",
    subtotal: 29900.00,
    descuento: 0,
    iva_total: 598.00,
    total_cobrado: 30498.00,
    costo_total: 19100.00,
    ganancia_neta: 10800.00,
    items: [
      { prod_id: "prod-002", nombre: "Clavumox Genérico 875/125 mg", cantidad: 2, precio_unit: 7850.00, costo_unit: 5100.00, iva_pct: 2 },
      { prod_id: "prod-004", nombre: "Rivotril 2.0 mg", cantidad: 1, precio_unit: 14200.00, costo_unit: 8900.00, iva_pct: 2 }
    ]
  },
  {
    id: "vta-104",
    fecha: "2026-11-01 16:05",
    consecutivo: "00100001040000000104",
    clave: "506011126000310178945600100001040000000104133258941",
    tipo_doc: "04",
    cliente_nombre: "Cliente de Contado",
    cliente_id: "Contado",
    metodo_pago: "01",
    estado: "EMITIDA",
    subtotal: 16150.00,
    descuento: 0,
    iva_total: 323.00,
    total_cobrado: 16473.00,
    costo_total: 10100.00,
    ganancia_neta: 6050.00,
    items: [
      { prod_id: "prod-006", nombre: "Motrin / Advil Max 600 mg", cantidad: 1, precio_unit: 5950.00, costo_unit: 3800.00, iva_pct: 2 },
      { prod_id: "prod-007", nombre: "Ibuprofeno Gutis 600 mg", cantidad: 3, precio_unit: 3400.00, costo_unit: 2100.00, iva_pct: 2 }
    ]
  }
];

export const LIBRO_PSICOTROPICOS_DB = [
  {
    id: "psico-01",
    fecha: "2026-09-15 09:30",
    producto: "Clonazepam Calox 2mg",
    lote: "L-CALOX-512",
    tipo: "SALIDA_VENTA",
    receta_no: "REC-2026-4410",
    medico: "Dr. Roberto Solano C. (Col. #5812)",
    paciente: "Ana Morales Vega (1-0988-0412)",
    cantidad: 30,
    saldo: 19,
    comprobante: "00100001040000004521"
  },
  {
    id: "psico-02",
    fecha: "2026-09-12 14:15",
    producto: "Rivotril 2mg (Roche)",
    lote: "L-ROCHE-741",
    tipo: "SALIDA_VENTA",
    receta_no: "REC-2026-3982",
    medico: "Dra. Sofía Mora T. (Col. #9914)",
    paciente: "Rodrigo Vargas Ch. (2-0544-0199)",
    cantidad: 30,
    saldo: 32,
    comprobante: "00100001040000004510"
  },
  {
    id: "psico-03",
    fecha: "2026-09-08 11:00",
    producto: "Rivotril 2mg (Roche)",
    lote: "L-ROCHE-882",
    tipo: "ENTRADA_COMPRA",
    receta_no: "FAC-PROV-99812",
    medico: "Droguería FarmaCentro CR",
    paciente: "Ingreso Bodega Suplidor",
    cantidad: 50,
    saldo: 62,
    comprobante: "00100001080000000984"
  }
];
