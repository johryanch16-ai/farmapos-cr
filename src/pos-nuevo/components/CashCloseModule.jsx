import React, { useMemo, useState } from 'react';
import { Calculator, Mail, FileDown, CheckCircle2, AlertTriangle, Printer } from 'lucide-react';
import { usePosNuevo } from '../store/PosNuevoContext';
import { formatCRC, MEDIOS_PAGO_V44 } from '../data/haciendaConstants';
import { downloadTextFile, generateCashCloseHtml } from '../services/haciendaV44Service';

export default function CashCloseModule() {
  const { data, registrarCierreCaja } = usePosNuevo();
  const [cajero, setCajero] = useState('Caja Principal #01');
  const [destinatarios, setDestinatarios] = useState(data.emisor.correosCierreCaja || '');
  const [notas, setNotas] = useState('');
  const [reportados, setReportados] = useState({
    '01': '',
    '02': '',
    '04': '',
    '03': '',
    '06': '',
  });

  // Sum valid sales (excluding Credit Notes '03' and voided docs)
  const expectedByMethod = useMemo(() => {
    const totals = { '01': 0, '02': 0, '03': 0, '04': 0, '05': 0, '06': 0 };
    data.ventas.forEach((v) => {
      if (v.tipoDocumento === '03' || v.anuladoPorNC) return;
      const code = v.medioPago || '01';
      totals[code] = (totals[code] || 0) + (Number(v.total) || 0);
    });
    return totals;
  }, [data.ventas]);

  const rows = useMemo(() => {
    const keys = ['01', '02', '04', '03', '06'];
    return keys.map((code) => {
      const mp = MEDIOS_PAGO_V44.find((m) => m.code === code);
      const esperado = expectedByMethod[code] || 0;
      const reportado = reportados[code] === '' ? esperado : Number(reportados[code]) || 0;
      return {
        code,
        label: mp?.label || code,
        esperado,
        reportado,
        diferencia: reportado - esperado,
      };
    });
  }, [expectedByMethod, reportados]);

  const totalEsperado = rows.reduce((a, r) => a + r.esperado, 0);
  const totalReportado = rows.reduce((a, r) => a + r.reportado, 0);
  const diferenciaTotal = totalReportado - totalEsperado;

  const handleCerrarCaja = () => {
    const destList = destinatarios
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    const cierre = registrarCierreCaja({
      cajero,
      desglose: rows,
      totalEsperado,
      totalReportado,
      diferenciaTotal,
      notas,
      destinatarios: destList,
    });

    const html = generateCashCloseHtml(cierre, data.emisor);
    downloadTextFile(`Cierre_Caja_${cierre.id}.html`, html, 'text/html;charset=utf-8');
    setNotas('');
  };

  const handlePrintCierre = (cierre) => {
    const html = generateCashCloseHtml(cierre, data.emisor);
    const w = window.open('', '_blank', 'width=800,height=720');
    if (w) {
      w.document.write(html);
      w.document.close();
      setTimeout(() => w.print(), 250);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
      {/* Arqueo Diario */}
      <div className="lg:col-span-7 pn-card p-5 space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
              <Calculator className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900">Arqueo y Cierre de Caja Automatizado</h2>
              <p className="text-xs text-slate-500">
                Al cerrar genera el resumen PDF/HTML y lo envía automáticamente por correo.
              </p>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Responsable / Caja</label>
            <input
              type="text"
              value={cajero}
              onChange={(e) => setCajero(e.target.value)}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              Destinatarios de Correo (separados por coma)
            </label>
            <input
              type="text"
              value={destinatarios}
              onChange={(e) => setDestinatarios(e.target.value)}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
            />
          </div>
        </div>

        <div className="overflow-x-auto rounded-xl border border-slate-200">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-600">
              <tr>
                <th className="px-3 py-2.5 font-bold">Medio de Pago</th>
                <th className="px-3 py-2.5 font-bold text-right">Esperado Sistema</th>
                <th className="px-3 py-2.5 font-bold text-right">Conteo Físico (₡)</th>
                <th className="px-3 py-2.5 font-bold text-right">Diferencia</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rows.map((r) => (
                <tr key={r.code}>
                  <td className="px-3 py-2.5 font-semibold text-slate-800">{r.label}</td>
                  <td className="px-3 py-2.5 text-right font-mono text-slate-700">{formatCRC(r.esperado)}</td>
                  <td className="px-3 py-2.5 text-right">
                    <input
                      type="number"
                      placeholder={String(r.esperado)}
                      value={reportados[r.code]}
                      onChange={(e) => setReportados({ ...reportados, [r.code]: e.target.value })}
                      className="w-28 rounded-lg border border-slate-200 px-2 py-1 text-right font-mono text-xs"
                    />
                  </td>
                  <td
                    className={`px-3 py-2.5 text-right font-mono font-bold ${
                      r.diferencia === 0 ? 'text-emerald-600' : 'text-rose-600'
                    }`}
                  >
                    {formatCRC(r.diferencia)}
                  </td>
                </tr>
              ))}
              <tr className="bg-slate-900 text-white font-bold">
                <td className="px-3 py-3">TOTAL GENERAL</td>
                <td className="px-3 py-3 text-right font-mono">{formatCRC(totalEsperado)}</td>
                <td className="px-3 py-3 text-right font-mono">{formatCRC(totalReportado)}</td>
                <td
                  className={`px-3 py-3 text-right font-mono ${
                    diferenciaTotal === 0 ? 'text-emerald-400' : 'text-rose-400'
                  }`}
                >
                  {formatCRC(diferenciaTotal)}
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-600 mb-1">Observaciones del Arqueo</label>
          <textarea
            rows={2}
            value={notas}
            onChange={(e) => setNotas(e.target.value)}
            placeholder="Ej: Fondo de caja inicial ₡50,000, sin novedades..."
            className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
          />
        </div>

        <button
          onClick={handleCerrarCaja}
          className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-3 text-sm font-bold text-white hover:bg-emerald-700 shadow-sm"
        >
          <Mail className="h-4 w-4" /> Cerrar Caja, Descargar Resumen HTML/PDF y Enviar Correo
        </button>
      </div>

      {/* Historial de Cierres */}
      <div className="lg:col-span-5 pn-card p-5 space-y-3">
        <h3 className="text-sm font-bold text-slate-900">Historial de Cierres de Caja ({data.cierresCaja.length})</h3>
        {data.cierresCaja.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-200 py-10 text-center text-xs text-slate-400">
            Aún no se han realizado cierres de caja en este entorno de pruebas.
          </div>
        ) : (
          <div className="space-y-2.5 max-h-[520px] overflow-y-auto pr-1">
            {data.cierresCaja.map((c) => (
              <div key={c.id} className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-xs font-bold text-slate-800">{c.id}</span>
                  <span
                    className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                      c.diferenciaTotal === 0
                        ? 'bg-emerald-100 text-emerald-800'
                        : 'bg-rose-100 text-rose-800'
                    }`}
                  >
                    {c.diferenciaTotal === 0 ? (
                      <>
                        <CheckCircle2 className="h-3 w-3" /> Cuadrado
                      </>
                    ) : (
                      <>
                        <AlertTriangle className="h-3 w-3" /> Dif: {formatCRC(c.diferenciaTotal)}
                      </>
                    )}
                  </span>
                </div>
                <div className="text-xs text-slate-600">
                  {c.cajero} • {new Date(c.fecha).toLocaleString('es-CR')}
                </div>
                <div className="flex items-center justify-between text-xs font-bold text-slate-900">
                  <span>Total Reportado: {formatCRC(c.totalReportado)}</span>
                  <div className="flex gap-1.5">
                    <button
                      onClick={() => handlePrintCierre(c)}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-100"
                    >
                      <Printer className="h-3 w-3" /> PDF
                    </button>
                    <button
                      onClick={() =>
                        downloadTextFile(
                          `Cierre_Caja_${c.id}.html`,
                          generateCashCloseHtml(c, data.emisor),
                          'text/html;charset=utf-8'
                        )
                      }
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-100"
                    >
                      <FileDown className="h-3 w-3" /> HTML
                    </button>
                  </div>
                </div>
                <div className="text-[10px] text-emerald-700 flex items-center gap-1">
                  <Mail className="h-3 w-3" /> Enviado a: {(c.destinatarios || []).join(', ')}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
