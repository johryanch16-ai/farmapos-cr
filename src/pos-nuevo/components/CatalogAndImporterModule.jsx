import React, { useMemo, useState } from 'react';
import * as XLSX from 'xlsx';
import {
  Package,
  Upload,
  FileSpreadsheet,
  Plus,
  CheckCircle2,
  AlertCircle,
  Download,
  Edit3,
  Shield,
  Trash2,
  Eraser,
  History,
  FileCode2,
} from 'lucide-react';
import { usePosNuevo } from '../store/PosNuevoContext';
import ImportXmlPurchaseModal from './ImportXmlPurchaseModal';
import {
  CABYS_CATALOGO_FARMACIA,
  CODIGOS_IMPUESTO_V44,
  formatCRC,
  getTarifaRateByCode,
  TARIFAS_IVA_V44,
  TIPOS_EXONERACION_V44,
  UNIDADES_MEDIDA_HACIENDA,
} from '../data/haciendaConstants';

const EMPTY_FORM = {
  id: '',
  codigo: '',
  descripcion: '',
  categoria: 'Analgésicos',
  cabys: '3526000010100',
  unidad: 'Caja',
  impuestoCodigo: '01',
  tarifaIvaCodigo: '03',
  tarifaIva: 2,
  costoAnterior: 0,
  costoActual: 0,
  precioCompetencia: 0,
  precios: { detalle: 0, mayorista: 0, especial: 0 },
  descuentoMaxAutorizado: 10,
  margenMinimoPct: 18,
  stockSucursal: 0,
  stockBodega: 0,
  alertaStockMinimo: 15,
  ventas90Dias: 0,
  exoneracion: {
    activa: false,
    tipoDocumento: '04',
    numeroDocumento: '',
    institucion: '',
    fecha: '',
    porcentaje: 0,
  },
  historialCostos: [],
};

