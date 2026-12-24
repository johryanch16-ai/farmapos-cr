import React, { useMemo, useState } from 'react';
import {
  X,
  Upload,
  FileCode2,
  CheckCircle2,
  Sparkles,
  PlusCircle,
  Link2,
} from 'lucide-react';
import { usePosNuevo } from '../store/PosNuevoContext';
import { formatCRC } from '../data/haciendaConstants';
import { parseSupplierXml } from '../services/haciendaV44Service';

const SAMPLE_XML_V44 = `<?xml version="1.0" encoding="utf-8"?>
<FacturaElectronica>
  <Clave>50623122600310122334400100001010000009123187654321</Clave>
  <NumeroConsecutivo>00100001010000009123</NumeroConsecutivo>
  <FechaEmision>${new Date().toISOString()}</FechaEmision>
  <Emisor>
    <Nombre>CEFA CENTRAL FARMACÉUTICA S.A.</Nombre>
    <Identificacion><Tipo>02</Tipo><Numero>3101223344</Numero></Identificacion>
  </Emisor>
  <DetalleServicio>
    <LineaDetalle>
      <NumeroLinea>1</NumeroLinea>
      <CodigoCABYS>3526000010100</CodigoCABYS>
      <CodigoComercial><Tipo>01</Tipo><Codigo>MED-001</Codigo></CodigoComercial>
      <Cantidad>30</Cantidad>
      <UnidadMedida>Caja</UnidadMedida>
      <Detalle>Acetaminofén 500mg Caja x 20 Tabletas</Detalle>
      <PrecioUnitario>1640</PrecioUnitario>
      <Impuesto><Codigo>01</Codigo><CodigoTarifaIVA>03</CodigoTarifaIVA><Tarifa>2</Tarifa><Monto>984</Monto></Impuesto>
      <MontoTotalLinea>50184</MontoTotalLinea>
    </LineaDetalle>
    <LineaDetalle>
      <NumeroLinea>2</NumeroLinea>
      <CodigoCABYS>3526000060100</CodigoCABYS>
      <CodigoComercial><Tipo>01</Tipo><Codigo>ANT-099</Codigo></CodigoComercial>
      <Cantidad>20</Cantidad>
      <UnidadMedida>Caja</UnidadMedida>
      <Detalle>Cetirizina 10mg Caja x 10 Tabletas Recubiertas</Detalle>
      <PrecioUnitario>1950</PrecioUnitario>
      <Impuesto><Codigo>01</Codigo><CodigoTarifaIVA>03</CodigoTarifaIVA><Tarifa>2</Tarifa><Monto>780</Monto></Impuesto>
      <MontoTotalLinea>39780</MontoTotalLinea>
    </LineaDetalle>
  </DetalleServicio>
  <ResumenFactura>
    <CodigoTipoMoneda><CodigoMoneda>CRC</CodigoMoneda><TipoCambio>1.00</TipoCambio></CodigoTipoMoneda>
    <TotalImpuesto>1764</TotalImpuesto>
    <TotalComprobante>89964</TotalComprobante>
  </ResumenFactura>
</FacturaElectronica>`;

function calcMarginPair(precio, costo) {
  const p = Number(precio) || 0;
  const c = Number(costo) || 0;
  const sobreCosto = c > 0 && p > 0 ? ((p - c) / c) * 100 : 0;
  const sobreVenta = p > 0 ? ((p - c) / p) * 100 : 0;
  return { sobreCosto, sobreVenta };
}

