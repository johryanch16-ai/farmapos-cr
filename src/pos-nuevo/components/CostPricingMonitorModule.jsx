import React, { useMemo, useState } from 'react';
import {
  TrendingUp,
  TrendingDown,
  Minus,
  Mail,
  Save,
  AlertTriangle,
  ShieldCheck,
  History,
  BellRing,
} from 'lucide-react';
import { usePosNuevo } from '../store/PosNuevoContext';
import { formatCRC } from '../data/haciendaConstants';

export default function CostPricingMonitorModule() {
  const { data, updateProductPricingAndCost, updateEmisorConfig, notify } = usePosNuevo();
  const [editingId, setEditingId] = useState(null);
  const [draft, setDraft] = useState({});
  const [historyProduct, setHistoryProduct] = useState(null);
  const [umbralInput, setUmbralInput] = useState(data.emisor.umbralAlertaVariacionPct ?? 5);
  const [correosAlerta, setCorreosAlerta] = useState(data.emisor.correosAlertasCosto || '');

  const umbral = Number(data.emisor.umbralAlertaVariacionPct ?? 5);

  const analyzed = useMemo(() => {
    return data.productos.map((p) => {
      const diffCosto = Number(p.costoActual) - Number(p.costoAnterior);
      const varPct = p.costoAnterior > 0 ? (diffCosto / p.costoAnterior) * 100 : 0;
      let tendencia = 'igual';
      if (diffCosto > 0.01) tendencia = 'subio';
      else if (diffCosto < -0.01) tendencia = 'bajo';

      const precioDetalle = Number(p.precios?.detalle || 0);
      const margenReal = precioDetalle > 0 ? ((precioDetalle - p.costoActual) / precioDetalle) * 100 : 0;
      const precioConDescMax = precioDetalle * (1 - (Number(p.descuentoMaxAutorizado) || 0) / 100);
      const margenConDescMax =
        precioConDescMax > 0 ? ((precioConDescMax - p.costoActual) / precioConDescMax) * 100 : 0;

      const excedeUmbral = Math.abs(varPct) >= umbral;
      return {
        ...p,
        diffCosto,
        varPct,
        tendencia,
        margenReal,
        margenConDescMax,
        excedeUmbral,
      };
    });
  }, [data.productos, umbral]);

  const afectadosCount = analyzed.filter((a) => a.excedeUmbral).length;

  const startEdit = (p) => {
    setEditingId(p.id);
    setDraft({
      costoActual: p.costoActual,
      precioCompetencia: p.precioCompetencia,
      detalle: p.precios?.detalle ?? 0,
      mayorista: p.precios?.mayorista ?? 0,
      especial: p.precios?.especial ?? 0,
      descuentoMaxAutorizado: p.descuentoMaxAutorizado ?? 10,
      margenMinimoPct: p.margenMinimoPct ?? 18,
    });
  };

  const saveEdit = (prod) => {
    const newCosto = Number(draft.costoActual) || 0;
    const newDetalle = Number(draft.detalle) || 0;
    const newMinMargin = Number(draft.margenMinimoPct) || 0;
    const newDescMax = Number(draft.descuentoMaxAutorizado) || 0;

    // Validate that max discount does not violate min margin
    const precioConDesc = newDetalle * (1 - newDescMax / 100);
    const margenConDesc = precioConDesc > 0 ? ((precioConDesc - newCosto) / precioConDesc) * 100 : 0;

    if (newCosto > 0 && newDetalle > 0 && margenConDesc < newMinMargin) {
      notify(
        `Bloqueado: Con ${newDescMax}% de descuento el margen baja a ${margenConDesc.toFixed(1)}% (mínimo permitido: ${newMinMargin}%).`,
        'error'
      );
      return;
    }

    updateProductPricingAndCost(prod.id, {
      costoActual: newCosto,
      precioCompetencia: Number(draft.precioCompetencia) || 0,
      precios: {
        detalle: newDetalle,
        mayorista: Number(draft.mayorista) || 0,
        especial: Number(draft.especial) || 0,
      },
      descuentoMaxAutorizado: newDescMax,
      margenMinimoPct: newMinMargin,
    });
    setEditingId(null);
  };

  const handleSaveAlertConfig = () => {
    updateEmisorConfig({
      umbralAlertaVariacionPct: Number(umbralInput) || 5,
      correosAlertasCosto: correosAlerta,
    });
  };

  return (
    <div className="space-y-4">
      {/* Top Bar: Alert Threshold Config & Summary */}
      <div className="pn-card p-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
            <BellRing className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-base font-bold text-slate-900">
              Monitor de Costos, Competencia y Listas de Precios
            </h2>
            <p className="text-xs text-slate-500">
              {afectadosCount} artículo(s) superan el umbral de variación de <strong>{umbral}%</strong>.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5">
            <span className="text-xs font-semibold text-slate-600">Alerta correo &ge;</span>
            <input
              type="number"
              min={1}
              max={50}
              value={umbralInput}
              onChange={(e) => setUmbralInput(e.target.value)}
              className="w-14 rounded-lg border border-slate-300 bg-white px-2 py-0.5 text-center font-mono text-xs font-bold"
            />
            <span className="text-xs font-bold text-slate-600">%</span>
          </div>
          <input
            type="text"
            value={correosAlerta}
            onChange={(e) => setCorreosAlerta(e.target.value)}
            placeholder="Correos de alerta..."
            className="w-56 rounded-xl border border-slate-200 px-3 py-1.5 text-xs"
          />
          <button
            onClick={handleSaveAlertConfig}
            className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-bold text-white hover:bg-slate-800"
          >
            <Mail className="h-3.5 w-3.5" /> Guardar Disparador
          </button>
        </div>
      </div>

      {/* Main Table */}
      <div className="pn-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
              <tr>
                <th className="px-3.5 py-3 font-bold">Producto</th>
                <th className="px-3 py-3 font-bold text-right">Costo Anterior / Actual</th>
                <th className="px-3 py-3 font-bold text-center">Tendencia</th>
                <th className="px-3 py-3 font-bold text-right">Competencia</th>
                <th className="px-3 py-3 font-bold text-left">
                  Listas de Precios
                </th>
                <th className="px-3 py-3 font-bold text-center">Margen Real</th>
                <th className="px-3 py-3 font-bold text-left">Límites (Desc. / Margen)</th>
                <th className="px-3 py-3 font-bold text-right">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {analyzed.map((p) => {
                const isEditing = editingId === p.id;
                return (
                  <tr key={p.id} className={p.excedeUmbral ? 'bg-amber-50/40' : 'hover:bg-slate-50/60'}>
                    <td className="px-3.5 py-3">
                      <div className="font-bold text-slate-900">{p.descripcion}</div>
                      <div className="text-[11px] text-slate-500 font-mono">
                        {p.codigo} • {p.categoria}
                      </div>
                    </td>

                    <td className="px-3 py-3 text-right font-mono">
                      <div className="text-[10px] text-slate-400">Ant: {formatCRC(p.costoAnterior)}</div>
                      {isEditing ? (
                        <input
                          type="number"
                          value={draft.costoActual}
                          onChange={(e) => setDraft({ ...draft, costoActual: e.target.value })}
                          className="mt-1 w-24 rounded-lg border border-emerald-400 px-2 py-1 text-right text-xs font-bold"
                        />
                      ) : (
                        <div className="font-bold text-slate-900">{formatCRC(p.costoActual)}</div>
                      )}
                    </td>

                    <td className="px-3 py-3 text-center">
                      {p.tendencia === 'subio' && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-rose-100 px-2.5 py-0.5 text-[11px] font-bold text-rose-700">
                          <TrendingUp className="h-3.5 w-3.5" /> +{p.varPct.toFixed(1)}%
                        </span>
                      )}
                      {p.tendencia === 'bajo' && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-bold text-emerald-700">
                          <TrendingDown className="h-3.5 w-3.5" /> {p.varPct.toFixed(1)}%
                        </span>
                      )}
                      {p.tendencia === 'igual' && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-600">
                          <Minus className="h-3 w-3" /> Igual
                        </span>
                      )}
                    </td>

                    <td className="px-3 py-3 text-right font-mono">
                      {isEditing ? (
                        <input
                          type="number"
                          value={draft.precioCompetencia}
                          onChange={(e) => setDraft({ ...draft, precioCompetencia: e.target.value })}
                          className="w-24 rounded-lg border border-slate-300 px-2 py-1 text-right text-xs"
                        />
                      ) : (
                        <div>
                          <div className="font-semibold text-slate-800">{formatCRC(p.precioCompetencia)}</div>
                          {p.precioCompetencia > 0 && p.precios.detalle > 0 && (
                            <div
                              className={`text-[10px] font-bold ${
                                p.precios.detalle <= p.precioCompetencia ? 'text-emerald-600' : 'text-rose-600'
                              }`}
                            >
                              {p.precios.detalle <= p.precioCompetencia ? 'Competitivo' : 'Sobre mercado'}
                            </div>
                          )}
                        </div>
                      )}
                    </td>

                    <td className="px-3 py-3 font-mono">
                      {isEditing ? (
                        <div className="flex flex-col gap-1.5 min-w-[190px]">
                          <label className="flex items-center justify-between gap-2">
                            <span className="font-sans text-[11px] font-bold text-emerald-700">
                              {data.listasPrecios?.[0]?.nombre || 'Detalle'}:
                            </span>
                            <input
                              type="number"
                              value={draft.detalle}
                              onChange={(e) => setDraft({ ...draft, detalle: e.target.value })}
                              className="w-24 rounded-lg border border-emerald-400 bg-white px-2 py-1 text-right text-xs font-bold text-slate-900"
                            />
                          </label>
                          <label className="flex items-center justify-between gap-2">
                            <span className="font-sans text-[11px] font-bold text-indigo-700">
                              {data.listasPrecios?.[1]?.nombre || 'Mayorista'}:
                            </span>
                            <input
                              type="number"
                              value={draft.mayorista}
                              onChange={(e) => setDraft({ ...draft, mayorista: e.target.value })}
                              className="w-24 rounded-lg border border-indigo-300 bg-white px-2 py-1 text-right text-xs font-semibold text-slate-900"
                            />
                          </label>
                          <label className="flex items-center justify-between gap-2">
                            <span className="font-sans text-[11px] font-bold text-amber-700">
                              {data.listasPrecios?.[2]?.nombre || 'Especial'}:
                            </span>
                            <input
                              type="number"
                              value={draft.especial}
                              onChange={(e) => setDraft({ ...draft, especial: e.target.value })}
                              className="w-24 rounded-lg border border-amber-300 bg-white px-2 py-1 text-right text-xs font-semibold text-slate-900"
                            />
                          </label>
                        </div>
                      ) : (
                        <div className="space-y-1 min-w-[175px]">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-sans rounded bg-emerald-50 px-1.5 py-0.5 text-[10px] font-bold text-emerald-700">
                              {data.listasPrecios?.[0]?.nombre || 'Detalle'}
                            </span>
                            <span className="font-bold text-slate-900">{formatCRC(p.precios?.detalle)}</span>
                          </div>
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-sans rounded bg-indigo-50 px-1.5 py-0.5 text-[10px] font-bold text-indigo-700">
                              {data.listasPrecios?.[1]?.nombre || 'Mayorista'}
                            </span>
                            <span className="text-[11px] font-semibold text-slate-700">{formatCRC(p.precios?.mayorista)}</span>
                          </div>
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-sans rounded bg-amber-50 px-1.5 py-0.5 text-[10px] font-bold text-amber-700">
                              {data.listasPrecios?.[2]?.nombre || 'Especial'}
                            </span>
                            <span className="text-[11px] font-semibold text-slate-700">{formatCRC(p.precios?.especial)}</span>
                          </div>
                        </div>
                      )}
                    </td>

                    <td className="px-3 py-3 text-center">
                      <span
                        className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 font-mono text-xs font-extrabold ${
                          p.margenReal < (p.margenMinimoPct || 18)
                            ? 'bg-rose-100 text-rose-700'
                            : 'bg-emerald-50 text-emerald-700'
                        }`}
                      >
                        {p.margenReal < (p.margenMinimoPct || 18) ? (
                          <AlertTriangle className="h-3.5 w-3.5" />
                        ) : (
                          <ShieldCheck className="h-3.5 w-3.5" />
                        )}
                        {p.margenReal.toFixed(1)}%
                      </span>
                    </td>

                    <td className="px-3 py-3">
                      {isEditing ? (
                        <div className="flex flex-col gap-1.5 min-w-[155px]">
                          <label className="flex items-center justify-between gap-1.5">
                            <span className="text-[11px] font-bold text-slate-600">Desc. Máx:</span>
                            <div className="flex items-center gap-1">
                              <input
                                type="number"
                                min={0}
                                max={80}
                                value={draft.descuentoMaxAutorizado}
                                onChange={(e) => setDraft({ ...draft, descuentoMaxAutorizado: e.target.value })}
                                className="w-14 rounded-lg border border-slate-300 bg-white px-1.5 py-1 text-center font-mono text-xs font-bold"
                              />
                              <span className="text-[11px] font-bold text-slate-500">%</span>
                            </div>
                          </label>
                          <label className="flex items-center justify-between gap-1.5">
                            <span className="text-[11px] font-bold text-slate-600">Margen Mín:</span>
                            <div className="flex items-center gap-1">
                              <input
                                type="number"
                                min={0}
                                max={90}
                                value={draft.margenMinimoPct}
                                onChange={(e) => setDraft({ ...draft, margenMinimoPct: e.target.value })}
                                className="w-14 rounded-lg border border-slate-300 bg-white px-1.5 py-1 text-center font-mono text-xs font-bold"
                              />
                              <span className="text-[11px] font-bold text-slate-500">%</span>
                            </div>
                          </label>
                        </div>
                      ) : (
                        <div className="space-y-1 min-w-[130px] text-[11px]">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-slate-500">Desc. Máx:</span>
                            <span className="font-mono font-bold text-slate-800">{p.descuentoMaxAutorizado}%</span>
                          </div>
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-slate-500">Margen Mín:</span>
                            <span className="font-mono font-bold text-emerald-700">{p.margenMinimoPct}%</span>
                          </div>
                        </div>
                      )}
                    </td>

                    <td className="px-3 py-3 text-right whitespace-nowrap">
                      {isEditing ? (
                        <div className="inline-flex flex-col gap-1.5">
                          <button
                            onClick={() => saveEdit(p)}
                            className="pn-btn-primary inline-flex items-center justify-center gap-1 rounded-lg px-3 py-1.5 text-[11px] font-bold"
                          >
                            <Save className="h-3.5 w-3.5" /> Guardar
                          </button>
                          <button
                            onClick={() => setEditingId(null)}
                            className="pn-btn-outline rounded-lg px-3 py-1 text-[11px] font-bold"
                          >
                            Cancelar
                          </button>
                        </div>
                      ) : (
                        <div className="inline-flex gap-1.5">
                          <button
                            onClick={() => startEdit(p)}
                            className="pn-btn-outline rounded-lg px-3 py-1.5 text-[11px] font-bold"
                          >
                            Ajustar
                          </button>
                          <button
                            onClick={() => setHistoryProduct(p)}
                            className="pn-btn-outline rounded-lg p-1.5 text-slate-500"
                            title="Ver historial de costos"
                          >
                            <History className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Email Alerts Log */}
      <div className="pn-card p-4 space-y-2.5">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
            <Mail className="h-4 w-4 text-indigo-600" /> Bitácora de Correos Automáticos (Alertas de Costo y Cierres)
          </h3>
          <span className="text-xs text-slate-500">{data.alertasCorreo.length} registro(s)</span>
        </div>
        {data.alertasCorreo.length === 0 ? (
          <p className="text-xs text-slate-400">No hay correos registrados aún.</p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
            {data.alertasCorreo.slice(0, 6).map((mail) => (
              <div key={mail.id} className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs space-y-1">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-slate-900">{mail.asunto}</span>
                  <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
                    Enviado
                  </span>
                </div>
                <p className="text-slate-600">{mail.resumen}</p>
                <div className="text-[10px] text-slate-400">
                  Para: {mail.destinatarios} • {new Date(mail.fecha).toLocaleString('es-CR')}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Cost History Modal */}
      {historyProduct && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-5 shadow-2xl space-y-3">
            <div className="flex items-center justify-between">
              <h4 className="text-sm font-bold text-slate-900">Historial de Costos — {historyProduct.codigo}</h4>
              <button onClick={() => setHistoryProduct(null)} className="text-xs font-bold text-slate-500">
                Cerrar
              </button>
            </div>
            <p className="text-xs text-slate-600">{historyProduct.descripcion}</p>
            <div className="space-y-1.5 max-h-60 overflow-y-auto">
              {(historyProduct.historialCostos || []).length === 0 ? (
                <p className="text-xs text-slate-400">Sin historial registrado.</p>
              ) : (
                historyProduct.historialCostos.map((h, i) => (
                  <div key={i} className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2 text-xs">
                    <div>
                      <div className="font-bold text-slate-800">{h.proveedor}</div>
                      <div className="text-[10px] text-slate-500">{h.fecha}</div>
                    </div>
                    <span className="font-mono font-bold text-slate-900">{formatCRC(h.costo)}</span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