export default function CatalogAndImporterModule() {
  const {
    data,
    upsertProduct,
    deleteProduct,
    clearProductsCatalog,
    resetProductsKeepNamesOnlyWithBackup,
    resetPreciosYStockCeroWithBackup,
    restoreProductsBackup,
    hasProductsBackup,
    importProductsBulk,
    notify,
  } = usePosNuevo();
  const [subTab, setSubTab] = useState('catalogo'); // 'catalogo' | 'importador'
  const [editingForm, setEditingForm] = useState(null);
  const [cabysQuery, setCabysQuery] = useState('');
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);
  const [confirmKeepNamesOpen, setConfirmKeepNamesOpen] = useState(false);
  const [xmlModalOpen, setXmlModalOpen] = useState(false);

  // Excel/CSV Importer state
  const [rawRows, setRawRows] = useState([]);
  const [headers, setHeaders] = useState([]);
  const [fileName, setFileName] = useState('');
  const [replaceExisting, setReplaceExisting] = useState(false);
  const [mapping, setMapping] = useState({
    codigo: '',
    descripcion: '',
    categoria: '',
    cabys: '',
    costoActual: '',
    precioDetalle: '',
    precioMayorista: '',
    stockSucursal: '',
    stockBodega: '',
    alertaStockMinimo: '',
    tarifaIva: '',
  });

  const cabysMatches = useMemo(() => {
    const q = cabysQuery.trim().toLowerCase();
    if (!q) return CABYS_CATALOGO_FARMACIA.slice(0, 6);
    return CABYS_CATALOGO_FARMACIA.filter(
      (c) => c.code.includes(q) || c.desc.toLowerCase().includes(q)
    );
  }, [cabysQuery]);

  const handleSaveProduct = (e) => {
    e.preventDefault();
    const cleanCabys = String(editingForm.cabys || '').replace(/\D/g, '');
    if (cleanCabys.length !== 13) {
      notify('El código CAByS debe tener exactamente 13 dígitos numéricos (Requisito Hacienda v4.4).', 'error');
      return;
    }
    if (!editingForm.codigo.trim() || !editingForm.descripcion.trim()) {
      notify('Código y Descripción son obligatorios.', 'error');
      return;
    }
    upsertProduct({
      ...editingForm,
      cabys: cleanCabys,
      tarifaIva: getTarifaRateByCode(editingForm.tarifaIvaCodigo),
      costoActual: Number(editingForm.costoActual) || 0,
      stockSucursal: Number(editingForm.stockSucursal) || 0,
      stockBodega: Number(editingForm.stockBodega) || 0,
      alertaStockMinimo: Math.max(0, Number(editingForm.alertaStockMinimo ?? 15) || 0),
      ventas90Dias: Number(editingForm.ventas90Dias) || 0,
      precios: {
        detalle: Number(editingForm.precios?.detalle) || 0,
        mayorista: Number(editingForm.precios?.mayorista) || 0,
        especial: Number(editingForm.precios?.especial) || 0,
      },
    });
    setEditingForm(null);
  };

  // Excel / CSV Reader
  const handleFileUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFileName(file.name);

    const reader = new FileReader();
    reader.onload = (evt) => {
      try {
        const wb = XLSX.read(evt.target.result, { type: 'array' });
        const ws = wb.Sheets[wb.SheetNames[0]];
        const json = XLSX.utils.sheet_to_json(ws, { defval: '' });
        if (!json.length) {
          notify('El archivo no contiene filas de datos.', 'warning');
          return;
        }
        const cols = Object.keys(json[0]);
        setHeaders(cols);
        setRawRows(json);

        // Smart auto-mapping for LISTA.xlsx
        const findCol = (patterns) =>
          cols.find((c) => patterns.some((p) => c.toLowerCase().includes(p))) || '';

        setMapping({
          codigo: findCol(['cod', 'sku', 'barcode', 'barra', 'id']),
          descripcion: findCol(['desc', 'nombre', 'producto', 'articulo']),
          categoria: findCol(['cat', 'linea', 'grupo', 'familia']),
          cabys: findCol(['cabys']),
          costoActual: findCol(['costo', 'compra']),
          precioDetalle: findCol(['precio', 'detalle', 'venta', 'pvp']),
          precioMayorista: findCol(['mayorista', 'mayoreo']),
          stockSucursal: findCol(['existencia', 'stock', 'sucursal', 'cant']),
          stockBodega: findCol(['bodega', 'cedis']),
          alertaStockMinimo: findCol(['minimo', 'alerta', 'reorden']),
          tarifaIva: findCol(['iva', 'impuesto']),
        });
        notify(`Archivo ${file.name} leído (${json.length} filas). Verifica el mapeo de columnas.`, 'info');
      } catch (err) {
        notify(`Error al leer Excel/CSV: ${err.message}`, 'error');
      }
    };
    reader.readAsArrayBuffer(file);
  };

  const handleConfirmImport = () => {
    if (!rawRows.length) return;
    const mapped = rawRows.map((row, idx) => {
      const ivaVal = Number(row[mapping.tarifaIva]);
      let tarifaCode = '03';
      if (ivaVal === 0) tarifaCode = '01';
      else if (ivaVal === 1) tarifaCode = '02';
      else if (ivaVal === 2) tarifaCode = '03';
      else if (ivaVal === 4) tarifaCode = '04';
      else if (ivaVal === 13) tarifaCode = '08';

      return {
        codigo: mapping.codigo ? row[mapping.codigo] : `IMP-${idx + 1}`,
        descripcion: mapping.descripcion ? row[mapping.descripcion] : `Producto ${idx + 1}`,
        categoria: mapping.categoria ? row[mapping.categoria] : 'General',
        cabys: mapping.cabys ? row[mapping.cabys] : '3526000010100',
        costoActual: mapping.costoActual ? Number(row[mapping.costoActual]) || 0 : 0,
        precioDetalle: mapping.precioDetalle ? Number(row[mapping.precioDetalle]) || 0 : 0,
        precioMayorista: mapping.precioMayorista ? Number(row[mapping.precioMayorista]) || 0 : 0,
        stockSucursal: mapping.stockSucursal ? Number(row[mapping.stockSucursal]) || 0 : 0,
        stockBodega: mapping.stockBodega ? Number(row[mapping.stockBodega]) || 0 : 0,
        alertaStockMinimo: mapping.alertaStockMinimo ? Number(row[mapping.alertaStockMinimo]) || 15 : 15,
        tarifaIvaCodigo: tarifaCode,
        tarifaIva: Number.isFinite(ivaVal) && mapping.tarifaIva ? ivaVal : getTarifaRateByCode(tarifaCode),
      };
    });

    importProductsBulk(mapped, replaceExisting);
    setRawRows([]);
    setHeaders([]);
    setFileName('');
    setSubTab('catalogo');
  };

  const handleDownloadTemplate = () => {
    const sample = [
      {
        Codigo: 'FARM-101',
        Descripcion: 'Loratadina 10mg Caja x 10 Tabletas',
        Categoria: 'Antialérgicos',
        CAByS: '3526000060100',
        Costo: 1200,
        Precio_Detalle: 2200,
        Precio_Mayorista: 1900,
        Existencia_Sucursal: 25,
        Existencia_Bodega: 40,
        IVA: 2,
      },
      {
        Codigo: 'DERM-202',
        Descripcion: 'Gel Limpiador Facial 200mL',
        Categoria: 'Dermocosmética',
        CAByS: '3532300010100',
        Costo: 7500,
        Precio_Detalle: 12900,
        Precio_Mayorista: 11000,
        Existencia_Sucursal: 12,
        Existencia_Bodega: 10,
        IVA: 13,
      },
    ];
    const ws = XLSX.utils.json_to_sheet(sample);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'LISTA');
    XLSX.writeFile(wb, 'LISTA.xlsx');
  };

  return (
    <div className="space-y-4">
      {/* Sub-tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-xl bg-slate-200/70 p-1">
          <button
            onClick={() => setSubTab('catalogo')}
            className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-bold transition ${
              subTab === 'catalogo' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
            }`}
          >
            <Package className="h-4 w-4 text-emerald-600" /> Catálogo v4.4 ({data.productos.length})
          </button>
          <button
            onClick={() => setSubTab('importador')}
            className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-bold transition ${
              subTab === 'importador' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
            }`}
          >
            <FileSpreadsheet className="h-4 w-4 text-indigo-600" /> Importador Excel/CSV (LISTA.xlsx)
          </button>
        </div>

        {subTab === 'catalogo' && (
          <div className="flex flex-wrap items-center gap-2">
            {hasProductsBackup && (
              <button
                onClick={restoreProductsBackup}
                className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-bold text-emerald-700 hover:bg-emerald-100"
                title="Restaurar el último respaldo guardado de productos"
              >
                <History className="h-4 w-4" /> Restaurar Backup
              </button>
            )}
            {data.productos.length > 0 && (
              <>
                <button
                  onClick={resetPreciosYStockCeroWithBackup}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-200 bg-indigo-50 px-3 py-2 text-xs font-bold text-indigo-800 hover:bg-indigo-100"
                  title="Crea backup automático y deja en 0 únicamente los precios y existencias conservando nombres y datos"
                >
                  <Eraser className="h-4 w-4" /> Precios y Stock en 0
                </button>
                <button
                  onClick={() => setConfirmKeepNamesOpen(true)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-bold text-amber-800 hover:bg-amber-100"
                  title="Crea backup automático y limpia precios, stock y códigos dejando solo ID y Nombre"
                >
                  <Eraser className="h-4 w-4" /> Limpiar Datos (Solo Nombre + Backup)
                </button>
                <button
                  onClick={() => setConfirmClearOpen(true)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-bold text-rose-700 hover:bg-rose-100"
                  title="Eliminar todos los productos de prueba para ingresar manualmente"
                >
                  <Trash2 className="h-4 w-4" /> Vaciar Catálogo
                </button>
              </>
            )}
            <button
              onClick={() => setXmlModalOpen(true)}
              className="pn-btn-indigo inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold"
            >
              <FileCode2 className="h-4 w-4" /> Importar Factura XML
            </button>
            <button
              onClick={() => setEditingForm(structuredClone(EMPTY_FORM))}
              className="pn-btn-primary inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold"
            >
              <Plus className="h-4 w-4" /> Nuevo Producto v4.4
            </button>
          </div>
        )}
      </div>

      {subTab === 'importador' ? (
        /* Excel / CSV Importer */
        <div className="pn-card p-5 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-slate-900">Importador Masivo Excel / CSV (LISTA.xlsx)</h2>
              <p className="text-xs text-slate-500">
                Sube tu archivo de catálogo, mapea las columnas y carga productos al entorno aislado de pruebas.
              </p>
            </div>
            <button
              onClick={handleDownloadTemplate}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
            >
              <Download className="h-4 w-4 text-emerald-600" /> Descargar Plantilla LISTA.xlsx
            </button>
          </div>

          <label className="flex flex-col items-center justify-center rounded-2xl border-2 border-dashed border-slate-300 bg-slate-50 p-8 text-center cursor-pointer hover:border-emerald-400 hover:bg-emerald-50/30 transition">
            <Upload className="h-8 w-8 text-emerald-600 mb-2" />
            <span className="text-sm font-bold text-slate-800">
              {fileName ? `Archivo cargado: ${fileName} (${rawRows.length} filas)` : 'Haz clic para seleccionar LISTA.xlsx o archivo CSV'}
            </span>
            <span className="text-xs text-slate-500 mt-1">Formatos soportados: .xlsx, .xls, .csv</span>
            <input type="file" accept=".xlsx,.xls,.csv" onChange={handleFileUpload} className="hidden" />
          </label>

          {headers.length > 0 && (
            <div className="space-y-4">
              <h3 className="text-sm font-bold text-slate-900">Mapeo de Columnas</h3>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
                {[
                  { key: 'codigo', label: 'Código / SKU *' },
                  { key: 'descripcion', label: 'Descripción *' },
                  { key: 'categoria', label: 'Categoría' },
                  { key: 'cabys', label: 'CAByS (13 díg.)' },
                  { key: 'costoActual', label: 'Costo' },
                  { key: 'precioDetalle', label: 'Precio Detalle' },
                  { key: 'precioMayorista', label: 'Precio Mayorista' },
                  { key: 'stockSucursal', label: 'Stock Sucursal' },
                  { key: 'stockBodega', label: 'Stock Bodega' },
                  { key: 'alertaStockMinimo', label: 'Aviso Stock Mínimo' },
                  { key: 'tarifaIva', label: 'Tarifa IVA (%)' },
                ].map((field) => (
                  <div key={field.key}>
                    <label className="block text-[11px] font-bold text-slate-600 mb-1">{field.label}</label>
                    <select
                      value={mapping[field.key]}
                      onChange={(e) => setMapping({ ...mapping, [field.key]: e.target.value })}
                      className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
                    >
                      <option value="">-- Omitir --</option>
                      {headers.map((h) => (
                        <option key={h} value={h}>
                          {h}
                        </option>
                      ))}
                    </select>
                  </div>
                ))}
              </div>

              {/* Preview Table */}
              <div className="overflow-x-auto rounded-xl border border-slate-200">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 text-slate-600">
                    <tr>
                      <th className="px-3 py-2 font-bold">Código</th>
                      <th className="px-3 py-2 font-bold">Descripción</th>
                      <th className="px-3 py-2 font-bold">CAByS</th>
                      <th className="px-3 py-2 font-bold text-right">Costo</th>
                      <th className="px-3 py-2 font-bold text-right">Precio Detalle</th>
                      <th className="px-3 py-2 font-bold text-right">Existencia</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {rawRows.slice(0, 6).map((row, idx) => (
                      <tr key={idx}>
                        <td className="px-3 py-2 font-mono">{row[mapping.codigo] || '-'}</td>
                        <td className="px-3 py-2 font-semibold">{row[mapping.descripcion] || '-'}</td>
                        <td className="px-3 py-2 font-mono">{row[mapping.cabys] || '3526000010100'}</td>
                        <td className="px-3 py-2 text-right font-mono">{row[mapping.costoActual] || 0}</td>
                        <td className="px-3 py-2 text-right font-mono">{row[mapping.precioDetalle] || 0}</td>
                        <td className="px-3 py-2 text-right font-mono">{row[mapping.stockSucursal] || 0}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3">
                <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={replaceExisting}
                    onChange={(e) => setReplaceExisting(e.target.checked)}
                  />
                  Reemplazar catálogo actual completo (si no se marca, se combinan/actualizan por código)
                </label>

                <button
                  onClick={handleConfirmImport}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-5 py-2.5 text-xs font-bold text-white hover:bg-emerald-700 shadow-sm"
                >
                  <CheckCircle2 className="h-4 w-4" /> Importar {rawRows.length} Productos al Sandbox
                </button>
              </div>
            </div>
          )}
        </div>
      ) : (
        /* Catalog Table */
        <div className="pn-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                <tr>
                  <th className="px-3.5 py-3 font-bold">Producto / Unidad</th>
                  <th className="px-3 py-3 font-bold">CAByS (13 dígitos)</th>
                  <th className="px-3 py-3 font-bold">Impuesto / IVA v4.4</th>
                  <th className="px-3 py-3 font-bold text-right">Costo / Detalle</th>
                  <th className="px-3 py-3 font-bold text-right">Stock (Suc + Bod)</th>
                  <th className="px-3 py-3 font-bold text-center">Exoneración</th>
                  <th className="px-3 py-3 font-bold text-right">Editar</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.productos.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-4 py-12 text-center">
                      <Package className="mx-auto mb-2 h-10 w-10 text-slate-300" />
                      <p className="text-sm font-bold text-slate-700">El catálogo de productos está vacío</p>
                      <p className="mt-1 text-xs text-slate-500">
                        Ya puedes empezar a ingresar tus productos manualmente o importarlos desde Excel.
                      </p>
                      <button
                        onClick={() => setEditingForm(structuredClone(EMPTY_FORM))}
                        className="pn-btn-primary mt-4 inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold"
                      >
                        <Plus className="h-4 w-4" /> Agregar Primer Producto Manualmente
                      </button>
                    </td>
                  </tr>
                ) : (
                data.productos.map((p) => {
                  const cabysOk = String(p.cabys || '').length === 13;
                  return (
                    <tr key={p.id} className="hover:bg-slate-50/70">
                      <td className="px-3.5 py-3">
                        <div className="font-bold text-slate-900">{p.descripcion}</div>
                        <div className="text-[11px] text-slate-500">
                          {p.codigo} • {p.categoria} • Unidad: <strong>{p.unidad}</strong>
                        </div>
                      </td>
                      <td className="px-3 py-3 font-mono">
                        <span
                          className={`inline-flex items-center gap-1 rounded-lg px-2 py-0.5 text-[11px] font-bold ${
                            cabysOk ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-100 text-rose-700'
                          }`}
                        >
                          {cabysOk ? <CheckCircle2 className="h-3 w-3" /> : <AlertCircle className="h-3 w-3" />}
                          {p.cabys || 'Sin CAByS'}
                        </span>
                      </td>
                      <td className="px-3 py-3">
                        <div className="font-semibold text-slate-800">
                          Cód {p.impuestoCodigo} • Tarifa {p.tarifaIvaCodigo} ({p.tarifaIva}%)
                        </div>
                      </td>
                      <td className="px-3 py-3 text-right font-mono">
                        <div className="text-[10px] text-slate-400">C: {formatCRC(p.costoActual)}</div>
                        <div className="font-bold text-slate-900">P: {formatCRC(p.precios?.detalle)}</div>
                      </td>
                      <td className="px-3 py-3 text-right font-mono">
                        <div className="font-bold text-slate-800">
                          {p.stockSucursal} + {p.stockBodega}
                        </div>
                        <div
                          className={`text-[10px] font-semibold ${
                            Number(p.stockSucursal || 0) <= Number(p.alertaStockMinimo ?? 15)
                              ? 'text-amber-700'
                              : 'text-slate-400'
                          }`}
                        >
                          Aviso ≤ {p.alertaStockMinimo ?? 15} u.
                        </div>
                      </td>
                      <td className="px-3 py-3 text-center">
                        {p.exoneracion?.activa ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-indigo-100 px-2 py-0.5 text-[10px] font-bold text-indigo-800">
                            <Shield className="h-3 w-3" /> {p.exoneracion.porcentaje}% Exo.
                          </span>
                        ) : (
                          <span className="text-slate-400">—</span>
                        )}
                      </td>
                      <td className="px-3 py-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            onClick={() => setEditingForm(structuredClone(p))}
                            className="pn-btn-outline inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-[11px] font-bold"
                          >
                            <Edit3 className="h-3.5 w-3.5" /> Editar
                          </button>
                          <button
                            onClick={() => deleteProduct(p.id)}
                            className="rounded-lg border border-rose-200 bg-rose-50 p-1.5 text-rose-600 hover:bg-rose-100"
                            title="Eliminar producto"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                }))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Modal de confirmación: Limpiar Datos Operativos (Solo Nombre + Backup) */}
      {confirmKeepNamesOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl bg-white p-5 shadow-2xl space-y-4">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-amber-700">
                <Eraser className="h-5 w-5" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  ¿Limpiar datos operativos conservando solo ID y Nombre?
                </h3>
                <p className="mt-1 text-xs text-slate-600 leading-relaxed">
                  Antes de aplicar el cambio, se <strong>descargará un archivo JSON de respaldo</strong> y se guardará
                  una copia local para restaurar con un clic. Se mantendrán los{' '}
                  <strong>{data.productos.length} productos</strong> con su <strong>ID y Nombre</strong>, y se pondrán
                  en <code>0</code> / vacíos los precios, costos, stock, impuestos, CAByS y categorías.
                </p>
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmKeepNamesOpen(false)}
                className="pn-btn-outline rounded-xl px-4 py-2 text-xs font-bold"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={() => {
                  resetProductsKeepNamesOnlyWithBackup();
                  setConfirmKeepNamesOpen(false);
                }}
                className="rounded-xl bg-amber-600 px-4 py-2 text-xs font-bold text-white hover:bg-amber-700"
              >
                Crear Backup y Limpiar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal de confirmación: Vaciar Catálogo */}
      {confirmClearOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl bg-white p-5 shadow-2xl space-y-4">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-rose-100 text-rose-600">
                <Trash2 className="h-5 w-5" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-slate-900">¿Eliminar todos los productos del catálogo?</h3>
                <p className="mt-1 text-xs text-slate-600 leading-relaxed">
                  Se borrarán los <strong>{data.productos.length} productos</strong> actuales del Sandbox para que
                  puedas empezar a ingresar tus artículos manualmente desde cero. (Tu POS de producción no se toca).
                </p>
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmClearOpen(false)}
                className="pn-btn-outline rounded-xl px-4 py-2 text-xs font-bold"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={() => {
                  clearProductsCatalog();
                  setConfirmClearOpen(false);
                }}
                className="rounded-xl bg-rose-600 px-4 py-2 text-xs font-bold text-white hover:bg-rose-700"
              >
                Sí, Vaciar Catálogo
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Product Modal (v4.4 fields: CAByS, IVA, Units, Exoneration) */}
      {editingForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-3 backdrop-blur-sm">
          <form
            onSubmit={handleSaveProduct}
            className="w-full max-w-2xl max-h-[92vh] overflow-y-auto rounded-2xl bg-white p-5 shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h3 className="text-base font-bold text-slate-900">
                {editingForm.id ? 'Editar Producto (Requisitos v4.4)' : 'Nuevo Producto (Requisitos v4.4)'}
              </h3>
              <button
                type="button"
                onClick={() => setEditingForm(null)}
                className="text-xs font-bold text-slate-500 hover:text-slate-800"
              >
                Cerrar
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">Código / SKU *</label>
                <input
                  type="text"
                  required
                  value={editingForm.codigo}
                  onChange={(e) => setEditingForm({ ...editingForm, codigo: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs font-mono"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-bold text-slate-600 mb-1">Descripción *</label>
                <input
                  type="text"
                  required
                  value={editingForm.descripcion}
                  onChange={(e) => setEditingForm({ ...editingForm, descripcion: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">Categoría</label>
                <input
                  type="text"
                  value={editingForm.categoria}
                  onChange={(e) => setEditingForm({ ...editingForm, categoria: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">Unidad de Medida (Hacienda)</label>
                <select
                  value={editingForm.unidad}
                  onChange={(e) => setEditingForm({ ...editingForm, unidad: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
                >
                  {UNIDADES_MEDIDA_HACIENDA.map((u) => (
                    <option key={u.code} value={u.code}>
                      {u.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">
                  Código CAByS (13 dígitos) *{' '}
                  <span
                    className={
                      String(editingForm.cabys || '').replace(/\D/g, '').length === 13
                        ? 'text-emerald-600'
                        : 'text-rose-600'
                    }
                  >
                    ({String(editingForm.cabys || '').replace(/\D/g, '').length}/13)
                  </span>
                </label>
                <input
                  type="text"
                  maxLength={13}
                  value={editingForm.cabys}
                  onChange={(e) => {
                    const v = e.target.value.replace(/\D/g, '').slice(0, 13);
                    setEditingForm({ ...editingForm, cabys: v });
                    setCabysQuery(v);
                  }}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs font-mono"
                />
              </div>
            </div>

            {/* CAByS Autocomplete Helper */}
            <div className="rounded-xl bg-slate-50 border border-slate-200 p-2.5 space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-bold text-slate-600">Buscador rápido CAByS Farmacia:</span>
                <input
                  type="text"
                  placeholder="Filtrar CAByS por palabra (ej: antibiótico, solar)..."
                  value={cabysQuery}
                  onChange={(e) => setCabysQuery(e.target.value)}
                  className="w-60 rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11px]"
                />
              </div>
              <div className="flex flex-wrap gap-1.5 max-h-24 overflow-y-auto">
                {cabysMatches.map((c) => (
                  <button
                    key={c.code}
                    type="button"
                    onClick={() =>
                      setEditingForm({
                        ...editingForm,
                        cabys: c.code,
                        tarifaIvaCodigo: c.ivaCode,
                        tarifaIva: c.ivaRate,
                      })
                    }
                    className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-[10px] text-left hover:border-emerald-400"
                  >
                    <strong className="font-mono text-emerald-700">{c.code}</strong> — {c.desc} ({c.ivaRate}%)
                  </button>
                ))}
              </div>
            </div>

            {/* Taxes */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">Código de Impuesto v4.4</label>
                <select
                  value={editingForm.impuestoCodigo}
                  onChange={(e) => setEditingForm({ ...editingForm, impuestoCodigo: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
                >
                  {CODIGOS_IMPUESTO_V44.map((imp) => (
                    <option key={imp.code} value={imp.code}>
                      {imp.code} - {imp.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">Tarifa IVA v4.4</label>
                <select
                  value={editingForm.tarifaIvaCodigo}
                  onChange={(e) =>
                    setEditingForm({
                      ...editingForm,
                      tarifaIvaCodigo: e.target.value,
                      tarifaIva: getTarifaRateByCode(e.target.value),
                    })
                  }
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
                >
                  {TARIFAS_IVA_V44.map((t) => (
                    <option key={t.code} value={t.code}>
                      {t.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Costs, Prices & Stock */}
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">Costo (₡)</label>
                <input
                  type="number"
                  value={editingForm.costoActual}
                  onChange={(e) => setEditingForm({ ...editingForm, costoActual: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 px-2.5 py-1.5 text-xs font-mono"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">
                  {data.listasPrecios?.[0]?.nombre || 'Detalle'}
                </label>
                <input
                  type="number"
                  value={editingForm.precios.detalle}
                  onChange={(e) =>
                    setEditingForm({
                      ...editingForm,
                      precios: { ...editingForm.precios, detalle: e.target.value },
                    })
                  }
                  className="w-full rounded-xl border border-slate-200 px-2.5 py-1.5 text-xs font-mono"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">
                  {data.listasPrecios?.[1]?.nombre || 'Mayorista'}
                </label>
                <input
                  type="number"
                  value={editingForm.precios.mayorista}
                  onChange={(e) =>
                    setEditingForm({
                      ...editingForm,
                      precios: { ...editingForm.precios, mayorista: e.target.value },
                    })
                  }
                  className="w-full rounded-xl border border-slate-200 px-2.5 py-1.5 text-xs font-mono"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">
                  {data.listasPrecios?.[2]?.nombre || 'Especial'}
                </label>
                <input
                  type="number"
                  value={editingForm.precios.especial}
                  onChange={(e) =>
                    setEditingForm({
                      ...editingForm,
                      precios: { ...editingForm.precios, especial: e.target.value },
                    })
                  }
                  className="w-full rounded-xl border border-slate-200 px-2.5 py-1.5 text-xs font-mono"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">Stock Sucursal</label>
                <input
                  type="number"
                  value={editingForm.stockSucursal}
                  onChange={(e) => setEditingForm({ ...editingForm, stockSucursal: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 px-2.5 py-1.5 text-xs font-mono"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">Stock Bodega</label>
                <input
                  type="number"
                  value={editingForm.stockBodega}
                  onChange={(e) => setEditingForm({ ...editingForm, stockBodega: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 px-2.5 py-1.5 text-xs font-mono"
                />
              </div>
            </div>

            {/* Configuración de Aviso de Stock Bajo */}
            <div className="rounded-xl border border-amber-200 bg-amber-50/40 p-3 flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="text-xs font-bold text-amber-900">Alerta de Stock Bajo (Aviso por Artículo)</div>
                <div className="text-[11px] text-amber-800/80">
                  Define cuándo avisarte en el Centro de Alertas y en caja al facturar.
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <div className="flex items-center gap-1.5 rounded-xl border border-amber-300 bg-white px-2.5 py-1">
                  <span className="text-[11px] font-semibold text-slate-600">Avisar ≤</span>
                  <input
                    type="number"
                    min={0}
                    max={9999}
                    value={editingForm.alertaStockMinimo ?? 15}
                    onChange={(e) => setEditingForm({ ...editingForm, alertaStockMinimo: e.target.value })}
                    className="w-16 text-center font-mono text-xs font-extrabold text-slate-900 border-0 focus:ring-0"
                  />
                  <span className="text-[11px] font-semibold text-slate-500">u.</span>
                </div>
                <div className="flex items-center gap-1">
                  {[10, 15, 20, 30, 50].map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setEditingForm({ ...editingForm, alertaStockMinimo: preset })}
                      className={`rounded-lg px-2 py-1 text-[11px] font-bold transition ${
                        Number(editingForm.alertaStockMinimo ?? 15) === preset
                          ? 'bg-amber-600 text-white shadow-sm'
                          : 'border border-amber-200 bg-white text-amber-800 hover:bg-amber-100'
                      }`}
                    >
                      {preset}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Exoneration Section (v4.4) */}
            <div className="rounded-xl border border-indigo-200 bg-indigo-50/40 p-3 space-y-2.5">
              <label className="inline-flex items-center gap-2 text-xs font-bold text-indigo-900 cursor-pointer">
                <input
                  type="checkbox"
                  checked={!!editingForm.exoneracion?.activa}
                  onChange={(e) =>
                    setEditingForm({
                      ...editingForm,
                      exoneracion: { ...editingForm.exoneracion, activa: e.target.checked },
                    })
                  }
                />
                Aplicar Exoneración Tributaria (Hacienda v4.4)
              </label>

              {editingForm.exoneracion?.activa && (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <select
                    value={editingForm.exoneracion.tipoDocumento}
                    onChange={(e) =>
                      setEditingForm({
                        ...editingForm,
                        exoneracion: { ...editingForm.exoneracion, tipoDocumento: e.target.value },
                      })
                    }
                    className="rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs"
                  >
                    {TIPOS_EXONERACION_V44.map((t) => (
                      <option key={t.code} value={t.code}>
                        {t.label}
                      </option>
                    ))}
                  </select>
                  <input
                    type="text"
                    placeholder="Número de Documento"
                    value={editingForm.exoneracion.numeroDocumento}
                    onChange={(e) =>
                      setEditingForm({
                        ...editingForm,
                        exoneracion: { ...editingForm.exoneracion, numeroDocumento: e.target.value },
                      })
                    }
                    className="rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs"
                  />
                  <input
                    type="text"
                    placeholder="Institución emisora"
                    value={editingForm.exoneracion.institucion}
                    onChange={(e) =>
                      setEditingForm({
                        ...editingForm,
                        exoneracion: { ...editingForm.exoneracion, institucion: e.target.value },
                      })
                    }
                    className="rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs"
                  />
                  <input
                    type="date"
                    value={editingForm.exoneracion.fecha}
                    onChange={(e) =>
                      setEditingForm({
                        ...editingForm,
                        exoneracion: { ...editingForm.exoneracion, fecha: e.target.value },
                      })
                    }
                    className="rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs"
                  />
                  <input
                    type="number"
                    min={0}
                    max={13}
                    placeholder="% Exonerado"
                    value={editingForm.exoneracion.porcentaje}
                    onChange={(e) =>
                      setEditingForm({
                        ...editingForm,
                        exoneracion: { ...editingForm.exoneracion, porcentaje: Number(e.target.value) },
                      })
                    }
                    className="rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs font-mono"
                  />
                </div>
              )}
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditingForm(null)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-bold text-slate-600"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="rounded-xl bg-emerald-600 px-5 py-2 text-xs font-bold text-white hover:bg-emerald-700"
              >
                Guardar Producto v4.4
              </button>
            </div>
          </form>
        </div>
      )}
      <ImportXmlPurchaseModal isOpen={xmlModalOpen} onClose={() => setXmlModalOpen(false)} />
    </div>
  );
}
