import React, { useMemo, useState } from 'react';
import {
  ShoppingBag,
  FileCode2,
  Plus,
  Trash2,
  CheckCircle2,
  Search,
  SlidersHorizontal,
} from 'lucide-react';
import { usePosNuevo } from '../store/PosNuevoContext';
import { formatCRC } from '../data/haciendaConstants';
import ImportXmlPurchaseModal from './ImportXmlPurchaseModal';

function calcMargins(precio, costo) {
  const p = Number(precio) || 0;
  const c = Number(costo) || 0;
  return {
    sobreCosto: c > 0 && p > 0 ? ((p - c) / c) * 100 : 0,
    sobreVenta: p > 0 ? ((p - c) / p) * 100 : 0,
  };
}

export default function PurchasesModule() {
  const { data, applyPurchaseAndUpdateCatalog, updateEmisorConfig, notify } = usePosNuevo();
  const [xmlModalOpen, setXmlModalOpen] = useState(false);
  const [proveedorNombre, setProveedorNombre] = useState('CEFA Central Farmacéutica S.A.');
  const [bodegaDestino, setBodegaDestino] = useState('Bodega');
  const [documentoRef, setDocumentoRef] = useState('');
  const [prodSearch, setProdSearch] = useState('');
  const [lines, setLines] = useState([]);

  const baseCosto = data.emisor.baseCostoCalculo || 'promedio';
  const nivelesPrecio = Number(data.emisor.nivelesPrecioActivos ?? 3);
  const listasPrecios = (data.listasPrecios || [
    { id: 'detalle', nombre: 'Detalle' },
    { id: 'mayorista', nombre: 'Mayorista' },
    { id: 'especial', nombre: 'Especial' },
  ]).slice(0, nivelesPrecio);

  const matchingProducts = useMemo(() => {
    const q = prodSearch.trim().toLowerCase();
    if (!q) return [];
    return data.productos
      .filter(
        (p) =>
          p.descripcion.toLowerCase().includes(q) ||
          p.codigo.toLowerCase().includes(q) ||
          (p.cabys || '').includes(q)
      )
      .slice(0, 6);
  }, [data.productos, prodSearch]);

  const addProductLine = (prod) => {
    if (lines.some((l) => l.matchedProductId === prod.id)) {
      notify('Este producto ya está en el detalle de compra.', 'info');
      return;
    }
    const unitCost = Number(prod.ultimoCosto ?? prod.costoActual ?? 0);
    setLines((prev) => [
      ...prev,
      {
        rowId: `LN-${Date.now()}-${Math.random()}`,
        matchedProductId: prod.id,
        codigo: prod.codigo,
        descripcion: prod.descripcion,
        categoria: prod.categoria || 'General',
        cantidad: 10,
        costoUnitario: unitCost,
        stockPrevio: (Number(prod.stockSucursal) || 0) + (Number(prod.stockBodega) || 0),
        costoPromedioPrev: Number(prod.costoPromedio ?? prod.costoActual ?? 0),
        precioActualDetalle: prod.precios?.detalle || 0,
        precioActualMayorista: prod.precios?.mayorista || 0,
        precioActualEspecial: prod.precios?.especial || 0,
        precioNuevoDetalle: prod.precios?.detalle || 0,
        precioNuevoMayorista: prod.precios?.mayorista || 0,
        precioNuevoEspecial: prod.precios?.especial || 0,
      },
    ]);
    setProdSearch('');
  };

  const updateLine = (rowId, patch) => {
    setLines((prev) => prev.map((l) => (l.rowId === rowId ? { ...l, ...patch } : l)));
  };

  const removeLine = (rowId) => {
    setLines((prev) => prev.filter((l) => l.rowId !== rowId));
  };

  const totalCompra = useMemo(
    () => lines.reduce((acc, l) => acc + (Number(l.cantidad) || 0) * (Number(l.costoUnitario) || 0), 0),
    [lines]
  );

  const handleApplyPurchase = () => {
    if (lines.length === 0) {
      notify('Agrega al menos un producto al detalle de compra.', 'warning');
      return;
    }
    applyPurchaseAndUpdateCatalog({
      proveedorNombre,
      consecutivo: documentoRef.trim(),
      bodegaDestino,
      origen: 'Compra Manual',
      lineas: lines,
    });
    setLines([]);
    setDocumentoRef('');
  };

  return (
    <div className="space-y-4">
      {/* Header Bar */}
      <div className="pn-card p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 border border-emerald-200">
            <ShoppingBag className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-base font-extrabold text-slate-900">
              Compras, Actualización de Listas de Precios y Márgenes
            </h2>
            <p className="text-xs text-slate-500">
              Cálculo dinámico según base global:{' '}
              <strong className="text-emerald-700">
                {baseCosto === 'ultimo' ? 'Último costo' : 'Costo promedio'}
              </strong>{' '}
              • {nivelesPrecio} niveles de precios activos
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs">
            <SlidersHorizontal className="h-3.5 w-3.5 text-slate-500" />
            <select
              value={baseCosto}
              onChange={(e) => updateEmisorConfig({ baseCostoCalculo: e.target.value })}
              className="bg-transparent font-bold text-slate-700 border-0 focus:ring-0 text-xs"
              title="Base de costo para cálculo de márgenes"
            >
              <option value="promedio">Base: Costo promedio</option>
              <option value="ultimo">Base: Último costo</option>
            </select>
          </div>
          <select
            value={nivelesPrecio}
            onChange={(e) => updateEmisorConfig({ nivelesPrecioActivos: Number(e.target.value) })}
            className="rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-bold text-slate-700"
          >
            <option value={2}>2 listas</option>
            <option value={3}>3 listas</option>
          </select>
          <button
            onClick={() => setXmlModalOpen(true)}
            className="pn-btn-indigo inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-extrabold"
          >
            <FileCode2 className="h-4 w-4" /> Importar Factura XML
          </button>
        </div>
      </div>

      {/* Purchase Entry Card */}
      <div className="pn-card p-4 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
          <div className="sm:col-span-2">
            <label className="block text-[11px] font-bold text-slate-600 mb-1">Proveedor</label>
            <input
              type="text"
              value={proveedorNombre}
              onChange={(e) => setProveedorNombre(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold"
            />
          </div>
          <div>
            <label className="block text-[11px] font-bold text-slate-600 mb-1">N° Factura / Referencia</label>
            <input
              type="text"
              placeholder="Ej. FAC-00124"
              value={documentoRef}
              onChange={(e) => setDocumentoRef(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-mono"
            />
          </div>
          <div>
            <label className="block text-[11px] font-bold text-slate-600 mb-1">Bodega Destino</label>
            <select
              value={bodegaDestino}
              onChange={(e) => setBodegaDestino(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold"
            >
              <option value="Bodega">Bodega / CEDIS</option>
              <option value="Sucursal">Sucursal Principal</option>
            </select>
          </div>
        </div>

        {/* Product Quick Search to Add Line */}
        <div className="relative">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={prodSearch}
            onChange={(e) => setProdSearch(e.target.value)}
            placeholder="Buscar producto por nombre, código o CAByS para agregar al detalle de compra..."
            className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-10 pr-4 text-xs focus:bg-white"
          />
          {matchingProducts.length > 0 && (
            <div className="absolute left-0 right-0 top-full z-20 mt-1 rounded-xl border border-slate-200 bg-white shadow-xl divide-y divide-slate-100 overflow-hidden">
              {matchingProducts.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => addProductLine(p)}
                  className="flex w-full items-center justify-between px-3.5 py-2.5 text-left text-xs hover:bg-emerald-50"
                >
                  <div>
                    <span className="font-mono font-bold text-slate-500 mr-2">{p.codigo}</span>
                    <span className="font-bold text-slate-900">{p.descripcion}</span>
                  </div>
                  <span className="inline-flex items-center gap-1 font-mono text-emerald-700 font-bold">
                    <Plus className="h-3.5 w-3.5" /> Costo: {formatCRC(p.costoActual)}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Detail Table with 2 or 3 Price Columns & Real-time Margins */}
        <div className="overflow-x-auto rounded-xl border border-slate-200">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200">
              <tr>
                <th className="px-3 py-2.5 font-bold">Producto</th>
                <th className="px-2.5 py-2.5 font-bold text-center">Cant.</th>
                <th className="px-2.5 py-2.5 font-bold text-right">Costo Compra / Base</th>
                {listasPrecios.map((lp) => (
                  <th key={lp.id} className="px-2.5 py-2.5 font-bold">
                    {lp.nombre} (Actual → Nuevo &amp; Márgenes)
                  </th>
                ))}
                <th className="px-2 py-2.5"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {lines.length === 0 ? (
                <tr>
                  <td colSpan={4 + listasPrecios.length} className="px-4 py-10 text-center text-slate-400">
                    Agrega productos con el buscador de arriba o pulsa <strong>Importar Factura XML</strong> para cargar
                    automáticamente desde Hacienda v4.4.
                  </td>
                </tr>
              ) : (
                lines.map((ln) => {
                  const qty = Number(ln.cantidad) || 0;
                  const cUnit = Number(ln.costoUnitario) || 0;
                  const costoPromCalc =
                    ln.stockPrevio + qty > 0
                      ? Math.round((ln.stockPrevio * ln.costoPromedioPrev + qty * cUnit) / (ln.stockPrevio + qty))
                      : cUnit;
                  const costoBase = baseCosto === 'ultimo' ? cUnit : costoPromCalc;

                  return (
                    <tr key={ln.rowId} className="hover:bg-slate-50/70 align-top">
                      <td className="px-3 py-3 min-w-[190px]">
                        <div className="font-bold text-slate-900">{ln.descripcion}</div>
                        <div className="font-mono text-[10px] text-slate-500">
                          {ln.codigo} • {ln.categoria}
                        </div>
                      </td>
                      <td className="px-2.5 py-3 text-center">
                        <input
                          type="number"
                          min={1}
                          value={ln.cantidad}
                          onChange={(e) => updateLine(ln.rowId, { cantidad: Number(e.target.value) || 0 })}
                          className="w-16 rounded-lg border border-slate-200 bg-white px-2 py-1 text-center font-mono text-xs font-bold"
                        />
                      </td>
                      <td className="px-2.5 py-3 text-right min-w-[140px]">
                        <input
                          type="number"
                          min={0}
                          value={ln.costoUnitario}
                          onChange={(e) => updateLine(ln.rowId, { costoUnitario: Number(e.target.value) || 0 })}
                          className="w-24 rounded-lg border border-slate-300 bg-white px-2 py-1 text-right font-mono text-xs font-bold"
                        />
                        <div className="mt-1 font-mono text-[10px] font-bold text-indigo-700">
                          {baseCosto === 'ultimo' ? 'Último' : 'Prom.'}: {formatCRC(costoBase)}
                        </div>
                      </td>

                      {listasPrecios.map((lp) => {
                        const cap = lp.id.charAt(0).toUpperCase() + lp.id.slice(1);
                        const actualVal = ln[`precioActual${cap}`] || 0;
                        const nuevoVal = ln[`precioNuevo${cap}`] || 0;
                        const { sobreCosto, sobreVenta } = calcMargins(nuevoVal, costoBase);
                        return (
                          <td key={lp.id} className="px-2.5 py-3 min-w-[175px]">
                            <div className="flex items-center justify-between text-[10px] font-mono text-slate-400 mb-1">
                              <span>Actual:</span>
                              <span>{formatCRC(actualVal)}</span>
                            </div>
                            <input
                              type="number"
                              min={0}
                              value={nuevoVal}
                              onChange={(e) =>
                                updateLine(ln.rowId, { [`precioNuevo${cap}`]: Number(e.target.value) || 0 })
                              }
                              className="w-full rounded-lg border border-emerald-300 bg-white px-2 py-1 text-right font-mono text-xs font-bold text-slate-900"
                              title={`Precio nuevo lista ${lp.nombre}`}
                            />
                            <div className="mt-1 flex items-center justify-between gap-1 text-[10px] font-mono">
                              <span
                                className={`rounded px-1.5 py-0.5 font-bold ${
                                  sobreCosto >= 20 ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-800'
                                }`}
                                title="Margen sobre costo: ((Precio - Costo) / Costo) * 100"
                              >
                                s/Costo: {sobreCosto.toFixed(1)}%
                              </span>
                              <span
                                className="rounded bg-indigo-50 px-1.5 py-0.5 font-bold text-indigo-700"
                                title="Margen sobre venta: ((Precio - Costo) / Precio) * 100"
                              >
                                s/Venta: {sobreVenta.toFixed(1)}%
                              </span>
                            </div>
                          </td>
                        );
                      })}

                      <td className="px-2 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => removeLine(ln.rowId)}
                          className="rounded-lg p-1.5 text-rose-500 hover:bg-rose-50"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Footer Totals & Apply */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <div className="text-xs text-slate-600">
            Total Compra Estimado:{' '}
            <strong className="font-mono text-base text-slate-900">{formatCRC(totalCompra)}</strong>
          </div>
          <button
            type="button"
            onClick={handleApplyPurchase}
            className="pn-btn-primary inline-flex items-center gap-1.5 rounded-xl px-5 py-2.5 text-xs font-extrabold"
          >
            <CheckCircle2 className="h-4 w-4" /> Aplicar Compra y Actualizar Precios
          </button>
        </div>
      </div>

      {/* Purchase History */}
      {(data.compras || []).length > 0 && (
        <div className="pn-card p-4 space-y-2.5">
          <h3 className="text-sm font-bold text-slate-900">Historial de Compras Aplicadas ({data.compras.length})</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {data.compras.slice(0, 6).map((c) => (
              <div key={c.id} className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 text-xs space-y-1">
                <div className="flex items-center justify-between">
                  <span className="font-mono font-bold text-emerald-700">{c.id}</span>
                  <span className="rounded-full bg-indigo-100 px-2 py-0.5 text-[10px] font-bold text-indigo-800">
                    {c.origen}
                  </span>
                </div>
                <div className="font-bold text-slate-900 truncate">{c.proveedorNombre}</div>
                <div className="text-[11px] text-slate-500">
                  {new Date(c.fecha).toLocaleString('es-CR')} • {c.bodegaDestino}
                </div>
                <div className="font-mono font-extrabold text-slate-800">
                  {c.totalLineas} línea(s) • {formatCRC(c.totalCosto)}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      <ImportXmlPurchaseModal isOpen={xmlModalOpen} onClose={() => setXmlModalOpen(false)} />
    </div>
  );
}
