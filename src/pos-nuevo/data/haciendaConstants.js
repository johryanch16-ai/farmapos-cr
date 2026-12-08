// Catálogos Oficiales de Facturación Electrónica v4.4 - Ministerio de Hacienda (Costa Rica / TRIBU-CR)

export const TIPOS_DOCUMENTO_V44 = [
  { code: '01', name: 'Factura Electrónica', short: 'FE', category: 'venta' },
  { code: '02', name: 'Nota de Débito Electrónica', short: 'ND', category: 'venta' },
  { code: '03', name: 'Nota de Crédito Electrónica', short: 'NC', category: 'venta' },
  { code: '04', name: 'Tiquete Electrónico', short: 'TE', category: 'venta' },
  { code: '05', name: 'Confirmación de Aceptación (Compras)', short: 'MR-A', category: 'compra' },
  { code: '06', name: 'Confirmación de Aceptación Parcial', short: 'MR-P', category: 'compra' },
  { code: '07', name: 'Confirmación de Rechazo (Compras)', short: 'MR-R', category: 'compra' },
  { code: '08', name: 'Factura Electrónica de Compra', short: 'FEC', category: 'compra' },
];

export const TIPOS_IDENTIFICACION = [
  { code: '01', name: 'Cédula Física (9 dígitos)', length: 9 },
  { code: '02', name: 'Cédula Jurídica (10 dígitos)', length: 10 },
  { code: '03', name: 'DIMEX (11-12 dígitos)', length: 12 },
  { code: '04', name: 'NITE (10 dígitos)', length: 10 },
];

export const CODIGOS_IMPUESTO_V44 = [
  { code: '01', name: 'Impuesto al Valor Agregado (IVA)' },
  { code: '02', name: 'Impuesto Selectivo de Consumo' },
  { code: '03', name: 'Impuesto Único a los Combustibles' },
  { code: '04', name: 'Impuesto específico de Bebidas Alcohólicas' },
  { code: '07', name: 'IVA (cálculo especial)' },
  { code: '08', name: 'IVA Régimen de Bienes Usados (Factor)' },
  { code: '99', name: 'Otros' },
];

export const TARIFAS_IVA_V44 = [
  { code: '01', rate: 0, label: '01 - Tarifa 0% (Exento)' },
  { code: '02', rate: 1, label: '02 - Tarifa reducida 1% (Canasta básica / insumos)' },
  { code: '03', rate: 2, label: '03 - Tarifa reducida 2% (Medicamentos / salud)' },
  { code: '04', rate: 4, label: '04 - Tarifa reducida 4% (Servicios salud privados)' },
  { code: '05', rate: 0, label: '05 - Transitorio 0%' },
  { code: '07', rate: 8, label: '07 - Tarifa transitoria 8%' },
  { code: '08', rate: 13, label: '08 - Tarifa general 13%' },
];

export const MEDIOS_PAGO_V44 = [
  { code: '01', label: 'Efectivo', short: 'Efectivo' },
  { code: '02', label: 'Tarjeta (Crédito / Débito)', short: 'Tarjeta' },
  { code: '03', label: 'Cheque', short: 'Cheque' },
  { code: '04', label: 'Transferencia / Depósito / SINPE Móvil', short: 'SINPE / Transf.' },
  { code: '05', label: 'Recaudado por terceros', short: 'Terceros' },
  { code: '06', label: 'Plataforma Digital (v4.4)', short: 'Plat. Digital' },
];

export const NATURALEZA_DESCUENTO_V44 = [
  { code: '01', label: '01 - Regalía' },
  { code: '02', label: '02 - Regalía IVA cobrado al cliente' },
  { code: '03', label: '03 - Bonificación' },
  { code: '04', label: '04 - Devolución' },
  { code: '05', label: '05 - Descuento por volumen' },
  { code: '06', label: '06 - Descuento estacional' },
  { code: '07', label: '07 - Descuento promocional' },
  { code: '08', label: '08 - Descuento comercial autorizado' },
  { code: '09', label: '09 - Descuento por pronto pago' },
  { code: '99', label: '99 - Otros descuentos especiales' },
];

