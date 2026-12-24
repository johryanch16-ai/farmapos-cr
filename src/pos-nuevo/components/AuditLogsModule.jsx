import React, { useMemo, useState } from 'react';
import * as XLSX from 'xlsx';
import {
  History,
  TrendingUp,
  TrendingDown,
  Mail,
  FileSpreadsheet,
  Search,
  Calendar,
  User,
} from 'lucide-react';
import { usePosNuevo } from '../store/PosNuevoContext';
import { formatCRC } from '../data/haciendaConstants';

export default function AuditLogsModule() {
  const { data, notify } = usePosNuevo();
  const [subTab, setSubTab] = useState('precios'); // 'precios' | 'costos' | 'alertas'
  const [fechaDesde, setFechaDesde] = useState('');
  const [fechaHasta, setFechaHasta] = useState('');
  const [productoFilter, setProductoFilter] = useState('');
  const [usuarioFilter, setUsuarioFilter] = useState('');

  const umbral = Number(data.emisor.umbralAlertaVariacionPct ?? 5);

  const sourceList = useMemo(() => {
    if (subTab === 'precios') return data.bitacoraPrecios || [];
    if (subTab === 'costos') return data.bitacoraCostos || [];
    return [];
  }, [subTab, data.bitacoraPrecios, data.bitacoraCostos]);

  const filteredRows = useMemo(() => {
    const pq = productoFilter.trim().toLowerCase();
    const uq = usuarioFilter.trim().toLowerCase();
    return sourceList.filter((r) => {
      const dateStr = (r.fecha || '').slice(0, 10);
      if (fechaDesde && dateStr < fechaDesde) return false;
      if (fechaHasta && dateStr > fechaHasta) return false;
      if (pq && !(r.producto || '').toLowerCase().includes(pq) && !(r.codigo || '').toLowerCase().includes(pq)) {
        return false;
      }
      if (uq && !(r.usuario || '').toLowerCase().includes(uq) && !(r.origen || '').toLowerCase().includes(uq)) {
        return false;
      }
      return true;
    });
  }, [sourceList, fechaDesde, fechaHasta, productoFilter, usuarioFilter]);

  const handleExport = () => {
    const rows = filteredRows.map((r) => ({
      Fecha: new Date(r.fecha).toLocaleString('es-CR'),
      Codigo: r.codigo,
      Producto: r.producto,
      Lista: r.lista || 'Costo',
      Valor_Anterior: r.valorAnterior,
      Valor_Nuevo: r.valorNuevo,
      Diferencia: r.diferencia,
      Variacion_Pct: Number((r.variacionPct || 0).toFixed(2)),
      Usuario: r.usuario,
      Origen: r.origen,
    }));
    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, subTab === 'precios' ? 'Bitacora_Precios' : 'Bitacora_Costos');
    XLSX.writeFile(wb, `Bitacora_${subTab}_${new Date().toISOString().slice(0, 10)}.xlsx`);
    notify('Bitácora exportada a Excel.', 'success');
  };

  return (
    <div className="space-y-4">
      {/* Sub-navigation */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1 shadow-sm">
          <button
            onClick={() => setSubTab('precios')}
            className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-bold transition ${
              subTab === 'precios'
                ? 'bg-gradient-to-r from-emerald-600 to-teal-600 text-white shadow-sm'
                : 'text-slate-600 hover:bg-slate-50'
            }`}
          >
            <History className="h-4 w-4" /> Bitácora de Precios ({(data.bitacoraPrecios || []).length})
          </button>
          <button
            onClick={() => setSubTab('costos')}
            className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-bold transition ${
              subTab === 'costos'
                ? 'bg-gradient-to-r from-indigo-600 to-violet-600 text-white shadow-sm'
                : 'text-slate-600 hover:bg-slate-50'
            }`}
          >
            <TrendingUp className="h-4 w-4" /> Bitácora de Costos ({(data.bitacoraCostos || []).length})
          </button>
          <button
            onClick={() => setSubTab('alertas')}
            className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-bold transition ${
              subTab === 'alertas'
                ? 'bg-slate-900 text-white shadow-sm'
                : 'text-slate-600 hover:bg-slate-50'
            }`}
          >
            <Mail className="h-4 w-4" /> Alertas Correo ({(data.alertasCorreo || []).length})
          </button>
        </div>

        {subTab !== 'alertas' && (
          <button
            onClick={handleExport}
            className="pn-btn-outline inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold"
          >
            <FileSpreadsheet className="h-4 w-4 text-emerald-600" /> Exportar Excel
          </button>
        )}
      </div>

      {subTab === 'alertas' ? (
        <div className="pn-card p-4 space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                Notificaciones Automáticas por Correo (Umbral &ge; {umbral}%)
              </h3>
              <p className="text-xs text-slate-500">
                Destinatarios configurados: <strong>{data.emisor.correosAlertasCosto}</strong>
              </p>
            </div>
          </div>
          {(data.alertasCorreo || []).length === 0 ? (
            <p className="py-10 text-center text-xs text-slate-400">No hay correos de alerta registrados.</p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {data.alertasCorreo.map((m) => (
                <div key={m.id} className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-slate-900">{m.asunto}</span>
                    <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-800 shrink-0">
                      Enviado
                    </span>
                  </div>
                  <p className="text-slate-600">{m.resumen}</p>
                  <div className="text-[10px] text-slate-400">
                    Para: {m.destinatarios} • {new Date(m.fecha).toLocaleString('es-CR')}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : (
        <>
          {/* Filter Bar */}
          <div className="pn-card p-3.5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
            <div className="relative">
              <Calendar className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="date"
                value={fechaDesde}
                onChange={(e) => setFechaDesde(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-xs focus:bg-white"
                title="Fecha desde"
              />
            </div>
            <div className="relative">
              <Calendar className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="date"
                value={fechaHasta}
                onChange={(e) => setFechaHasta(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-xs focus:bg-white"
                title="Fecha hasta"
              />
            </div>
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                placeholder="Filtrar por producto o código..."
                value={productoFilter}
                onChange={(e) => setProductoFilter(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-xs focus:bg-white"
              />
            </div>
            <div className="relative">
              <User className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                placeholder="Filtrar por usuario u origen..."
                value={usuarioFilter}
                onChange={(e) => setUsuarioFilter(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-xs focus:bg-white"
              />
            </div>
          </div>

          {/* Audit Table */}
          <div className="pn-card overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200">
                  <tr>
                    <th className="px-4 py-3 font-bold">Fecha / Hora</th>
                    <th className="px-3 py-3 font-bold">Producto</th>
                    <th className="px-3 py-3 font-bold text-right">Valor Anterior</th>
                    <th className="px-3 py-3 font-bold text-right">Valor Nuevo</th>
                    <th className="px-3 py-3 font-bold text-right">Diferencia</th>
                    <th className="px-3 py-3 font-bold text-center">% Variación</th>
                    <th className="px-4 py-3 font-bold">Usuario / Origen</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredRows.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="px-4 py-10 text-center text-slate-400">
                        No hay registros en la bitácora con los filtros actuales.
                      </td>
                    </tr>
                  ) : (
                    filteredRows.map((r) => {
                      const pct = Number(r.variacionPct || 0);
                      const isAlert = Math.abs(pct) >= umbral;
                      return (
                        <tr key={r.id} className={isAlert ? 'bg-amber-50/40' : 'hover:bg-slate-50/70'}>
                          <td className="px-4 py-2.5 font-mono text-[11px] text-slate-600 whitespace-nowrap">
                            {new Date(r.fecha).toLocaleString('es-CR')}
                          </td>
                          <td className="px-3 py-2.5">
                            <div className="font-bold text-slate-900">{r.producto}</div>
                            <div className="font-mono text-[10px] text-slate-500">
                              {r.codigo} {r.lista ? `• Lista ${r.lista}` : ''}
                            </div>
                          </td>
                          <td className="px-3 py-2.5 text-right font-mono text-slate-500">
                            {formatCRC(r.valorAnterior)}
                          </td>
                          <td className="px-3 py-2.5 text-right font-mono font-bold text-slate-900">
                            {formatCRC(r.valorNuevo)}
                          </td>
                          <td
                            className={`px-3 py-2.5 text-right font-mono font-bold ${
                              r.diferencia > 0 ? 'text-rose-600' : 'text-emerald-700'
                            }`}
                          >
                            {r.diferencia > 0 ? `+${formatCRC(r.diferencia)}` : formatCRC(r.diferencia)}
                          </td>
                          <td className="px-3 py-2.5 text-center">
                            <span
                              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 font-mono text-[11px] font-extrabold ${
                                pct > 0
                                  ? isAlert
                                    ? 'bg-rose-100 text-rose-700'
                                    : 'bg-amber-100 text-amber-800'
                                  : 'bg-emerald-100 text-emerald-700'
                              }`}
                            >
                              {pct > 0 ? <TrendingUp className="h-3 w-3" /> : <TrendingDown className="h-3 w-3" />}
                              {pct > 0 ? `+${pct.toFixed(1)}%` : `${pct.toFixed(1)}%`}
                            </span>
                          </td>
                          <td className="px-4 py-2.5">
                            <div className="font-semibold text-slate-800">{r.usuario}</div>
                            <div className="text-[10px] text-slate-500">{r.origen}</div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