export default function ImportXmlPurchaseModal({ isOpen, onClose }) {
  const { data, applyPurchaseAndUpdateCatalog, notify } = usePosNuevo();
  const [parsedHeader, setParsedHeader] = useState(null);
  const [stagingLines, setStagingLines] = useState([]);
  const [bodegaDestino, setBodegaDestino] = useState('Bodega');
  const [isDragging, setIsDragging] = useState(false);

  const baseCosto = data.emisor.baseCostoCalculo || 'promedio';
  const nivelesPrecio = Number(data.emisor.nivelesPrecioActivos ?? 3);
  const listasPrecios = (data.listasPrecios || [
    { id: 'detalle', nombre: 'Detalle' },
    { id: 'mayorista', nombre: 'Mayorista' },
    { id: 'especial', nombre: 'Especial' },
  ]).slice(0, nivelesPrecio);
  const categorias = data.categorias || ['General'];

  const processXmlString = (xmlText) => {
    try {
      const parsed = parseSupplierXml(xmlText);
      setParsedHeader({
        proveedorNombre: parsed.proveedorNombre,
        proveedorCedula: parsed.proveedorCedula,
        clave: parsed.claveProveedor,
        consecutivo: parsed.consecutivoProveedor,
        fechaEmision: parsed.fechaEmision,
        moneda: parsed.moneda || 'CRC',
        totalImpuesto: parsed.totalImpuesto,
        totalFactura: parsed.totalFactura,
      });

      const lines = parsed.items.map((it, idx) => {
        const match = data.productos.find(
          (p) =>
            (it.codigo && p.codigo.toLowerCase() === it.codigo.toLowerCase()) ||
            p.descripcion.toLowerCase() === it.descripcion.toLowerCase()
        );
        const stockPrev = match ? (Number(match.stockSucursal) || 0) + (Number(match.stockBodega) || 0) : 0;
        const costoPromPrev = match ? Number(match.costoPromedio ?? match.costoActual ?? 0) : it.costoUnitario;
        const costoPromCalc =
          stockPrev + it.cantidad > 0
            ? Math.round((stockPrev * costoPromPrev + it.cantidad * it.costoUnitario) / (stockPrev + it.cantidad))
            : it.costoUnitario;

        return {
          rowId: `STG-${idx}-${Date.now()}`,
          matchedProductId: match ? match.id : '',
          codigo: it.codigo,
          cabys: it.cabys,
          descripcion: it.descripcion,
          unidad: it.unidad || 'Unid',
          categoria: match?.categoria || 'General',
          cantidad: it.cantidad,
          costoUnitario: it.costoUnitario,
          costoPromedioSimulado: costoPromCalc,
          descuentoMonto: it.descuentoMonto || 0,
          tarifaIva: it.tarifaIva,
          tarifaIvaCodigo: it.tarifaIvaCodigo,
          precioActualDetalle: match?.precios?.detalle || 0,
          precioActualMayorista: match?.precios?.mayorista || 0,
          precioActualEspecial: match?.precios?.especial || 0,
          precioNuevoDetalle: match?.precios?.detalle || Math.round(it.costoUnitario * 1.45),
          precioNuevoMayorista: match?.precios?.mayorista || Math.round(it.costoUnitario * 1.25),
          precioNuevoEspecial: match?.precios?.especial || Math.round(it.costoUnitario * 1.35),
        };
      });
      setStagingLines(lines);
    } catch (err) {
      notify(err.message || 'No se pudo leer el archivo XML.', 'error');
    }
  };

  const handleFile = (file) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (evt) => processXmlString(evt.target.result);
    reader.readAsText(file);
  };

  const updateLine = (rowId, patch) => {
    setStagingLines((prev) => prev.map((l) => (l.rowId === rowId ? { ...l, ...patch } : l)));
  };

  const handleMatchChange = (rowId, prodId) => {
    const match = data.productos.find((p) => p.id === prodId);
    setStagingLines((prev) =>
      prev.map((l) => {
        if (l.rowId !== rowId) return l;
        if (!match) {
          return {
            ...l,
            matchedProductId: '',
            precioActualDetalle: 0,
            precioActualMayorista: 0,
            precioActualEspecial: 0,
          };
        }
        const stockPrev = (Number(match.stockSucursal) || 0) + (Number(match.stockBodega) || 0);
        const costoPromPrev = Number(match.costoPromedio ?? match.costoActual ?? 0);
        const costoPromCalc =
          stockPrev + l.cantidad > 0
            ? Math.round((stockPrev * costoPromPrev + l.cantidad * l.costoUnitario) / (stockPrev + l.cantidad))
            : l.costoUnitario;
        return {
          ...l,
          matchedProductId: match.id,
          categoria: match.categoria || l.categoria,
          costoPromedioSimulado: costoPromCalc,
          precioActualDetalle: match.precios?.detalle || 0,
          precioActualMayorista: match.precios?.mayorista || 0,
          precioActualEspecial: match.precios?.especial || 0,
          precioNuevoDetalle: match.precios?.detalle || l.precioNuevoDetalle,
          precioNuevoMayorista: match.precios?.mayorista || l.precioNuevoMayorista,
          precioNuevoEspecial: match.precios?.especial || l.precioNuevoEspecial,
        };
      })
    );
  };

  const handleConfirm = () => {
    if (!parsedHeader || stagingLines.length === 0) return;
    applyPurchaseAndUpdateCatalog({
      ...parsedHeader,
      bodegaDestino,
      origen: 'Importación XML v4.4',
      lineas: stagingLines,
    });
    setParsedHeader(null);
    setStagingLines([]);
    onClose();
  };

  const summary = useMemo(() => {
    const nuevos = stagingLines.filter((l) => !l.matchedProductId).length;
    const existentes = stagingLines.length - nuevos;
    return { nuevos, existentes };
  }, [stagingLines]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-3 backdrop-blur-sm">
      <div className="w-full max-w-6xl max-h-[92vh] overflow-hidden rounded-2xl bg-white shadow-2xl border border-slate-200 flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-200 bg-gradient-to-r from-emerald-50 via-teal-50/70 to-white px-5 py-3.5">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-600 to-teal-600 text-white shadow-sm">
              <FileCode2 className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-sm font-extrabold text-slate-900">Importar Factura XML de Proveedor (Hacienda v4.4)</h3>
              <p className="text-xs text-slate-500">
                Base de cálculo activa: <strong>{baseCosto === 'ultimo' ? 'Último costo' : 'Costo promedio'}</strong> •{' '}
                {nivelesPrecio} niveles de precio
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-200/70 hover:text-slate-700"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Body */}
        <div className="overflow-y-auto p-5 space-y-4">
          {!parsedHeader ? (
            <div className="space-y-3">
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDragging(true);
                }}
                onDragLeave={() => setIsDragging(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setIsDragging(false);
                  handleFile(e.dataTransfer.files?.[0]);
                }}
                className={`flex flex-col items-center justify-center rounded-2xl border-2 border-dashed p-10 text-center transition ${
                  isDragging
                    ? 'border-emerald-500 bg-emerald-50'
                    : 'border-slate-300 bg-slate-50/70 hover:border-emerald-400'
                }`}
              >
                <Upload className="h-10 w-10 text-emerald-600 mb-3" />
                <p className="text-sm font-extrabold text-slate-800">
                  Arrastra aquí el archivo .xml de la Factura Electrónica del proveedor
                </p>
                <p className="text-xs text-slate-500 mt-1">
                  Parsea automáticamente proveedor, CAByS, líneas, costos, descuentos e IVA (v4.3 / v4.4)
                </p>
                <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
                  <label className="pn-btn-primary inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold cursor-pointer">
                    <Upload className="h-4 w-4" /> Seleccionar archivo .xml
                    <input
                      type="file"
                      accept=".xml"
                      onChange={(e) => handleFile(e.target.files?.[0])}
                      className="hidden"
                    />
                  </label>
                  <button
                    type="button"
                    onClick={() => processXmlString(SAMPLE_XML_V44)}
                    className="pn-btn-soft-indigo inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold"
                  >
                    <Sparkles className="h-4 w-4" /> Cargar XML de ejemplo v4.4
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <>
              {/* Encabezado parseado */}
              <div className="rounded-2xl border border-emerald-200 bg-emerald-50/40 p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 text-xs">
                <div className="lg:col-span-2">
                  <div className="text-[10px] font-bold uppercase text-slate-400">Emisor / Proveedor</div>
                  <div className="font-extrabold text-slate-900">{parsedHeader.proveedorNombre}</div>
                  <div className="font-mono text-[11px] text-slate-500">Cédula: {parsedHeader.proveedorCedula}</div>
                </div>
                <div>
                  <div className="text-[10px] font-bold uppercase text-slate-400">Consecutivo / Fecha</div>
                  <div className="font-mono font-bold text-slate-800 truncate">{parsedHeader.consecutivo}</div>
                  <div className="text-[11px] text-slate-500">
                    {new Date(parsedHeader.fechaEmision).toLocaleDateString('es-CR')} • {parsedHeader.moneda}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] font-bold uppercase text-slate-400">Bodega Destino</div>
                  <select
                    value={bodegaDestino}
                    onChange={(e) => setBodegaDestino(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-emerald-300 bg-white px-2.5 py-1.5 text-xs font-bold"
                  >
                    <option value="Bodega">Bodega / CEDIS</option>
                    <option value="Sucursal">Sucursal Principal</option>
                  </select>
                </div>
                <div className="text-right">
                  <div className="text-[10px] font-bold uppercase text-slate-400">Total Comprobante</div>
                  <div className="text-base font-extrabold font-mono text-emerald-700">
                    {formatCRC(parsedHeader.totalFactura)}
                  </div>
                  <div className="text-[10px] text-slate-500">
                    {summary.existentes} emparejados • {summary.nuevos} nuevos
                  </div>
                </div>
              </div>

              {/* Staging Table */}
              <div className="overflow-x-auto rounded-xl border border-slate-200">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-slate-200">
                    <tr>
                      <th className="px-3 py-2.5 font-bold">Artículo XML / Emparejamiento</th>
                      <th className="px-2.5 py-2.5 font-bold">Categoría</th>
                      <th className="px-2.5 py-2.5 font-bold text-right">Cant. / Costo Base</th>
                      {listasPrecios.map((lp) => (
                        <th key={lp.id} className="px-2.5 py-2.5 font-bold">
                          {lp.nombre} (Actual → Nuevo / Márgenes)
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {stagingLines.map((ln) => {
                      const costoBase = baseCosto === 'ultimo' ? ln.costoUnitario : ln.costoPromedioSimulado;
                      return (
                        <tr key={ln.rowId} className="hover:bg-slate-50/70 align-top">
                          <td className="px-3 py-3 min-w-[230px] space-y-1.5">
                            <div className="font-bold text-slate-900">{ln.descripcion}</div>
                            <div className="font-mono text-[10px] text-slate-500">
                              {ln.codigo} • CAByS: {ln.cabys} • IVA {ln.tarifaIva}%
                            </div>
                            <div className="flex items-center gap-1.5">
                              {ln.matchedProductId ? (
                                <Link2 className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                              ) : (
                                <PlusCircle className="h-3.5 w-3.5 text-indigo-600 shrink-0" />
                              )}
                              <select
                                value={ln.matchedProductId}
                                onChange={(e) => handleMatchChange(ln.rowId, e.target.value)}
                                className="w-full rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11px] font-semibold"
                              >
                                <option value="">+ Crear como producto nuevo</option>
                                {data.productos.map((p) => (
                                  <option key={p.id} value={p.id}>
                                    Emparejar: {p.codigo} — {p.descripcion}
                                  </option>
                                ))}
                              </select>
                            </div>
                          </td>

                          <td className="px-2.5 py-3 min-w-[130px]">
                            <select
                              value={ln.categoria}
                              onChange={(e) => updateLine(ln.rowId, { categoria: e.target.value })}
                              className="w-full rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs font-semibold"
                            >
                              {categorias.map((c) => (
                                <option key={c} value={c}>
                                  {c}
                                </option>
                              ))}
                            </select>
                          </td>

                          <td className="px-2.5 py-3 text-right font-mono whitespace-nowrap">
                            <div className="font-extrabold text-slate-900">
                              {ln.cantidad} {ln.unidad}
                            </div>
                            <div className="text-[11px] text-slate-600">XML: {formatCRC(ln.costoUnitario)}</div>
                            <div className="text-[10px] font-bold text-indigo-700">
                              Base ({baseCosto === 'ultimo' ? 'Últ.' : 'Prom.'}): {formatCRC(costoBase)}
                            </div>
                          </td>

                          {listasPrecios.map((lp) => {
                            const cap = lp.id.charAt(0).toUpperCase() + lp.id.slice(1);
                            const actualVal = ln[`precioActual${cap}`] || 0;
                            const nuevoVal = ln[`precioNuevo${cap}`] || 0;
                            const { sobreCosto, sobreVenta } = calcMarginPair(nuevoVal, costoBase);
                            return (
                              <td key={lp.id} className="px-2.5 py-3 min-w-[165px]">
                                <div className="text-[10px] text-slate-400 font-mono mb-1">
                                  Actual: {formatCRC(actualVal)}
                                </div>
                                <input
                                  type="number"
                                  min={0}
                                  value={nuevoVal}
                                  onChange={(e) =>
                                    updateLine(ln.rowId, { [`precioNuevo${cap}`]: Number(e.target.value) || 0 })
                                  }
                                  className="w-full rounded-lg border border-emerald-300 bg-white px-2 py-1 text-right font-mono text-xs font-bold text-slate-900"
                                />
                                <div className="mt-1 flex items-center justify-between gap-1 text-[10px] font-mono">
                                  <span className="rounded bg-emerald-50 px-1.5 py-0.5 font-bold text-emerald-700">
                                    s/C: {sobreCosto.toFixed(1)}%
                                  </span>
                                  <span className="rounded bg-indigo-50 px-1.5 py-0.5 font-bold text-indigo-700">
                                    s/V: {sobreVenta.toFixed(1)}%
                                  </span>
                                </div>
                              </td>
                            );
                          })}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>

        {/* Footer */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 bg-slate-50 px-5 py-3.5">
          {parsedHeader ? (
            <button
              type="button"
              onClick={() => {
                setParsedHeader(null);
                setStagingLines([]);
              }}
              className="pn-btn-outline rounded-xl px-3.5 py-2 text-xs font-bold"
            >
              Cargar otro XML
            </button>
          ) : (
            <span className="text-xs text-slate-400">Compatible con XML de Hacienda Costa Rica v4.3 / v4.4</span>
          )}

          <div className="flex items-center gap-2">
            <button type="button" onClick={onClose} className="pn-btn-outline rounded-xl px-4 py-2 text-xs font-bold">
              Cancelar
            </button>
            {parsedHeader && (
              <button
                type="button"
                onClick={handleConfirm}
                className="pn-btn-primary inline-flex items-center gap-1.5 rounded-xl px-5 py-2 text-xs font-extrabold"
              >
                <CheckCircle2 className="h-4 w-4" /> Confirmar Compra y Actualizar Catálogo
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