export const TIPOS_EXONERACION_V44 = [
  { code: '01', label: '01 - Compras autorizadas (DGH)' },
  { code: '02', label: '02 - Ventas exentas a diplomáticos' },
  { code: '03', label: '03 - Autorizado por Ley Especial' },
  { code: '04', label: '04 - Exenciones Dirección General de Hacienda' },
  { code: '05', label: '05 - Transitorio V' },
  { code: '08', label: '08 - Zona Franca' },
  { code: '99', label: '99 - Otros' },
];

export const UNIDADES_MEDIDA_HACIENDA = [
  { code: 'Unid', label: 'Unid - Unidad' },
  { code: 'Caja', label: 'Caja - Caja / Empaque' },
  { code: 'Frasco', label: 'Frasco - Frasco' },
  { code: 'Blister', label: 'Blister - Blíster / Tira' },
  { code: 'Tubo', label: 'Tubo - Tubo / Pomada' },
  { code: 'Sobre', label: 'Sobre - Sobre' },
  { code: 'mL', label: 'mL - Mililitro' },
  { code: 'g', label: 'g - Gramo' },
  { code: 'Sp', label: 'Sp - Servicios Profesionales' },
];

export const CABYS_CATALOGO_FARMACIA = [
  { code: '3526000010100', desc: 'Analgésicos y antipiréticos (Acetaminofén / Paracetamol)', ivaCode: '03', ivaRate: 2 },
  { code: '3526000010200', desc: 'Antiinflamatorios no esteroideos (Ibuprofeno / Diclofenaco)', ivaCode: '03', ivaRate: 2 },
  { code: '3526000020100', desc: 'Antibióticos de amplio espectro (Amoxicilina / Azitromicina)', ivaCode: '03', ivaRate: 2 },
  { code: '3526000030100', desc: 'Antihipertensivos y cardiovasculares (Losartán / Enalapril)', ivaCode: '03', ivaRate: 2 },
  { code: '3526000040100', desc: 'Antidiabéticos orales e insulinas (Metformina)', ivaCode: '03', ivaRate: 2 },
  { code: '3526000050100', desc: 'Antiulcerosos y protectores gástricos (Omeprazol / Esomeprazol)', ivaCode: '03', ivaRate: 2 },
  { code: '3526000060100', desc: 'Antihistamínicos y antialérgicos (Loratadina / Cetirizina)', ivaCode: '03', ivaRate: 2 },
  { code: '3526000070100', desc: 'Vitaminas, minerales y suplementos farmacéuticos', ivaCode: '03', ivaRate: 2 },
  { code: '3526000080100', desc: 'Medicamentos dermatológicos de prescripción', ivaCode: '03', ivaRate: 2 },
  { code: '3532300010100', desc: 'Dermocosmética, bloqueadores solares y cremas faciales', ivaCode: '08', ivaRate: 13 },
  { code: '3532200010100', desc: 'Productos de higiene personal, jabones y champús', ivaCode: '08', ivaRate: 13 },
  { code: '4815000010100', desc: 'Insumos médicos desechables (Jeringas, gasas, alcohol, mascarillas)', ivaCode: '02', ivaRate: 1 },
  { code: '4814000010100', desc: 'Equipos de monitoreo (Tensiómetros, glucómetros, termómetros)', ivaCode: '08', ivaRate: 13 },
  { code: '2399100010100', desc: 'Fórmulas infantiles y suplementos nutricionales', ivaCode: '02', ivaRate: 1 },
  { code: '9312100010100', desc: 'Servicios farmacéuticos / Inyectables / Toma de presión', ivaCode: '04', ivaRate: 4 },
];

export const ACTIVIDADES_ECONOMICAS_COMUNES = [
  { code: '477201', name: 'Venta al por menor de productos farmacéuticos y medicinales (Farmacias)' },
  { code: '477202', name: 'Venta al por menor de productos cosméticos y de tocador' },
  { code: '464903', name: 'Venta al por mayor de productos farmacéuticos y medicinales' },
  { code: '862001', name: 'Actividades de médicos y servicios de salud privada' },
  { code: '471101', name: 'Venta al por menor en comercios no especializados' },
];

export function getTarifaRateByCode(code) {
  const found = TARIFAS_IVA_V44.find((t) => t.code === code);
  return found ? found.rate : 13;
}

export function formatCRC(value) {
  return new Intl.NumberFormat('es-CR', {
    style: 'currency',
    currency: 'CRC',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Number(value) || 0);
}
