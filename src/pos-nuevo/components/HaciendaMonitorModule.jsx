import React, { useState } from 'react';
import {
  FileCheck2,
  FileWarning,
  Clock,
  FileX2,
  Upload,
  Eye,
  Download,
  RotateCcw,
  CheckCircle2,
  AlertOctagon,
  Sparkles,
  FileCode2,
} from 'lucide-react';
import { usePosNuevo } from '../store/PosNuevoContext';
import { formatCRC, TIPOS_DOCUMENTO_V44 } from '../data/haciendaConstants';
import { downloadThreeFilePackage, parseSupplierXml } from '../services/haciendaV44Service';
import TicketPreviewModal from './TicketPreviewModal';

const SAMPLE_SUPPLIER_XML = `<?xml version="1.0" encoding="utf-8"?>
<FacturaElectronica>
  <Clave>50608122600310155443300100001010000008899199887766</Clave>
  <NumeroConsecutivo>00100001010000008899</NumeroConsecutivo>
  <FechaEmision>${new Date().toISOString()}</FechaEmision>
  <Emisor>
    <Nombre>COFASA DISTRIBUIDORA FARMACÉUTICA S.A.</Nombre>
    <Identificacion><Tipo>02</Tipo><Numero>3101554433</Numero></Identificacion>
  </Emisor>
  <DetalleServicio>
    <LineaDetalle>
      <NumeroLinea>1</NumeroLinea>
      <CodigoCABYS>3526000010200</CodigoCABYS>
      <CodigoComercial><Tipo>01</Tipo><Codigo>MED-002</Codigo></CodigoComercial>
      <Cantidad>40</Cantidad>
      <Detalle>Ibuprofeno 400mg Caja x 30 Cápsulas Blandas</Detalle>
      <PrecioUnitario>2450</PrecioUnitario>
      <Impuesto><Codigo>01</Codigo><Tarifa>2</Tarifa><Monto>1960</Monto></Impuesto>
      <MontoTotalLinea>99960</MontoTotalLinea>
    </LineaDetalle>
    <LineaDetalle>
      <NumeroLinea>2</NumeroLinea>
      <CodigoCABYS>3526000050100</CodigoCABYS>
      <CodigoComercial><Tipo>01</Tipo><Codigo>GAS-005</Codigo></CodigoComercial>
      <Cantidad>25</Cantidad>
      <Detalle>Omeprazol 20mg Frasco x 28 Cápsulas</Detalle>
      <PrecioUnitario>3050</PrecioUnitario>
      <Impuesto><Codigo>01</Codigo><Tarifa>2</Tarifa><Monto>1525</Monto></Impuesto>
      <MontoTotalLinea>77775</MontoTotalLinea>
    </LineaDetalle>
  </DetalleServicio>
  <ResumenFactura>
    <TotalImpuesto>3485</TotalImpuesto>
    <TotalComprobante>177735</TotalComprobante>
  </ResumenFactura>
</FacturaElectronica>`;

