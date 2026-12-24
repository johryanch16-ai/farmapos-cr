import React, { useMemo, useState } from 'react';
import * as XLSX from 'xlsx';
import {
  ClipboardCheck,
  ArrowLeftRight,
  Search,
  Plus,
  Save,
  Trash2,
  CheckCircle2,
  XCircle,
  Printer,
  Upload,
  Download,
  FileSpreadsheet,
} from 'lucide-react';
import { usePosNuevo } from '../store/PosNuevoContext';
import { formatCRC } from '../data/haciendaConstants';

function createEmptyAjuste() {
  return {
    id: `AJ-${Date.now().toString().slice(-5)}`,
    bodega: 'Sucursal',
    estado: 'Borrador',
    fecha: new Date().toISOString().slice(0, 10),
    tipo: 'ENTRADA', // 'ENTRADA' | 'SALIDA'
    comentario: '',
    lineas: [],
  };
}

export default function InventoryAdjustmentsModule() {
  const {
    data,
    saveAjusteInventario,
    deleteAjusteInventario,
    applyAjusteInventario,
    applyTomaFisica,
    notify,
  } = usePosNuevo();

  const [subTab, setSubTab] = useState('ajustes'); // 'ajustes' | 'toma'
  const [ajuste, setAjuste] = useState(createEmptyAjuste);
  const [searchModalOpen, setSearchModalOpen] = useState(false);

  // Quick capture bar state
  const [captureCode, setCaptureCode] = useState('');
  const [selectedProd, setSelectedProd] = useState(null);
  const [captureQty, setCaptureQty] = useState(1);
  const [captureCost, setCaptureCost] = useState(0);

  // Toma Física state
  const [tfBodega, setTfBodega] = useState('Sucursal');
  const [tfCategoria, setTfCategoria] = useState('Todas');
  const [tfComentario, setTfComentario] = useState('');
  const [conteosMap, setConteosMap] = useState({});

  const categorias = useMemo(() => ['Todas', ...(data.categorias || [])], [data.categorias]);

  const prodMatches = useMemo(() => {
    const q = captureCode.trim().toLowerCase();
    if (!q || selectedProd) return [];
    return data.productos
      .filter(
        (p) =>
          p.codigo.toLowerCase().includes(q) ||
          p.descripcion.toLowerCase().includes(q)
      )
      .slice(0, 6);
  }, [captureCode, data.productos, selectedProd]);

  const getExistenciaEnBodega = (prod, bod) =>
    bod === 'Sucursal' ? Number(prod.stockSucursal) || 0 : Number(prod.stockBodega) || 0;

  const handleSelectCaptureProd = (prod) => {
    setSelectedProd(prod);
    setCaptureCode(prod.codigo);
    setCaptureCost(Number(prod.costoActual) || 0);
    setCaptureQty(1);
  };

  const handleAddLine = () => {
    if (!selectedProd) {
      notify('Selecciona un artículo válido antes de agregarlo.', 'warning');
      return;
    }
    const qtyAbs = Math.max(1, Math.abs(Number(captureQty) || 1));
    const cost = Math.max(0, Number(captureCost) || 0);
    setAjuste((prev) => ({
      ...prev,
      lineas: [
        ...prev.lineas,
        {
          productId: selectedProd.id,
          codigo: selectedProd.codigo,
          nombre: selectedProd.descripcion,
          cantidad: qtyAbs,
          costoUnitario: cost,
        },
      ],
    }));
    setSelectedProd(null);
    setCaptureCode('');
    setCaptureQty(1);
    setCaptureCost(0);
  };

  const removeLine = (idx) => {
    if (ajuste.estado === 'Aplicado') return;
    setAjuste((prev) => ({
      ...prev,
      lineas: prev.lineas.filter((_, i) => i !== idx),
    }));
  };

  const totals = useMemo(() => {
    const sign = ajuste.tipo === 'SALIDA' ? -1 : 1;
    const qtyTotal = ajuste.lineas.reduce((acc, l) => acc + sign * (Number(l.cantidad) || 0), 0);
    const costTotal = ajuste.lineas.reduce(
      (acc, l) => acc + (Number(l.cantidad) || 0) * (Number(l.costoUnitario) || 0),
      0
    );
    return { qtyTotal, costTotal };
  }, [ajuste]);

  const handleSave = () => {
    if (ajuste.lineas.length === 0) {
      notify('Agrega al menos una línea antes de guardar el ajuste.', 'warning');
      return;
    }
    const saved = saveAjusteInventario(ajuste);
    setAjuste(saved);
  };

  const handleApply = () => {
    if (ajuste.estado === 'Aplicado') {
      notify('Este ajuste ya fue aplicado al inventario.', 'info');
      return;
    }
    if (ajuste.lineas.length === 0) {
      notify('Agrega al menos una línea para aplicar el ajuste.', 'warning');
      return;
    }
    applyAjusteInventario(ajuste);
    setAjuste((prev) => ({ ...prev, estado: 'Aplicado' }));
  };

  const handleDelete = () => {
    deleteAjusteInventario(ajuste.id);
    setAjuste(createEmptyAjuste());
  };

  const handleExport = () => {
    const rows = ajuste.lineas.map((l, idx) => ({
      Linea: idx + 1,
      N_Ajuste: ajuste.id,
      Tipo: ajuste.tipo,
      Bodega: ajuste.bodega,
      Fecha: ajuste.fecha,
      Codigo: l.codigo,
      Nombre: l.nombre,
      Cantidad: ajuste.tipo === 'SALIDA' ? -l.cantidad : l.cantidad,
      Costo_Unitario: l.costoUnitario,
      Costo_Total: l.cantidad * l.costoUnitario,
    }));
    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Ajuste');
    XLSX.writeFile(wb, `Ajuste_${ajuste.id}.xlsx`);
    notify('Ajuste exportado a Excel.', 'success');
  };

  const handleImportExcel = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (evt) => {
      try {
        const wb = XLSX.read(evt.target.result, { type: 'array' });
        const ws = wb.Sheets[wb.SheetNames[0]];
        const json = XLSX.utils.sheet_to_json(ws);
        const importedLines = json
          .map((row) => {
            const code = String(row.Codigo || row.codigo || row.SKU || '').trim();
            const prod = data.productos.find((p) => p.codigo.toLowerCase() === code.toLowerCase());
            if (!prod) return null;
            return {
              productId: prod.id,
              codigo: prod.codigo,
              nombre: prod.descripcion,
              cantidad: Math.max(1, Math.abs(Number(row.Cantidad || row.cantidad || 1))),
              costoUnitario: Number(row.Costo_Unitario || row.Costo || prod.costoActual || 0),
            };
          })
          .filter(Boolean);
        if (importedLines.length === 0) {
          notify('No se encontraron códigos coincidentes en el archivo.', 'warning');
          return;
        }
        setAjuste((prev) => ({ ...prev, lineas: [...prev.lineas, ...importedLines] }));
        notify(`Se importaron ${importedLines.length} línea(s) al ajuste.`, 'success');
      } catch (err) {
        notify(`Error al importar archivo: ${err.message}`, 'error');
      }
    };
    reader.readAsArrayBuffer(file);
    e.target.value = '';
  };

  const handlePrint = () => {
    const html = `<!DOCTYPE html><html lang="es"><head><meta charset="UTF-8"/><title>Ajuste ${ajuste.id}</title>
    <style>body{font-family:system-ui,sans-serif;padding:24px;color:#0f172a}table{width:100%;border-collapse:collapse;margin-top:14px}th,td{border-bottom:1px solid #cbd5e1;padding:8px;text-align:left;font-size:12px}.r{text-align:right;font-family:monospace}</style>
    </head><body><h2>Ajuste de Inventario ${ajuste.id} (${ajuste.tipo})</h2>
    <p>Bodega: <b>${ajuste.bodega}</b> | Fecha: <b>${ajuste.fecha}</b> | Estado: <b>${ajuste.estado}</b></p>
    <p>Comentario: ${ajuste.comentario || 'Sin observaciones'}</p>
    <table><thead><tr><th>#</th><th>Código</th><th>Nombre</th><th class="r">Cantidad</th><th class="r">Costo Unit.</th><th class="r">Costo Total</th></tr></thead>
    <tbody>${ajuste.lineas
      .map(
        (l, i) =>
          `<tr><td>${i + 1}</td><td>${l.codigo}</td><td>${l.nombre}</td><td class="r">${
            ajuste.tipo === 'SALIDA' ? -l.cantidad : l.cantidad
          }</td><td class="r">${formatCRC(l.costoUnitario)}</td><td class="r">${formatCRC(
            l.cantidad * l.costoUnitario
          )}</td></tr>`
      )
      .join('')}</tbody></table>
    <h3>Cantidad Total: ${totals.qtyTotal} | Costo Total: ${formatCRC(totals.costTotal)}</h3></body></html>`;
    const w = window.open('', '_blank', 'width=800,height=640');
    if (w) {
      w.document.write(html);
      w.document.close();
      setTimeout(() => w.print(), 250);
    }
  };

  // Toma Física rows
  const tfRows = useMemo(() => {
    return data.productos
      .filter((p) => tfCategoria === 'Todas' || p.categoria === tfCategoria)
      .map((p) => {
        const existenciaSistema = getExistenciaEnBodega(p, tfBodega);
        const rawVal = conteosMap[p.id];
        const conteoFisico = rawVal === undefined || rawVal === '' ? existenciaSistema : Math.max(0, Number(rawVal) || 0);
        const diferencia = conteoFisico - existenciaSistema;
        return {
          productId: p.id,
          codigo: p.codigo,
          nombre: p.descripcion,
          categoria: p.categoria,
          existenciaSistema,
          conteoFisico,
          diferencia,
          costoUnitario: Number(p.costoActual) || 0,
        };
      });
  }, [data.productos, tfBodega, tfCategoria, conteosMap]);

  const tfStats = useMemo(() => {
    const sobrantes = tfRows.filter((r) => r.diferencia > 0).reduce((a, r) => a + r.diferencia, 0);
    const faltantes = tfRows.filter((r) => r.diferencia < 0).reduce((a, r) => a + Math.abs(r.diferencia), 0);
    return { sobrantes, faltantes };
  }, [tfRows]);

  const handleApplyTomaFisica = () => {
    if (tfStats.sobrantes === 0 && tfStats.faltantes === 0) {
      notify('No hay diferencias registradas entre el conteo físico y el sistema.', 'info');
      return;
    }
    applyTomaFisica({
      bodega: tfBodega,
      categoria: tfCategoria,
      comentario: tfComentario,
      conteos: tfRows,
    });
    setConteosMap({});
    setTfComentario('');
  };

  const isApplied = ajuste.estado === 'Aplicado';

  return (
    <div className="space-y-4">
      {/* Sub-navigation */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1 shadow-sm">
          <button
            onClick={() => setSubTab('ajustes')}
            className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-bold transition ${
              subTab === 'ajustes'
                ? 'bg-gradient-to-r from-emerald-600 to-teal-600 text-white shadow-sm'
                : 'text-slate-600 hover:bg-slate-50'
            }`}
          >
            <ArrowLeftRight className="h-4 w-4" /> Ajustes de Inventario
          </button>
          <button
            onClick={() => setSubTab('toma')}
            className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-bold transition ${
              subTab === 'toma'
                ? 'bg-gradient-to-r from-indigo-600 to-violet-600 text-white shadow-sm'
                : 'text-slate-600 hover:bg-slate-50'
            }`}
          >
            <ClipboardCheck className="h-4 w-4" /> Toma Física
          </button>
        </div>
      </div>

      {subTab === 'ajustes' ? (
        <div className="space-y-4">
          {/* Action Toolbar (LDCOM-style complete bar) */}
          <div className="pn-card p-3 flex flex-wrap items-center gap-1.5">
            <button onClick={() => setSearchModalOpen(true)} className="pn-btn-outline inline-flex items-center gap-1 rounded-xl px-3 py-1.5 text-xs font-bold">
              <Search className="h-3.5 w-3.5 text-indigo-600" /> Buscar
            </button>
            <button onClick={() => setAjuste(createEmptyAjuste())} className="pn-btn-outline inline-flex items-center gap-1 rounded-xl px-3 py-1.5 text-xs font-bold">
              <Plus className="h-3.5 w-3.5 text-emerald-600" /> Nuevo
            </button>
            <button onClick={handleSave} disabled={isApplied} className="pn-btn-outline inline-flex items-center gap-1 rounded-xl px-3 py-1.5 text-xs font-bold disabled:opacity-40">
              <Save className="h-3.5 w-3.5 text-slate-700" /> Guardar
            </button>
            <button onClick={handleDelete} className="inline-flex items-center gap-1 rounded-xl border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-bold text-rose-700 hover:bg-rose-100">
              <Trash2 className="h-3.5 w-3.5" /> Eliminar
            </button>
            <button onClick={handleApply} disabled={isApplied} className="pn-btn-primary inline-flex items-center gap-1 rounded-xl px-3.5 py-1.5 text-xs font-extrabold disabled:opacity-40">
              <CheckCircle2 className="h-3.5 w-3.5" /> Aplicar
            </button>
            <button onClick={() => setAjuste(createEmptyAjuste())} className="pn-btn-outline inline-flex items-center gap-1 rounded-xl px-3 py-1.5 text-xs font-bold">
              <XCircle className="h-3.5 w-3.5 text-slate-500" /> Cancelar
            </button>
            <div className="h-5 w-px bg-slate-200 mx-1 hidden sm:block" />
            <button onClick={handlePrint} className="pn-btn-outline inline-flex items-center gap-1 rounded-xl px-3 py-1.5 text-xs font-bold">
              <Printer className="h-3.5 w-3.5 text-slate-600" /> Imprimir
            </button>
            <label className="pn-btn-outline inline-flex items-center gap-1 rounded-xl px-3 py-1.5 text-xs font-bold cursor-pointer">
              <Upload className="h-3.5 w-3.5 text-indigo-600" /> Importar
              <input type="file" accept=".xlsx,.xls,.csv" onChange={handleImportExcel} className="hidden" />
            </label>
            <button onClick={handleExport} className="pn-btn-outline inline-flex items-center gap-1 rounded-xl px-3 py-1.5 text-xs font-bold">
              <Download className="h-3.5 w-3.5 text-emerald-600" /> Exportar
            </button>
          </div>

          {/* Header Fields */}
          <div className="pn-card p-4 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 text-xs">
            <div>
              <label className="block text-[11px] font-bold text-slate-500 mb-1">N° Ajuste</label>
              <input type="text" readOnly value={ajuste.id} className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 font-mono font-bold text-slate-800" />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-500 mb-1">Bodega</label>
              <select
                disabled={isApplied}
                value={ajuste.bodega}
                onChange={(e) => setAjuste({ ...ajuste, bodega: e.target.value })}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 font-bold"
              >
                <option value="Sucursal">Sucursal</option>
                <option value="Bodega">Bodega / CEDIS</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-500 mb-1">Estado</label>
              <div
                className={`rounded-xl px-3 py-2 text-center font-extrabold ${
                  isApplied ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'
                }`}
              >
                {ajuste.estado}
              </div>
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-500 mb-1">Fecha</label>
              <input
                type="date"
                disabled={isApplied}
                value={ajuste.fecha}
                onChange={(e) => setAjuste({ ...ajuste, fecha: e.target.value })}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 font-mono"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-500 mb-1">Tipo</label>
              <select
                disabled={isApplied}
                value={ajuste.tipo}
                onChange={(e) => setAjuste({ ...ajuste, tipo: e.target.value })}
                className={`w-full rounded-xl border px-3 py-2 font-extrabold ${
                  ajuste.tipo === 'SALIDA'
                    ? 'border-rose-300 bg-rose-50 text-rose-700'
                    : 'border-emerald-300 bg-emerald-50 text-emerald-800'
                }`}
              >
                <option value="ENTRADA">Ajuste de Entrada (+)</option>
                <option value="SALIDA">Ajuste de Salida (-)</option>
              </select>
            </div>
            <div className="col-span-2 sm:col-span-3 lg:col-span-1">
              <label className="block text-[11px] font-bold text-slate-500 mb-1">Comentario</label>
              <input
                type="text"
                disabled={isApplied}
                placeholder="Motivo del ajuste..."
                value={ajuste.comentario}
                onChange={(e) => setAjuste({ ...ajuste, comentario: e.target.value })}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2"
              />
            </div>
          </div>

          {/* Article Capture Strip */}
          {!isApplied && (
            <div className="pn-card p-4 grid grid-cols-1 sm:grid-cols-12 gap-3 items-end text-xs">
              <div className="sm:col-span-4 relative">
                <label className="block text-[11px] font-bold text-slate-600 mb-1">Artículo / Código</label>
                <input
                  type="text"
                  placeholder="Escribe código o nombre..."
                  value={captureCode}
                  onChange={(e) => {
                    setCaptureCode(e.target.value);
                    setSelectedProd(null);
                  }}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2"
                />
                {prodMatches.length > 0 && (
                  <div className="absolute left-0 right-0 top-full z-20 mt-1 rounded-xl border border-slate-200 bg-white shadow-xl divide-y divide-slate-100 overflow-hidden">
                    {prodMatches.map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => handleSelectCaptureProd(p)}
                        className="flex w-full items-center justify-between px-3 py-2 text-left text-xs hover:bg-emerald-50"
                      >
                        <span className="font-bold text-slate-900 truncate">
                          <span className="font-mono text-slate-500 mr-1.5">{p.codigo}</span>
                          {p.descripcion}
                        </span>
                        <span className="font-mono text-[11px] text-emerald-700 shrink-0 ml-2">
                          Stock: {getExistenciaEnBodega(p, ajuste.bodega)}
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
              <div className="sm:col-span-3">
                <label className="block text-[11px] font-bold text-slate-600 mb-1">Nombre / Existencia Actual</label>
                <div className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 truncate text-slate-700">
                  {selectedProd
                    ? `${selectedProd.descripcion} (${getExistenciaEnBodega(selectedProd, ajuste.bodega)} u.)`
                    : 'Sin artículo seleccionado'}
                </div>
              </div>
              <div className="sm:col-span-2">
                <label className="block text-[11px] font-bold text-slate-600 mb-1">
                  Cantidad ({ajuste.tipo === 'SALIDA' ? '-' : '+'})
                </label>
                <input
                  type="number"
                  min={1}
                  value={captureQty}
                  onChange={(e) => setCaptureQty(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 font-mono font-bold text-center"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-[11px] font-bold text-slate-600 mb-1">Costo Unitario (₡)</label>
                <input
                  type="number"
                  min={0}
                  value={captureCost}
                  onChange={(e) => setCaptureCost(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 font-mono text-right"
                />
              </div>
              <div className="sm:col-span-1">
                <button
                  type="button"
                  onClick={handleAddLine}
                  className="pn-btn-primary w-full inline-flex items-center justify-center rounded-xl py-2 font-bold"
                  title="Agregar línea"
                >
                  <Plus className="h-4 w-4" />
                </button>
              </div>
            </div>
          )}

          {/* Lines Table + Footer Totals */}
          <div className="pn-card overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200">
                  <tr>
                    <th className="px-3.5 py-3 font-bold">Línea</th>
                    <th className="px-3 py-3 font-bold">Código</th>
                    <th className="px-3 py-3 font-bold">Nombre</th>
                    <th className="px-3 py-3 font-bold text-right">Cantidad</th>
                    <th className="px-3 py-3 font-bold text-right">Costo Unitario</th>
                    <th className="px-3 py-3 font-bold text-right">Costo Total</th>
                    <th className="px-3 py-3"></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {ajuste.lineas.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="px-4 py-10 text-center text-slate-400">
                        Agrega artículos arriba para construir el ajuste de inventario.
                      </td>
                    </tr>
                  ) : (
                    ajuste.lineas.map((l, idx) => (
                      <tr key={idx} className="hover:bg-slate-50/70">
                        <td className="px-3.5 py-2.5 font-mono text-slate-500">{idx + 1}</td>
                        <td className="px-3 py-2.5 font-mono font-bold text-slate-800">{l.codigo}</td>
                        <td className="px-3 py-2.5 font-semibold text-slate-900">{l.nombre}</td>
                        <td
                          className={`px-3 py-2.5 text-right font-mono font-extrabold ${
                            ajuste.tipo === 'SALIDA' ? 'text-rose-600' : 'text-emerald-700'
                          }`}
                        >
                          {ajuste.tipo === 'SALIDA' ? `-${l.cantidad}` : `+${l.cantidad}`}
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono">{formatCRC(l.costoUnitario)}</td>
                        <td className="px-3 py-2.5 text-right font-mono font-bold text-slate-900">
                          {formatCRC(l.cantidad * l.costoUnitario)}
                        </td>
                        <td className="px-3 py-2.5 text-right">
                          {!isApplied && (
                            <button onClick={() => removeLine(idx)} className="text-rose-500 hover:bg-rose-50 p-1 rounded">
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
            <div className="flex flex-wrap items-center justify-end gap-6 border-t border-slate-200 bg-slate-900 px-5 py-3 text-xs text-white">
              <div>
                Cantidad total: <strong className="font-mono text-sm text-emerald-400">{totals.qtyTotal}</strong>
              </div>
              <div>
                Costo total: <strong className="font-mono text-sm text-emerald-400">{formatCRC(totals.costTotal)}</strong>
              </div>
            </div>
          </div>
        </div>
      ) : (
        /* Toma Física */
        <div className="space-y-4">
          <div className="pn-card p-4 flex flex-wrap items-end justify-between gap-3 text-xs">
            <div className="flex flex-wrap items-end gap-3">
              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">Bodega</label>
                <select
                  value={tfBodega}
                  onChange={(e) => setTfBodega(e.target.value)}
                  className="rounded-xl border border-slate-200 bg-white px-3 py-2 font-bold"
                >
                  <option value="Sucursal">Sucursal</option>
                  <option value="Bodega">Bodega / CEDIS</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">Categoría</label>
                <select
                  value={tfCategoria}
                  onChange={(e) => setTfCategoria(e.target.value)}
                  className="rounded-xl border border-slate-200 bg-white px-3 py-2 font-bold"
                >
                  {categorias.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">Observación</label>
                <input
                  type="text"
                  placeholder="Ej. Conteo mensual..."
                  value={tfComentario}
                  onChange={(e) => setTfComentario(e.target.value)}
                  className="w-56 rounded-xl border border-slate-200 bg-white px-3 py-2"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <div className="flex items-center gap-2 font-mono text-xs">
                <span className="rounded-lg bg-emerald-50 border border-emerald-200 px-2.5 py-1 font-bold text-emerald-700">
                  Sobrantes: +{tfStats.sobrantes}
                </span>
                <span className="rounded-lg bg-rose-50 border border-rose-200 px-2.5 py-1 font-bold text-rose-700">
                  Faltantes: -{tfStats.faltantes}
                </span>
              </div>
              <button
                onClick={handleApplyTomaFisica}
                className="pn-btn-primary inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-extrabold"
              >
                <CheckCircle2 className="h-4 w-4" /> Generar Ajustes Automáticos
              </button>
            </div>
          </div>

          <div className="pn-card overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200">
                  <tr>
                    <th className="px-4 py-3 font-bold">Código / Producto</th>
                    <th className="px-3 py-3 font-bold">Categoría</th>
                    <th className="px-3 py-3 font-bold text-right">Existencia Sistema</th>
                    <th className="px-3 py-3 font-bold text-center">Conteo Físico</th>
                    <th className="px-3 py-3 font-bold text-right">Diferencia</th>
                    <th className="px-4 py-3 font-bold text-right">Impacto Costo</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {tfRows.map((r) => (
                    <tr
                      key={r.productId}
                      className={
                        r.diferencia > 0
                          ? 'bg-emerald-50/40'
                          : r.diferencia < 0
                          ? 'bg-rose-50/40'
                          : 'hover:bg-slate-50/60'
                      }
                    >
                      <td className="px-4 py-2.5">
                        <div className="font-bold text-slate-900">{r.nombre}</div>
                        <div className="font-mono text-[10px] text-slate-500">{r.codigo}</div>
                      </td>
                      <td className="px-3 py-2.5 text-slate-600">{r.categoria}</td>
                      <td className="px-3 py-2.5 text-right font-mono font-bold text-slate-800">
                        {r.existenciaSistema}
                      </td>
                      <td className="px-3 py-2.5 text-center">
                        <input
                          type="number"
                          min={0}
                          value={conteosMap[r.productId] ?? r.existenciaSistema}
                          onChange={(e) => setConteosMap({ ...conteosMap, [r.productId]: e.target.value })}
                          className="w-20 rounded-lg border border-indigo-300 bg-white px-2 py-1 text-center font-mono text-xs font-extrabold"
                        />
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono font-extrabold">
                        <span
                          className={
                            r.diferencia > 0
                              ? 'text-emerald-700'
                              : r.diferencia < 0
                              ? 'text-rose-600'
                              : 'text-slate-400'
                          }
                        >
                          {r.diferencia > 0 ? `+${r.diferencia}` : r.diferencia}
                        </span>
                      </td>
                      <td className="px-4 py-2.5 text-right font-mono text-slate-700">
                        {formatCRC(r.diferencia * r.costoUnitario)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Search Saved Adjustments Modal */}
      {searchModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-sm">
          <div className="w-full max-w-lg rounded-2xl bg-white p-5 shadow-2xl space-y-3">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
              <h3 className="text-sm font-bold text-slate-900">
                Ajustes de Inventario Guardados ({(data.ajustesInventario || []).length})
              </h3>
              <button onClick={() => setSearchModalOpen(false)} className="text-xs font-bold text-slate-500">
                Cerrar
              </button>
            </div>
            <div className="max-h-72 overflow-y-auto space-y-2">
              {(data.ajustesInventario || []).length === 0 ? (
                <p className="text-xs text-slate-400 py-6 text-center">No hay ajustes guardados aún.</p>
              ) : (
                data.ajustesInventario.map((a) => (
                  <button
                    key={a.id}
                    type="button"
                    onClick={() => {
                      setAjuste(structuredClone(a));
                      setSearchModalOpen(false);
                    }}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-left text-xs hover:border-emerald-400 flex items-center justify-between"
                  >
                    <div>
                      <div className="font-mono font-bold text-slate-900">
                        {a.id} • {a.tipo} ({a.bodega})
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {a.fecha} • {(a.lineas || []).length} línea(s) • {a.comentario || 'Sin comentario'}
                      </div>
                    </div>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                        a.estado === 'Aplicado' ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'
                      }`}
                    >
                      {a.estado}
                    </span>
                  </button>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
