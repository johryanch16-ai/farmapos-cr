import React, { useMemo, useState } from 'react';
import {
  BellRing,
  AlertTriangle,
  CheckCircle2,
  PackageX,
  ArrowUpRight,
  SlidersHorizontal,
  Search,
} from 'lucide-react';
import { usePosNuevo } from '../store/PosNuevoContext';

const PRESET_THRESHOLDS = [10, 15, 20, 30, 50];

export default function LowStockAlertsModule({ onNavigate }) {
  const { data, updateProductStockAlert } = usePosNuevo();
  const [filterMode, setFilterMode] = useState('alertas'); // 'alertas' | 'criticos' | 'todos'
  const [search, setSearch] = useState('');
  const [editingId, setEditingId] = useState(null);
  const [draftMin, setDraftMin] = useState(15);

  const analyzed = useMemo(() => {
    return data.productos.map((p) => {
      const stockSucursal = Number(p.stockSucursal) || 0;
      const stockBodega = Number(p.stockBodega) || 0;
      const stockTotal = stockSucursal + stockBodega;
      const umbral = Number(p.alertaStockMinimo ?? 15);
      const faltante = Math.max(0, umbral - stockSucursal);

      let nivel = 'ok';
      if (stockSucursal <= 0) nivel = 'agotado';
      else if (stockSucursal <= umbral) nivel = 'bajo';

      const pct = umbral > 0 ? Math.min(100, Math.round((stockSucursal / umbral) * 100)) : 100;

      return {
        ...p,
        stockSucursal,
        stockBodega,
        stockTotal,
        umbral,
        faltante,
        nivel,
        pct,
      };
    });
  }, [data.productos]);

  const counts = useMemo(() => {
    const agotados = analyzed.filter((a) => a.nivel === 'agotado').length;
    const bajos = analyzed.filter((a) => a.nivel === 'bajo').length;
    const saludables = analyzed.filter((a) => a.nivel === 'ok').length;
    return { agotados, bajos, alertas: agotados + bajos, saludables };
  }, [analyzed]);

  const visibleRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return analyzed
      .filter((item) => {
        if (filterMode === 'alertas' && item.nivel === 'ok') return false;
        if (filterMode === 'criticos' && item.nivel !== 'agotado') return false;
        if (!q) return true;
        return (
          item.descripcion.toLowerCase().includes(q) ||
          item.codigo.toLowerCase().includes(q) ||
          (item.categoria || '').toLowerCase().includes(q)
        );
      })
      .sort((a, b) => a.stockSucursal - a.umbral - (b.stockSucursal - b.umbral));
  }, [analyzed, filterMode, search]);

  const startEdit = (item) => {
    setEditingId(item.id);
    setDraftMin(item.umbral);
  };

  const saveEdit = (productId) => {
    updateProductStockAlert(productId, draftMin);
    setEditingId(null);
  };

  return (
    <div className="space-y-4">
      {/* Header & KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="pn-card p-4 flex items-center justify-between">
          <div>
            <div className="text-[11px] font-bold uppercase tracking-wide text-slate-400">Stock Bajo en Sucursal</div>
            <div className="mt-1 text-2xl font-extrabold text-amber-600">{counts.bajos}</div>
            <div className="text-[11px] text-slate-500">Por debajo del aviso configurado</div>
          </div>
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-amber-50 border border-amber-200 text-amber-600">
            <AlertTriangle className="h-5 w-5" />
          </div>
        </div>

        <div className="pn-card p-4 flex items-center justify-between">
          <div>
            <div className="text-[11px] font-bold uppercase tracking-wide text-slate-400">Sin Stock (Agotados)</div>
            <div className="mt-1 text-2xl font-extrabold text-rose-600">{counts.agotados}</div>
            <div className="text-[11px] text-slate-500">Existencia en 0 unidades</div>
          </div>
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-rose-50 border border-rose-200 text-rose-600">
            <PackageX className="h-5 w-5" />
          </div>
        </div>

        <div className="pn-card p-4 flex items-center justify-between">
          <div>
            <div className="text-[11px] font-bold uppercase tracking-wide text-slate-400">Stock Saludable</div>
            <div className="mt-1 text-2xl font-extrabold text-emerald-600">{counts.saludables}</div>
            <div className="text-[11px] text-slate-500">Por encima del umbral de aviso</div>
          </div>
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-600">
            <CheckCircle2 className="h-5 w-5" />
          </div>
        </div>
      </div>

      {/* Controls Bar */}
      <div className="pn-card p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-50 text-amber-600 border border-amber-200">
            <BellRing className="h-4 w-4" />
          </div>
          <div>
            <h2 className="text-sm font-extrabold text-slate-900">Centro de Alertas de Existencia Baja</h2>
            <p className="text-xs text-slate-500">
              Supervisa artículos con pocas unidades y ajusta cada cuántas unidades debe avisarte el sistema.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar producto..."
              className="w-48 rounded-xl border border-slate-200 bg-slate-50 py-1.5 pl-8 pr-3 text-xs focus:bg-white"
            />
          </div>

          <div className="inline-flex rounded-xl border border-slate-200 bg-slate-50 p-0.5">
            {[
              { id: 'alertas', label: `En Alerta (${counts.alertas})` },
              { id: 'criticos', label: `Agotados (${counts.agotados})` },
              { id: 'todos', label: `Todos (${analyzed.length})` },
            ].map((tab) => (
              <button
                key={tab.id}
                onClick={() => setFilterMode(tab.id)}
                className={`rounded-lg px-2.5 py-1.5 text-xs font-bold transition ${
                  filterMode === tab.id ? 'bg-slate-900 text-white shadow-sm' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {onNavigate && (
            <button
              onClick={() => onNavigate('reposicion')}
              className="pn-btn-primary inline-flex items-center gap-1 rounded-xl px-3 py-1.5 text-xs font-bold"
            >
              Ir a Pedidos Sugeridos <ArrowUpRight className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Alerts Table */}
      <div className="pn-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200">
              <tr>
                <th className="px-4 py-3 font-bold">Producto</th>
                <th className="px-3 py-3 font-bold text-center">Estado</th>
                <th className="px-3 py-3 font-bold">Nivel en Sucursal vs. Aviso</th>
                <th className="px-3 py-3 font-bold text-right">Bodega</th>
                <th className="px-3 py-3 font-bold text-center">Avisar cuando queden ≤</th>
                <th className="px-4 py-3 font-bold text-right">Configurar</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {visibleRows.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-12 text-center text-slate-400">
                    <CheckCircle2 className="mx-auto mb-2 h-8 w-8 text-emerald-400" />
                    <p className="text-sm font-bold text-slate-600">Todo el inventario está sobre el nivel mínimo.</p>
                    <p className="text-xs mt-0.5">No hay productos por debajo de su umbral de aviso.</p>
                  </td>
                </tr>
              ) : (
                visibleRows.map((item) => {
                  const isEditing = editingId === item.id;
                  return (
                    <tr
                      key={item.id}
                      className={
                        item.nivel === 'agotado'
                          ? 'bg-rose-50/40'
                          : item.nivel === 'bajo'
                          ? 'bg-amber-50/35'
                          : 'hover:bg-slate-50/60'
                      }
                    >
                      <td className="px-4 py-3">
                        <div className="font-bold text-slate-900">{item.descripcion}</div>
                        <div className="text-[11px] text-slate-500 font-mono">
                          {item.codigo} • {item.categoria}
                        </div>
                      </td>

                      <td className="px-3 py-3 text-center">
                        {item.nivel === 'agotado' ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-rose-100 px-2.5 py-0.5 text-[10px] font-extrabold text-rose-700">
                            <PackageX className="h-3 w-3" /> Agotado
                          </span>
                        ) : item.nivel === 'bajo' ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 text-[10px] font-extrabold text-amber-800">
                            <AlertTriangle className="h-3 w-3" /> Queda poco
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[10px] font-bold text-emerald-700">
                            <CheckCircle2 className="h-3 w-3" /> Óptimo
                          </span>
                        )}
                      </td>

                      <td className="px-3 py-3 min-w-[200px]">
                        <div className="flex items-center justify-between text-[11px] mb-1">
                          <span className="font-mono font-extrabold text-slate-900">
                            {item.stockSucursal} u. disponibles
                          </span>
                          <span className="text-[10px] text-slate-500">
                            {item.nivel !== 'ok' ? `Faltan ${item.faltante} para mínimo` : `Sobre mínimo`}
                          </span>
                        </div>
                        <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-200/80">
                          <div
                            className={`h-full rounded-full transition-all ${
                              item.nivel === 'agotado'
                                ? 'bg-rose-500'
                                : item.nivel === 'bajo'
                                ? 'bg-amber-500'
                                : 'bg-emerald-500'
                            }`}
                            style={{ width: `${item.pct}%` }}
                          />
                        </div>
                      </td>

                      <td className="px-3 py-3 text-right font-mono font-semibold text-slate-700">
                        {item.stockBodega} u.
                      </td>

                      <td className="px-3 py-3 text-center">
                        {isEditing ? (
                          <div className="flex flex-col items-center gap-1.5">
                            <div className="flex items-center gap-1">
                              <input
                                type="number"
                                min={0}
                                max={9999}
                                value={draftMin}
                                onChange={(e) => setDraftMin(e.target.value)}
                                className="w-16 rounded-lg border border-emerald-400 bg-white px-2 py-1 text-center font-mono text-xs font-bold"
                              />
                              <span className="text-[11px] font-semibold text-slate-500">u.</span>
                            </div>
                            <div className="flex flex-wrap justify-center gap-1">
                              {PRESET_THRESHOLDS.map((preset) => (
                                <button
                                  key={preset}
                                  type="button"
                                  onClick={() => setDraftMin(preset)}
                                  className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${
                                    Number(draftMin) === preset
                                      ? 'bg-emerald-600 text-white'
                                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                                  }`}
                                >
                                  {preset}
                                </button>
                              ))}
                            </div>
                          </div>
                        ) : (
                          <span className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 font-mono text-xs font-bold text-slate-800">
                            ≤ {item.umbral} u.
                          </span>
                        )}
                      </td>

                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        {isEditing ? (
                          <div className="inline-flex gap-1">
                            <button
                              onClick={() => saveEdit(item.id)}
                              className="pn-btn-primary rounded-lg px-2.5 py-1 text-[11px] font-bold"
                            >
                              Guardar
                            </button>
                            <button
                              onClick={() => setEditingId(null)}
                              className="pn-btn-outline rounded-lg px-2 py-1 text-[11px] font-semibold"
                            >
                              Cancelar
                            </button>
                          </div>
                        ) : (
                          <button
                            onClick={() => startEdit(item)}
                            className="pn-btn-outline inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-bold"
                          >
                            <SlidersHorizontal className="h-3 w-3 text-teal-600" /> Cambiar aviso
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