export default function HaciendaMonitorModule() {
  const {
    data,
    anularConNotaCredito,
    addSupplierXmlPurchase,
    emitirMensajeReceptor,
    notify,
  } = usePosNuevo();

  const [subTab, setSubTab] = useState('ventas'); // 'ventas' | 'compras'
  const [previewDoc, setPreviewDoc] = useState(null);
  const [errorDoc, setErrorDoc] = useState(null);
  const [syncCostsOnAccept, setSyncCostsOnAccept] = useState(true);

  const handleUploadSupplierXml = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (evt) => {
      try {
        const parsed = parseSupplierXml(evt.target.result);
        addSupplierXmlPurchase(parsed);
      } catch (err) {
        notify(err.message, 'error');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleLoadSampleXml = () => {
    try {
      const parsed = parseSupplierXml(SAMPLE_SUPPLIER_XML);
      addSupplierXmlPurchase(parsed);
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  return (
    <div className="space-y-4">
      {/* Sub-tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-xl bg-slate-200/70 p-1">
          <button
            onClick={() => setSubTab('ventas')}
            className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-bold transition ${
              subTab === 'ventas' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
            }`}
          >
            <FileCheck2 className="h-4 w-4 text-emerald-600" /> Comprobantes Emitidos ({data.ventas.length})
          </button>
          <button
            onClick={() => setSubTab('compras')}
            className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-bold transition ${
              subTab === 'compras' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
            }`}
          >
            <FileCode2 className="h-4 w-4 text-indigo-600" /> Recepción de Compras / Mensaje Receptor ({data.comprasRecibidas.length})
          </button>
        </div>
      </div>

      {subTab === 'ventas' ? (
        /* Bandeja de Estados Hacienda (Ventas) */
        <div className="pn-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                <tr>
                  <th className="px-3.5 py-3 font-bold">Tipo / Consecutivo (20 díg.)</th>
                  <th className="px-3 py-3 font-bold">Fecha / Receptor</th>
                  <th className="px-3 py-3 font-bold text-right">Total</th>
                  <th className="px-3 py-3 font-bold text-center">Estado Hacienda v4.4</th>
                  <th className="px-3 py-3 font-bold text-right">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.ventas.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-4 py-10 text-center text-slate-400">
                      No hay comprobantes emitidos en el entorno de pruebas.
                    </td>
                  </tr>
                ) : (
                  data.ventas.map((v) => {
                    const tipoObj = TIPOS_DOCUMENTO_V44.find((t) => t.code === v.tipoDocumento);
                    return (
                      <tr key={v.id} className="hover:bg-slate-50/70">
                        <td className="px-3.5 py-3">
                          <div className="flex items-center gap-1.5">
                            <span
                              className={`rounded px-1.5 py-0.5 font-mono text-[10px] font-bold ${
                                v.tipoDocumento === '03'
                                  ? 'bg-rose-100 text-rose-700'
                                  : v.tipoDocumento === '01'
                                  ? 'bg-indigo-100 text-indigo-800'
                                  : 'bg-slate-200 text-slate-800'
                              }`}
                            >
                              {tipoObj?.short || v.tipoDocumento}
                            </span>
                            <span className="font-mono font-bold text-slate-900">{v.consecutivo}</span>
                          </div>
                          <div className="mt-0.5 font-mono text-[10px] text-slate-400 truncate max-w-[260px]">
                            Clave: {v.clave}
                          </div>
                        </td>
                        <td className="px-3 py-3">
                          <div className="font-semibold text-slate-800">
                            {v.receptor?.nombre || 'Consumidor Final'}
                          </div>
                          <div className="text-[11px] text-slate-500">
                            {new Date(v.fecha).toLocaleString('es-CR')}
                          </div>
                        </td>
                        <td className="px-3 py-3 text-right font-mono font-bold text-slate-900">
                          {formatCRC(v.total)}
                        </td>
                        <td className="px-3 py-3 text-center">
                          {v.anuladoPorNC ? (
                            <span className="inline-flex items-center gap-1 rounded-full bg-slate-200 px-2.5 py-0.5 text-[10px] font-bold text-slate-700">
                              <RotateCcw className="h-3 w-3" /> Anulado por NC
                            </span>
                          ) : v.estadoHacienda === 'aceptado' ? (
                            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-[10px] font-bold text-emerald-800">
                              <CheckCircle2 className="h-3 w-3" /> Aceptado
                            </span>
                          ) : v.estadoHacienda === 'rechazado' ? (
                            <button
                              onClick={() => setErrorDoc(v)}
                              className="inline-flex items-center gap-1 rounded-full bg-rose-100 px-2.5 py-0.5 text-[10px] font-bold text-rose-800 hover:bg-rose-200"
                            >
                              <FileWarning className="h-3 w-3" /> Rechazado (Ver XML)
                            </button>
                          ) : (
                            <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 text-[10px] font-bold text-amber-800">
                              <Clock className="h-3 w-3" /> Pendiente de envío
                            </span>
                          )}
                        </td>
                        <td className="px-3 py-3 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1">
                            <button
                              onClick={() => setPreviewDoc(v)}
                              className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-100"
                              title="Ver representación gráfica"
                            >
                              <Eye className="h-3.5 w-3.5" />
                            </button>
                            <button
                              onClick={() => downloadThreeFilePackage(v, data.emisor)}
                              className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11px] font-semibold text-emerald-700 hover:bg-emerald-50"
                              title="Descargar paquete 3 archivos"
                            >
                              <Download className="h-3.5 w-3.5" />
                            </button>
                            {v.tipoDocumento !== '03' && !v.anuladoPorNC && (
                              <button
                                onClick={() => anularConNotaCredito(v.id)}
                                className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1 text-[11px] font-bold text-rose-700 hover:bg-rose-100"
                              >
                                <FileX2 className="h-3.5 w-3.5" /> Anular (NC)
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        /* Recepción de Compras (Mensaje Receptor) */
        <div className="space-y-4">
          <div className="pn-card p-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                Recepción de Facturas XML de Proveedores (Mensaje Receptor 05 / 06 / 07)
              </h3>
              <p className="text-xs text-slate-500">
                Lee costos automáticamente del XML, actualiza el Monitor de Costos y dispara alertas si supera el umbral.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                onClick={handleLoadSampleXml}
                className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-200 bg-indigo-50 px-3 py-2 text-xs font-bold text-indigo-700 hover:bg-indigo-100"
              >
                <Sparkles className="h-4 w-4" /> Simular XML Proveedor
              </button>
              <label className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-bold text-white hover:bg-slate-800 cursor-pointer">
                <Upload className="h-4 w-4" /> Cargar XML de Compra
                <input type="file" accept=".xml" onChange={handleUploadSupplierXml} className="hidden" />
              </label>
            </div>
          </div>

          <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={syncCostsOnAccept}
              onChange={(e) => setSyncCostsOnAccept(e.target.checked)}
            />
            Al aceptar la compra, actualizar costos en el Monitor de Costos, sumar existencias en Bodega y evaluar alerta (&ge;{data.emisor.umbralAlertaVariacionPct}%)
          </label>

          <div className="space-y-3">
            {data.comprasRecibidas.length === 0 ? (
              <div className="pn-card p-10 text-center text-xs text-slate-400">
                No hay XML de compras cargados. Usa &ldquo;Cargar XML de Compra&rdquo; o &ldquo;Simular XML Proveedor&rdquo;.
              </div>
            ) : (
              data.comprasRecibidas.map((comp) => (
                <div key={comp.id} className="pn-card p-4 space-y-3">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs font-bold text-indigo-700">{comp.id}</span>
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                            comp.estadoReceptor === '05'
                              ? 'bg-emerald-100 text-emerald-800'
                              : comp.estadoReceptor === '06'
                              ? 'bg-amber-100 text-amber-800'
                              : comp.estadoReceptor === '07'
                              ? 'bg-rose-100 text-rose-800'
                              : 'bg-slate-100 text-slate-700'
                          }`}
                        >
                          {comp.estadoReceptor === 'pendiente'
                            ? 'Pendiente de Confirmación'
                            : comp.estadoReceptor === '05'
                            ? 'Aceptación Total (05)'
                            : comp.estadoReceptor === '06'
                            ? 'Aceptación Parcial (06)'
                            : 'Rechazado (07)'}
                        </span>
                        {comp.costosSincronizados && (
                          <span className="rounded-full bg-blue-50 px-2 py-0.5 text-[10px] font-bold text-blue-700">
                            Costos Sincronizados
                          </span>
                        )}
                      </div>
                      <h4 className="mt-1 text-sm font-bold text-slate-900">{comp.proveedorNombre}</h4>
                      <div className="text-[11px] text-slate-500 font-mono">
                        Cédula: {comp.proveedorCedula} • Cons: {comp.consecutivoProveedor}
                      </div>
                    </div>

                    <div className="text-right">
                      <div className="text-[10px] uppercase font-bold text-slate-400">Total Factura Compra</div>
                      <div className="text-lg font-extrabold font-mono text-slate-900">
                        {formatCRC(comp.totalFactura)}
                      </div>
                    </div>
                  </div>

                  {/* Line Items */}
                  <div className="overflow-x-auto rounded-xl border border-slate-200">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-slate-50 text-slate-600">
                        <tr>
                          <th className="px-3 py-2 font-bold">Código / CAByS</th>
                          <th className="px-3 py-2 font-bold">Descripción</th>
                          <th className="px-3 py-2 font-bold text-right">Cant.</th>
                          <th className="px-3 py-2 font-bold text-right">Costo Unit. XML</th>
                          <th className="px-3 py-2 font-bold text-right">Total Línea</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {(comp.items || []).map((it, idx) => (
                          <tr key={idx}>
                            <td className="px-3 py-2 font-mono text-[11px]">
                              {it.codigo} <span className="text-slate-400">/ {it.cabys}</span>
                            </td>
                            <td className="px-3 py-2 font-semibold text-slate-800">{it.descripcion}</td>
                            <td className="px-3 py-2 text-right font-mono">{it.cantidad}</td>
                            <td className="px-3 py-2 text-right font-mono font-bold text-indigo-700">
                              {formatCRC(it.costoUnitario)}
                            </td>
                            <td className="px-3 py-2 text-right font-mono">{formatCRC(it.totalLinea)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  {/* Mensaje Receptor Actions */}
                  {comp.estadoReceptor === 'pendiente' ? (
                    <div className="flex flex-wrap justify-end gap-2">
                      <button
                        onClick={() => emitirMensajeReceptor(comp.id, '07', false)}
                        className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-bold text-rose-700 hover:bg-rose-100"
                      >
                        Rechazar (07)
                      </button>
                      <button
                        onClick={() => emitirMensajeReceptor(comp.id, '06', syncCostsOnAccept)}
                        className="rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2 text-xs font-bold text-amber-800 hover:bg-amber-100"
                      >
                        Aceptación Parcial (06)
                      </button>
                      <button
                        onClick={() => emitirMensajeReceptor(comp.id, '05', syncCostsOnAccept)}
                        className="rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-700 shadow-sm"
                      >
                        Aceptación Total (05) + Actualizar Costos
                      </button>
                    </div>
                  ) : (
                    <div className="text-[11px] font-mono text-slate-500">
                      Consecutivo Mensaje Receptor emitido: <strong>{comp.consecutivoReceptor}</strong>
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* XML Rejection Error Modal */}
      {errorDoc && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4">
          <div className="w-full max-w-lg rounded-2xl bg-white p-5 shadow-2xl space-y-3">
            <div className="flex items-center gap-2 text-rose-700">
              <AlertOctagon className="h-5 w-5" />
              <h4 className="text-sm font-bold">Detalle de Rechazo XML Hacienda v4.4</h4>
            </div>
            <div className="rounded-xl bg-rose-50 border border-rose-200 p-3 text-xs font-mono text-rose-900">
              <div><strong>Consecutivo:</strong> {errorDoc.consecutivo}</div>
              <div className="mt-1"><strong>Clave:</strong> {errorDoc.clave}</div>
              <div className="mt-2 border-t border-rose-200 pt-2">
                <strong>Respuesta Hacienda:</strong> {errorDoc.mensajeHacienda}
              </div>
            </div>
            <div className="flex justify-end">
              <button
                onClick={() => setErrorDoc(null)}
                className="rounded-xl bg-slate-900 px-4 py-2 text-xs font-bold text-white"
              >
                Entendido
              </button>
            </div>
          </div>
        </div>
      )}

      <TicketPreviewModal doc={previewDoc} emisor={data.emisor} onClose={() => setPreviewDoc(null)} />
    </div>
  );
}
