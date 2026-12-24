import React, { useMemo, useState } from 'react';
import * as XLSX from 'xlsx';
import {
  BarChart3,
  FileSpreadsheet,
  ShoppingBag,
  AlertTriangle,
  CheckCircle2,
  SlidersHorizontal,
  FolderPlus,
  X,
  Trash2,
} from 'lucide-react';
import { usePosNuevo } from '../store/PosNuevoContext';
import { formatCRC } from '../data/haciendaConstants';

export default function ReplenishmentModule() {
  const { data, updateReplenishmentParams, createPurchaseOrder, addCategoria, deleteCategoria, notify } = usePosNuevo();
  const [abcFilter, setAbcFilter] = useState('TODOS');
  const [onlyShortage, setOnlyShortage] = useState(false);
  const [catModalOpen, setCatModalOpen] = useState(false);
  const [newCatName, setNewCatName] = useState('');

  const diasAnalizados = Math.max(1, Number(data.parametrosReposicion?.diasAnalizados) || 90);
  const diasAbasto = Math.max(1, Number(data.parametrosReposicion?.diasAbasto) || 15);

  // Exact formulas + ABC classification by sales volume
  const rows = useMemo(() => {
    const sorted = [...data.productos].sort((a, b) => (Number(b.ventas90Dias) || 0) - (Number(a.ventas90Dias) || 0));
    const totalUnidadesVendidas = sorted.reduce((acc, p) => acc + (Number(p.ventas90Dias) || 0), 0);

    let acumulado = 0;
    return sorted.map((p) => {
      const cantidadVendida = Number(p.ventas90Dias) || 0;
      acumulado += cantidadVendida;
      const pctAcum = totalUnidadesVendidas > 0 ? (acumulado / totalUnidadesVendidas) * 100 : 100;

      let abc = 'C';
      if (cantidadVendida > 0) {
        if (pctAcum <= 80) abc = 'A';
        else if (pctAcum <= 95) abc = 'B';
        else abc = 'C';
      }

      const existenciaSucursal = Number(p.stockSucursal) || 0;
      const existenciaBodega = Number(p.stockBodega) || 0;
      const existenciaActual = existenciaSucursal + existenciaBodega;

      // Exact Formulas:
      // Venta Diaria = Cantidad Vendida / Días de ventas analizados
      const ventaDiaria = cantidadVendida / diasAnalizados;
      // Días de Inventario = Existencia Actual / Venta Diaria
      const diasInventario = ventaDiaria > 0 ? existenciaActual / ventaDiaria : existenciaActual > 0 ? Infinity : 0;
      // Meses de Inventario = Días de Inventario / 30
      const mesesInventario = Number.isFinite(diasInventario) ? diasInventario / 30 : Infinity;
      // Sugerido de Existencias = Venta Diaria * Días de Abasto
      const sugeridoExistencias = ventaDiaria * diasAbasto;
      // Sugerido a Pedir (Inventario) = max(0, Sugerido de Existencias - Existencia Actual)
      const sugeridoPedir = Math.max(0, Math.ceil(sugeridoExistencias - existenciaActual));

      const estadoStock =
        sugeridoPedir > 0 && diasInventario < diasAbasto * 0.5
          ? 'critico'
          : sugeridoPedir > 0
          ? 'reponer'
          : 'optimo';

      return {
        ...p,
        abc,
        cantidadVendida,
        existenciaSucursal,
        existenciaBodega,
        existenciaActual,
        ventaDiaria,
        diasInventario,
        mesesInventario,
        sugeridoExistencias,
        sugeridoPedir,
        estadoStock,
      };
    });
  }, [data.productos, diasAnalizados, diasAbasto]);

  const filteredRows = useMemo(() => {
    return rows.filter((r) => {
      if (abcFilter !== 'TODOS' && r.abc !== abcFilter) return false;
      if (onlyShortage && r.sugeridoPedir <= 0) return false;
      return true;
    });
  }, [rows, abcFilter, onlyShortage]);

  const itemsToOrder = useMemo(() => rows.filter((r) => r.sugeridoPedir > 0), [rows]);
  const totalInversionSugerida = itemsToOrder.reduce((acc, i) => acc + i.sugeridoPedir * i.costoActual, 0);

  const handleExportExcel = () => {
    const exportData = filteredRows.map((r) => ({
      Codigo: r.codigo,
      Producto: r.descripcion,
      Categoria: r.categoria,
      Clasificacion_ABC: r.abc,
      Stock_Sucursal: r.existenciaSucursal,
      Stock_Bodega: r.existenciaBodega,
      Existencia_Actual: r.existenciaActual,
      Ventas_Periodo: r.cantidadVendida,
      Venta_Diaria: Number(r.ventaDiaria.toFixed(2)),
      Dias_Inventario: Number.isFinite(r.diasInventario) ? Number(r.diasInventario.toFixed(1)) : 'N/A',
      Meses_Inventario: Number.isFinite(r.mesesInventario) ? Number(r.mesesInventario.toFixed(2)) : 'N/A',
      Sugerido_Existencias: Number(r.sugeridoExistencias.toFixed(1)),
      Sugerido_a_Pedir: r.sugeridoPedir,
      Costo_Unitario: r.costoActual,
      Subtotal_Estimado: r.sugeridoPedir * r.costoActual,
    }));
    const ws = XLSX.utils.json_to_sheet(exportData);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Pedido_Sugerido');
    XLSX.writeFile(wb, `Pedido_Sugerido_${diasAbasto}d_${new Date().toISOString().slice(0, 10)}.xlsx`);
    notify('Pedido sugerido exportado a Excel (.xlsx).', 'success');
  };

  const handleCreateOC = () => {
    if (itemsToOrder.length === 0) {
      notify('No hay productos con cantidad sugerida a pedir mayor a 0.', 'info');
      return;
    }
    createPurchaseOrder(itemsToOrder);
  };

  return (
    <div className="space-y-4">
      {/* Parameters & Actions Header */}
      <div className="pn-card p-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
            <BarChart3 className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-base font-bold text-slate-900">
              Pedidos Sugeridos y Reposición Inteligente (ABC)
            </h2>
            <p className="text-xs text-slate-500">
              {itemsToOrder.length} producto(s) requieren reposición • Inversión estimada:{' '}
              <strong className="text-slate-900">{formatCRC(totalInversionSugerida)}</strong>
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5">
            <SlidersHorizontal className="h-3.5 w-3.5 text-slate-500" />
            <label className="text-xs font-semibold text-slate-600">Días analizados:</label>
            <input
              type="number"
              min={1}
              max={365}
              value={diasAnalizados}
              onChange={(e) => updateReplenishmentParams({ diasAnalizados: Number(e.target.value) || 90 })}
              className="w-16 rounded-lg border border-slate-300 bg-white px-2 py-0.5 text-center font-mono text-xs font-bold"
            />
          </div>
          <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5">
            <label className="text-xs font-semibold text-slate-600">Días de abasto:</label>
            <input
              type="number"
              min={1}
              max={180}
              value={diasAbasto}
              onChange={(e) => updateReplenishmentParams({ diasAbasto: Number(e.target.value) || 15 })}
              className="w-16 rounded-lg border border-emerald-400 bg-white px-2 py-0.5 text-center font-mono text-xs font-bold text-emerald-700"
            />
          </div>

          <button
            onClick={() => setCatModalOpen(true)}
            className="pn-btn-outline inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold"
            title="Crear o administrar categorías de productos"
          >
            <FolderPlus className="h-4 w-4 text-indigo-600" /> Categorías ({(data.categorias || []).length})
          </button>
          <button
            onClick={handleExportExcel}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
          >
            <FileSpreadsheet className="h-4 w-4 text-emerald-600" /> Exportar Excel
          </button>
          <button
            onClick={handleCreateOC}
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-emerald-700 shadow-sm"
          >
            <ShoppingBag className="h-4 w-4" /> Convertir a Orden de Compra
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex rounded-xl bg-slate-200/70 p-1">
          {['TODOS', 'A', 'B', 'C'].map((cls) => (
            <button
              key={cls}
              onClick={() => setAbcFilter(cls)}
              className={`rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                abcFilter === cls ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
              }`}
            >
              {cls === 'TODOS' ? 'Todos ABC' : `Clase ${cls}`}
            </button>
          ))}
        </div>

        <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
          <input
            type="checkbox"
            checked={onlyShortage}
            onChange={(e) => setOnlyShortage(e.target.checked)}
            className="rounded border-slate-300"
          />
          Mostrar solo artículos con alerta de desabasto (Sugerido &gt; 0)
        </label>
      </div>

      {/* Analytical Replenishment Table */}
      <div className="pn-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
              <tr>
                <th className="px-3.5 py-3 font-bold">Producto / Categoría / ABC</th>
                <th className="px-3 py-3 font-bold text-right">Existencia Actual (Suc + Bod)</th>
                <th className="px-3 py-3 font-bold text-right">Venta Diaria</th>
                <th className="px-3 py-3 font-bold text-right">Días de Inventario</th>
                <th className="px-3 py-3 font-bold text-right">Meses de Inventario</th>
                <th className="px-3 py-3 font-bold text-right">Sugerido Existencias</th>
                <th className="px-3 py-3 font-bold text-right">Sugerido a Pedir</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredRows.map((r) => (
                <tr
                  key={r.id}
                  className={
                    r.estadoStock === 'critico'
                      ? 'bg-rose-50/50'
                      : r.estadoStock === 'reponer'
                      ? 'bg-amber-50/40'
                      : 'hover:bg-slate-50/60'
                  }
                >
                  <td className="px-3.5 py-3">
                    <div className="flex items-center gap-2">
                      <span
                        className={`inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-lg font-mono text-xs font-extrabold ${
                          r.abc === 'A'
                            ? 'bg-emerald-600 text-white'
                            : r.abc === 'B'
                            ? 'bg-indigo-100 text-indigo-800'
                            : 'bg-slate-200 text-slate-700'
                        }`}
                      >
                        {r.abc}
                      </span>
                      <div>
                        <div className="font-bold text-slate-900">{r.descripcion}</div>
                        <div className="text-[11px] text-slate-500">
                          {r.codigo} • {r.categoria} • Vendido ({diasAnalizados}d): {r.cantidadVendida}
                        </div>
                      </div>
                    </div>
                  </td>
                  <td className="px-3 py-3 text-right font-mono">
                    <div className="font-extrabold text-slate-900">{r.existenciaActual}</div>
                    <div className="text-[10px] text-slate-500">
                      Suc: {r.existenciaSucursal} | Bod: {r.existenciaBodega}
                    </div>
                  </td>
                  <td className="px-3 py-3 text-right font-mono font-semibold text-slate-800">
                    {r.ventaDiaria.toFixed(2)} / día
                  </td>
                  <td className="px-3 py-3 text-right font-mono font-bold">
                    {Number.isFinite(r.diasInventario) ? (
                      <span
                        className={
                          r.diasInventario < diasAbasto * 0.5
                            ? 'text-rose-700'
                            : r.diasInventario < diasAbasto
                            ? 'text-amber-700'
                            : 'text-emerald-700'
                        }
                      >
                        {r.diasInventario.toFixed(1)} días
                      </span>
                    ) : (
                      <span className="text-slate-400">∞</span>
                    )}
                  </td>
                  <td className="px-3 py-3 text-right font-mono text-slate-700">
                    {Number.isFinite(r.mesesInventario) ? `${r.mesesInventario.toFixed(2)} m` : '∞'}
                  </td>
                  <td className="px-3 py-3 text-right font-mono font-semibold text-slate-800">
                    {r.sugeridoExistencias.toFixed(1)}
                  </td>
                  <td className="px-3 py-3 text-right">
                    {r.sugeridoPedir > 0 ? (
                      <span
                        className={`inline-flex items-center gap-1 rounded-xl px-3 py-1 font-mono text-xs font-extrabold ${
                          r.estadoStock === 'critico'
                            ? 'bg-rose-600 text-white'
                            : 'bg-amber-500 text-white'
                        }`}
                      >
                        <AlertTriangle className="h-3.5 w-3.5" /> {r.sugeridoPedir} u.
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 rounded-xl bg-emerald-50 px-3 py-1 font-mono text-xs font-bold text-emerald-700">
                        <CheckCircle2 className="h-3.5 w-3.5" /> 0
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Generated Purchase Orders */}
      {data.ordenesCompra.length > 0 && (
        <div className="pn-card p-4 space-y-2.5">
          <h3 className="text-sm font-bold text-slate-900">Órdenes de Compra Generadas ({data.ordenesCompra.length})</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {data.ordenesCompra.map((oc) => (
              <div key={oc.id} className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="font-mono font-bold text-indigo-700">{oc.id}</span>
                  <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
                    {oc.estado}
                  </span>
                </div>
                <div className="text-slate-500">{new Date(oc.fecha).toLocaleString('es-CR')}</div>
                <div className="font-bold text-slate-900">
                  {oc.items.length} artículos • Total Est.: {formatCRC(oc.totalEstimado)}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
      {/* Modal de Gestión de Categorías desde Pedidos */}
      {catModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl bg-white p-5 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-sm font-bold text-slate-900">Gestión de Categorías</h3>
                <p className="text-xs text-slate-500">
                  Las categorías creadas aquí aparecen al instante en Caja &amp; Preventa y en Compras XML.
                </p>
              </div>
              <button onClick={() => setCatModalOpen(false)} className="text-slate-400 hover:text-slate-700">
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex gap-2">
              <input
                type="text"
                placeholder="Ej. Pediatría, Ortopedia, Suplementos..."
                value={newCatName}
                onChange={(e) => setNewCatName(e.target.value)}
                className="flex-1 rounded-xl border border-slate-200 px-3 py-2 text-xs"
              />
              <button
                type="button"
                onClick={() => {
                  if (!newCatName.trim()) return;
                  addCategoria(newCatName.trim());
                  setNewCatName('');
                }}
                className="pn-btn-primary rounded-xl px-4 py-2 text-xs font-bold"
              >
                Agregar
              </button>
            </div>

            <div className="max-h-56 overflow-y-auto space-y-1.5">
              {(data.categorias || []).map((cat) => (
                <div
                  key={cat}
                  className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs"
                >
                  <span className="font-bold text-slate-800">{cat}</span>
                  <button
                    type="button"
                    onClick={() => deleteCategoria(cat)}
                    className="rounded p-1 text-rose-500 hover:bg-rose-50"
                    title="Eliminar categoría"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
