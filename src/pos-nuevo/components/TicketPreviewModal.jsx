import React from 'react';
import { X, Printer, Download, FileCode2, CheckCircle2, Clock, AlertTriangle } from 'lucide-react';
import { formatCRC, MEDIOS_PAGO_V44, TIPOS_DOCUMENTO_V44 } from '../data/haciendaConstants';
import { downloadThreeFilePackage, generateTicket80mmHtml } from '../services/haciendaV44Service';

export default function TicketPreviewModal({ doc, emisor, onClose }) {
  if (!doc) return null;

  const tipoObj = TIPOS_DOCUMENTO_V44.find((t) => t.code === doc.tipoDocumento);
  const pagoObj = MEDIOS_PAGO_V44.find((m) => m.code === doc.medioPago);

  const handlePrint = () => {
    const html = generateTicket80mmHtml(doc, emisor);
    const win = window.open('', '_blank', 'width=420,height=720');
    if (win) {
      win.document.write(html);
      win.document.close();
      setTimeout(() => win.print(), 250);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-3 backdrop-blur-sm">
      <div className="w-full max-w-lg max-h-[92vh] overflow-hidden rounded-2xl bg-white shadow-2xl border border-slate-200 flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5 bg-slate-50">
          <div className="flex items-center gap-2">
            <FileCode2 className="h-5 w-5 text-emerald-600" />
            <div>
              <h3 className="text-sm font-bold text-slate-900">Representación Gráfica (Ticket 80mm / PDF)</h3>
              <p className="text-xs text-slate-500">Hacienda Costa Rica v4.4 • Paquete de 3 archivos</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-200 hover:text-slate-700"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Ticket Preview Body */}
        <div className="overflow-y-auto p-5 bg-slate-100/70">
          <div className="mx-auto max-w-sm rounded-xl bg-white p-5 shadow-sm border border-slate-200 font-mono text-xs text-slate-800">
            <div className="text-center border-b border-dashed border-slate-300 pb-3">
              <div className="text-sm font-extrabold text-slate-900">
                {emisor.nombreComercial || emisor.razonSocial}
              </div>
              <div className="text-[11px] text-slate-600">{emisor.razonSocial}</div>
              <div className="text-[11px] text-slate-500">
                Cédula: {emisor.identificacion} • Act: {(emisor.actividadesEconomicas || []).join(', ')}
              </div>
              <div className="mt-2 inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-bold text-slate-800">
                {tipoObj?.name || 'Comprobante Electrónico'} ({doc.tipoDocumento})
              </div>
              <div className="mt-1 text-[10px] text-slate-500">{new Date(doc.fecha).toLocaleString('es-CR')}</div>
            </div>

            {/* Clave 50 & Consecutivo 20 */}
            <div className="my-3 rounded-lg bg-slate-50 p-2.5 border border-slate-200 space-y-1.5">
              <div>
                <div className="text-[10px] font-bold uppercase text-slate-500">Consecutivo (20 dígitos)</div>
                <div className="break-all text-[11px] font-bold text-slate-900">{doc.consecutivo}</div>
              </div>
              <div>
                <div className="text-[10px] font-bold uppercase text-slate-500">Clave Numérica (50 dígitos)</div>
                <div className="break-all text-[10px] text-slate-700">{doc.clave}</div>
              </div>
              <div className="flex items-center gap-1.5 pt-1">
                {doc.estadoHacienda === 'aceptado' && (
                  <span className="inline-flex items-center gap-1 rounded bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
                    <CheckCircle2 className="h-3 w-3" /> ACEPTADO HACIENDA
                  </span>
                )}
                {doc.estadoHacienda === 'pendiente' && (
                  <span className="inline-flex items-center gap-1 rounded bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800">
                    <Clock className="h-3 w-3" /> PENDIENTE / OFFLINE
                  </span>
                )}
                {doc.estadoHacienda === 'rechazado' && (
                  <span className="inline-flex items-center gap-1 rounded bg-rose-100 px-2 py-0.5 text-[10px] font-bold text-rose-800">
                    <AlertTriangle className="h-3 w-3" /> RECHAZADO
                  </span>
                )}
              </div>
            </div>

            {/* Receptor */}
            <div className="mb-3 border-b border-dashed border-slate-300 pb-2 text-[11px]">
              {doc.receptor ? (
                <>
                  <div><strong>Receptor:</strong> {doc.receptor.nombre}</div>
                  <div><strong>ID:</strong> {doc.receptor.numeroId} • <strong>Act. Ec.:</strong> {doc.receptor.actividadEconomica}</div>
                  <div><strong>Correo:</strong> {doc.receptor.correo}</div>
                </>
              ) : (
                <div><strong>Cliente:</strong> Consumidor Final (Tiquete Electrónico)</div>
              )}
            </div>

            {/* Line Items */}
            <div className="space-y-2 border-b border-dashed border-slate-300 pb-3">
              {(doc.items || []).map((item, idx) => (
                <div key={idx} className="flex justify-between gap-2">
                  <div className="flex-1">
                    <div className="font-bold text-slate-900">{item.descripcion}</div>
                    <div className="text-[10px] text-slate-500">
                      {item.cantidad} x {formatCRC(item.precioUnitario)} • CAByS: {item.cabys} • IVA {item.tarifaIva}%
                    </div>
                  </div>
                  <div className="font-bold text-slate-900 whitespace-nowrap">{formatCRC(item.totalLinea)}</div>
                </div>
              ))}
            </div>

            {/* Totals */}
            <div className="mt-3 space-y-1 text-[11px]">
              <div className="flex justify-between">
                <span>Subtotal Neto:</span>
                <span>{formatCRC(doc.subtotalNeto)}</span>
              </div>
              {doc.totalDescuentos > 0 && (
                <div className="flex justify-between text-emerald-700">
                  <span>Descuentos:</span>
                  <span>-{formatCRC(doc.totalDescuentos)}</span>
                </div>
              )}
              <div className="flex justify-between">
                <span>IVA Total:</span>
                <span>{formatCRC(doc.totalImpuesto)}</span>
              </div>
              <div className="flex justify-between border-t border-slate-800 pt-1.5 text-sm font-extrabold text-slate-900">
                <span>TOTAL:</span>
                <span>{formatCRC(doc.total)}</span>
              </div>
              <div className="flex justify-between pt-1 text-[10px] text-slate-500">
                <span>Medio de Pago v4.4:</span>
                <span>{pagoObj?.label || doc.medioPago}</span>
              </div>
            </div>

            {/* Official Legend */}
            <div className="mt-4 border-t border-dashed border-slate-300 pt-2.5 text-center text-[10px] leading-relaxed text-slate-500">
              Autorizado mediante resolución de Facturación Electrónica v4.4 (TRIBU-CR / DGT) del Ministerio de Hacienda de Costa Rica.
              <br />
              Entorno: {emisor.entorno === 'produccion' ? 'PRODUCCIÓN' : 'PRUEBAS / SANDBOX'}
            </div>
          </div>
        </div>

        {/* Micro-aviso interno de existencia baja (no se imprime en el ticket) */}
        {(doc.items || []).some((it) => it.stockBajoTrasVenta) && (
          <div className="border-t border-amber-200/80 bg-amber-50/70 px-5 py-2 text-[11px] text-amber-900 flex flex-wrap items-center gap-x-3 gap-y-1">
            <span className="font-bold text-amber-800">Nota interna de stock:</span>
            {(doc.items || [])
              .filter((it) => it.stockBajoTrasVenta)
              .map((it, i) => (
                <span key={i} className="text-amber-800/90">
                  {it.descripcion.split(' ').slice(0, 3).join(' ')}:{' '}
                  <strong className="font-mono">{it.stockRestante} u.</strong> restantes
                </span>
              ))}
          </div>
        )}

        {/* Footer Actions */}
        <div className="flex flex-wrap items-center justify-end gap-2 border-t border-slate-200 bg-white px-5 py-3.5">
          <button
            onClick={handlePrint}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <Printer className="h-4 w-4" /> Imprimir Ticket 80mm / PDF
          </button>
          <button
            onClick={() => downloadThreeFilePackage(doc, emisor)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700 shadow-sm"
          >
            <Download className="h-4 w-4" /> Descargar Paquete 3 Archivos (XML + Resp + PDF)
          </button>
        </div>
      </div>
    </div>
  );
}
