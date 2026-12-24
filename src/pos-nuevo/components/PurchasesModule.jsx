import React, { useEffect, useMemo, useState } from 'react';
import {
  ShoppingBag,
  FileCode2,
  Plus,
  Minus,
  Search,
  Save,
  Trash2,
  CheckCircle2,
  Ban,
  XCircle,
  Printer,
  Sparkles,
  Send,
  Upload,
  Boxes,
  LogOut,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import { usePosNuevo } from '../store/PosNuevoContext';
import { formatCRC } from '../data/haciendaConstants';
import ImportXmlPurchaseModal from './ImportXmlPurchaseModal';

function createEmptyOrden() {
  return {
    id: `OCL-${Date.now().toString().slice(-5)}`,
    fechaOrden: new Date().toISOString().slice(0, 10),
    estadoEnvio: 'Pendiente',
    estado: 'NUEVO',
    proveedorCodigo: 'PROV-001',
    proveedorNombre: 'CEFA Central Farmacéutica S.A.',
    agencia: 'Bodega / CEDIS',
    comentario: '',
    transito: 'Aplica',
    lineas: [],
  };
}

function computeLineMetrics(ln) {
  const factor = Math.max(1, Number(ln.factor) || 1);
  const cant = Math.max(0, Number(ln.cantidad) || 0);
  const bon = Math.max(0, Number(ln.bonificacion) || 0);
  const costoBruto = Math.max(0, Number(ln.costoBruto) || 0);
  const pctDesc = Math.max(0, Math.min(100, Number(ln.pctDesc) || 0));
  const pctIva = Math.max(0, Number(ln.pctIva) || 0);
  const gasto = Math.max(0, Number(ln.gasto) || 0);

  const montoBruto = cant * costoBruto;
  const descMonto = montoBruto * (pctDesc / 100);
  const subtotalLinea = montoBruto - descMonto;
  const montoBonif = bon * costoBruto;
  const baseIva = ln.calcIvBon ? subtotalLinea + montoBonif : subtotalLinea;
  const impMonto = baseIva * (pctIva / 100);
  const totalLinea = subtotalLinea + impMonto + gasto;
  const unidadesEfectivas = cant * factor + bon;
  const costoNeto = unidadesEfectivas > 0 ? (subtotalLinea + gasto) / unidadesEfectivas : costoBruto;

  return {
    descMonto,
    impMonto,
    costoNeto,
    totalLinea,
    montoBonif,
    subtotalLinea,
  };
}

function calcMargins(precio, costo) {
  const p = Number(precio) || 0;
  const c = Number(costo) || 0;
  return {
    sobreCosto: c > 0 && p > 0 ? ((p - c) / c) * 100 : 0,
    sobreVenta: p > 0 ? ((p - c) / p) * 100 : 0,
  };
}

export default function PurchasesModule() {
  const {
    data,
    saveOrdenCompraLocal,
    deleteOrdenCompraLocal,
    anularOrdenCompraLocal,
    applyOrdenCompraLocal,
    updateEmisorConfig,
    notify,
  } = usePosNuevo();

  const [orden, setOrden] = useState(createEmptyOrden);
  const [selectedRowId, setSelectedRowId] = useState(null);
  const [xmlModalOpen, setXmlModalOpen] = useState(false);
  const [searchOrdersOpen, setSearchOrdersOpen] = useState(false);
  const [disponibilidadOpen, setDisponibilidadOpen] = useState(false);
  const [showPriceMarginsPanel, setShowPriceMarginsPanel] = useState(true);

  // Barra de captura rápida de artículo
  const [capSearch, setCapSearch] = useState('');
  const [capProd, setCapProd] = useState(null);
  const [capTran, setCapTran] = useState(0);
  const [capFactor, setCapFactor] = useState(1);
  const [capEmpaq, setCapEmpaq] = useState('Caja');
  const [capCant, setCapCant] = useState(1);
  const [capBono, setCapBono] = useState(0);
  const [capCostoBruto, setCapCostoBruto] = useState(0);
  const [capPctDesc, setCapPctDesc] = useState(0);

  const baseCosto = data.emisor.baseCostoCalculo || 'promedio';
  const nivelesPrecio = Number(data.emisor.nivelesPrecioActivos ?? 3);
  const listasPrecios = (data.listasPrecios || [
    { id: 'detalle', nombre: 'Detalle' },
    { id: 'mayorista', nombre: 'Mayorista' },
    { id: 'especial', nombre: 'Especial' },
  ]).slice(0, nivelesPrecio);

  const isLocked = orden.estado === 'APLICADA' || orden.estado === 'ANULADA';

  const capMatches = useMemo(() => {
    const q = capSearch.trim().toLowerCase();
    if (!q || capProd) return [];
    return data.productos
      .filter(
        (p) =>
          p.codigo.toLowerCase().includes(q) ||
          p.descripcion.toLowerCase().includes(q) ||
          (p.cabys || '').includes(q)
      )
      .slice(0, 6);
  }, [capSearch, capProd, data.productos]);

  const handleSelectCapProd = (p) => {
    setCapProd(p);
    setCapSearch(p.codigo);
    setCapTran(0);
    setCapFactor(1);
    setCapEmpaq(p.unidad || 'Caja');
    setCapCant(1);
    setCapBono(0);
    setCapCostoBruto(Number(p.ultimoCosto ?? p.costoActual ?? 0));
    setCapPctDesc(0);
  };

  const handleAddLine = () => {
    if (isLocked) return;
    if (!capProd) {
      notify('Busca y selecciona un artículo primero para agregarlo a la orden.', 'warning');
      return;
    }
    const existTotal = (Number(capProd.stockSucursal) || 0) + (Number(capProd.stockBodega) || 0);
    const diasAnal = Math.max(1, Number(data.parametrosReposicion?.diasAnalizados) || 90);
    const diasAbast = Math.max(1, Number(data.parametrosReposicion?.diasAbasto) || 15);
    const vDiaria = (Number(capProd.ventas90Dias) || 0) / diasAnal;
    const sugCalc = Math.max(0, Math.ceil(vDiaria * diasAbast - existTotal));

    const newLine = {
      rowId: `OL-${Date.now()}-${Math.floor(Math.random() * 999)}`,
      productId: capProd.id,
      tran: Number(capTran) > 0,
      codigo: capProd.codigo,
      nombre: capProd.descripcion,
      categoria: capProd.categoria || 'General',
      exist: existTotal,
      cantTrans: Number(capTran) || 0,
      temp: 0,
      sug: sugCalc,
      esp: 0,
      dem: Number(vDiaria.toFixed(1)),
      factor: Math.max(1, Number(capFactor) || 1),
      empaq: capEmpaq || capProd.unidad || 'Unid',
      cantidad: Math.max(1, Number(capCant) || 1),
      bonificacion: Math.max(0, Number(capBono) || 0),
      calcIvBon: false,
      costoBruto: Math.max(0, Number(capCostoBruto) || 0),
      pctDesc: Math.max(0, Number(capPctDesc) || 0),
      pctIva: Number(capProd.tarifaIva ?? 2),
      gasto: 0,
      stockPrevio: existTotal,
      costoPromedioPrev: Number(capProd.costoPromedio ?? capProd.costoActual ?? 0),
      precioActualDetalle: capProd.precios?.detalle || 0,
      precioActualMayorista: capProd.precios?.mayorista || 0,
      precioActualEspecial: capProd.precios?.especial || 0,
      precioNuevoDetalle: capProd.precios?.detalle || 0,
      precioNuevoMayorista: capProd.precios?.mayorista || 0,
      precioNuevoEspecial: capProd.precios?.especial || 0,
    };

    setOrden((prev) => ({ ...prev, lineas: [...prev.lineas, newLine] }));
    setSelectedRowId(newLine.rowId);
    setCapProd(null);
    setCapSearch('');
    setCapCant(1);
    setCapBono(0);
    setCapCostoBruto(0);
    setCapPctDesc(0);
  };

  const handleRemoveSelectedLine = () => {
    if (isLocked || orden.lineas.length === 0) return;
    if (selectedRowId) {
      setOrden((prev) => ({ ...prev, lineas: prev.lineas.filter((l) => l.rowId !== selectedRowId) }));
      setSelectedRowId(null);
    } else {
      setOrden((prev) => ({ ...prev, lineas: prev.lineas.slice(0, -1) }));
    }
  };

  const updateLine = (rowId, patch) => {
    if (isLocked) return;
    setOrden((prev) => ({
      ...prev,
      lineas: prev.lineas.map((l) => (l.rowId === rowId ? { ...l, ...patch } : l)),
    }));
  };

  // Enrich lines with computed numbers
  const computedLines = useMemo(() => {
    return orden.lineas.map((l) => {
      const m = computeLineMetrics(l);
      return { ...l, ...m };
    });
  }, [orden.lineas]);

  const totals = useMemo(() => {
    return computedLines.reduce(
      (acc, l) => ({
        subtotal: acc.subtotal + l.subtotalLinea,
        descuento: acc.descuento + l.descMonto,
        impuesto: acc.impuesto + l.impMonto,
        gasto: acc.gasto + (Number(l.gasto) || 0),
        total: acc.total + l.totalLinea,
        montoBonif: acc.montoBonif + l.montoBonif,
      }),
      { subtotal: 0, descuento: 0, impuesto: 0, gasto: 0, total: 0, montoBonif: 0 }
    );
  }, [computedLines]);

  // Actions F1 - F12 & ESC
  const handleNuevo = () => {
    setOrden(createEmptyOrden());
    setSelectedRowId(null);
  };

  const handleGuardar = () => {
    if (isLocked) return;
    const saved = saveOrdenCompraLocal({ ...orden, lineas: computedLines });
    setOrden(saved);
  };

  const handleEliminar = () => {
    deleteOrdenCompraLocal(orden.id);
    handleNuevo();
  };

  const handleAplicar = () => {
    if (isLocked) {
      notify(`La orden ${orden.id} ya está en estado ${orden.estado}.`, 'info');
      return;
    }
    const applied = applyOrdenCompraLocal({ ...orden, lineas: computedLines });
    if (applied) setOrden(applied);
  };

  const handleAnular = () => {
    anularOrdenCompraLocal(orden.id);
    setOrden((prev) => ({ ...prev, estado: 'ANULADA' }));
  };

  const handleCargarSugerido = () => {
    if (isLocked) return;
    const diasAnal = Math.max(1, Number(data.parametrosReposicion?.diasAnalizados) || 90);
    const diasAbast = Math.max(1, Number(data.parametrosReposicion?.diasAbasto) || 15);

    const suggestedLines = data.productos
      .map((p, idx) => {
        const exist = (Number(p.stockSucursal) || 0) + (Number(p.stockBodega) || 0);
        const vDiaria = (Number(p.ventas90Dias) || 0) / diasAnal;
        const sug = Math.max(0, Math.ceil(vDiaria * diasAbast - exist));
        if (sug <= 0) return null;
        return {
          rowId: `SUG-${Date.now()}-${idx}`,
          productId: p.id,
          tran: orden.transito === 'Aplica',
          codigo: p.codigo,
          nombre: p.descripcion,
          categoria: p.categoria || 'General',
          exist,
          cantTrans: 0,
          temp: 0,
          sug,
          esp: 0,
          dem: Number(vDiaria.toFixed(1)),
          factor: 1,
          empaq: p.unidad || 'Unid',
          cantidad: sug,
          bonificacion: 0,
          calcIvBon: false,
          costoBruto: Number(p.ultimoCosto ?? p.costoActual ?? 0),
          pctDesc: 0,
          pctIva: Number(p.tarifaIva ?? 2),
          gasto: 0,
          stockPrevio: exist,
          costoPromedioPrev: Number(p.costoPromedio ?? p.costoActual ?? 0),
          precioActualDetalle: p.precios?.detalle || 0,
          precioActualMayorista: p.precios?.mayorista || 0,
          precioActualEspecial: p.precios?.especial || 0,
          precioNuevoDetalle: p.precios?.detalle || 0,
          precioNuevoMayorista: p.precios?.mayorista || 0,
          precioNuevoEspecial: p.precios?.especial || 0,
        };
      })
      .filter(Boolean);

    if (suggestedLines.length === 0) {
      notify('No hay productos con pedido sugerido mayor a 0 en este momento.', 'info');
      return;
    }
    setOrden((prev) => ({ ...prev, lineas: suggestedLines }));
    notify(`Se cargaron ${suggestedLines.length} artículos desde Pedidos Sugeridos (F9).`, 'success');
  };

  const handleEnviar = () => {
    const updated = { ...orden, estadoEnvio: 'Enviada' };
    setOrden(updated);
    saveOrdenCompraLocal({ ...updated, lineas: computedLines });
    notify(`Orden ${orden.id} marcada como Enviada al proveedor ${orden.proveedorNombre}.`, 'success');
  };

  const handleImprimir = () => {
    const html = `<!DOCTYPE html><html lang="es"><head><meta charset="UTF-8"/><title>Orden de Compra ${orden.id}</title>
    <style>body{font-family:system-ui,sans-serif;padding:24px;color:#0f172a}table{width:100%;border-collapse:collapse;margin-top:12px}th,td{border-bottom:1px solid #cbd5e1;padding:6px;text-align:left;font-size:11px}.r{text-align:right;font-family:monospace}</style>
    </head><body><h2>Orden de Compra Local — ${orden.id}</h2>
    <p>Fecha: <b>${orden.fechaOrden}</b> | Estado: <b>${orden.estado}</b> | Envío: <b>${orden.estadoEnvio}</b></p>
    <p>Proveedor: <b>${orden.proveedorCodigo} - ${orden.proveedorNombre}</b> | Agencia: <b>${orden.agencia}</b> | Tránsito: <b>${orden.transito}</b></p>
    <p>Comentario: ${orden.comentario || '-'}</p>
    <table><thead><tr><th>#</th><th>Código</th><th>Nombre</th><th class="r">Cant.</th><th class="r">Bon.</th><th class="r">Costo Bruto</th><th class="r">Desc.</th><th class="r">IVA</th><th class="r">Total</th></tr></thead>
    <tbody>${computedLines
      .map(
        (l, i) =>
          `<tr><td>${i + 1}</td><td>${l.codigo}</td><td>${l.nombre}</td><td class="r">${l.cantidad}</td><td class="r">${l.bonificacion}</td><td class="r">${formatCRC(l.costoBruto)}</td><td class="r">${formatCRC(l.descMonto)}</td><td class="r">${formatCRC(l.impMonto)}</td><td class="r">${formatCRC(l.totalLinea)}</td></tr>`
      )
      .join('')}</tbody></table>
    <h3>Subtotal: ${formatCRC(totals.subtotal)} | Desc: ${formatCRC(totals.descuento)} | Imp: ${formatCRC(totals.impuesto)} | TOTAL: ${formatCRC(totals.total)}</h3></body></html>`;
    const w = window.open('', '_blank', 'width=860,height=680');
    if (w) {
      w.document.write(html);
      w.document.close();
      setTimeout(() => w.print(), 250);
    }
  };

  // Keyboard shortcuts F1-F12 & ESC scoped while PurchasesModule is mounted
  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === 'F1') { e.preventDefault(); setSearchOrdersOpen(true); }
      else if (e.key === 'F2') { e.preventDefault(); handleNuevo(); }
      else if (e.key === 'F3') { e.preventDefault(); handleGuardar(); }
      else if (e.key === 'F4') { e.preventDefault(); handleEliminar(); }
      else if (e.key === 'F5') { e.preventDefault(); handleAplicar(); }
      else if (e.key === 'F6') { e.preventDefault(); handleAnular(); }
      else if (e.key === 'F7') { e.preventDefault(); handleNuevo(); }
      else if (e.key === 'F8') { e.preventDefault(); handleImprimir(); }
      else if (e.key === 'F9') { e.preventDefault(); handleCargarSugerido(); }
      else if (e.key === 'F10') { e.preventDefault(); handleEnviar(); }
      else if (e.key === 'F11') { e.preventDefault(); setXmlModalOpen(true); }
      else if (e.key === 'F12') { e.preventDefault(); setDisponibilidadOpen(true); }
      else if (e.key === 'Escape') {
        setSearchOrdersOpen(false);
        setDisponibilidadOpen(false);
        setXmlModalOpen(false);
        setSelectedRowId(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  const capExistActual = capProd
    ? (Number(capProd.stockSucursal) || 0) + (Number(capProd.stockBodega) || 0)
    : 0;

  return (
    <div className="space-y-3.5">
      {/* Top Title + Global Cost Base & XML Button */}
      <div className="pn-card p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 border border-emerald-200">
            <ShoppingBag className="h-5 w-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-base font-extrabold text-slate-900">Orden de Compra Local (LDINV)</h2>
              <span
                className={`rounded-full px-2.5 py-0.5 text-[10px] font-extrabold ${
                  orden.estado === 'APLICADA'
                    ? 'bg-emerald-100 text-emerald-800'
                    : orden.estado === 'ANULADA'
                    ? 'bg-rose-100 text-rose-700'
                    : orden.estado === 'GUARDADA'
                    ? 'bg-indigo-100 text-indigo-800'
                    : 'bg-amber-100 text-amber-800'
                }`}
              >
                {orden.estado}
              </span>
            </div>
            <p className="text-xs text-slate-500">
              Base de costo: <strong>{baseCosto === 'ultimo' ? 'Último costo' : 'Costo promedio'}</strong> •{' '}
              {nivelesPrecio} listas de precios activas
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
            className="pn-btn-indigo inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-extrabold"
          >
            <FileCode2 className="h-4 w-4" /> F11 Importar XML
          </button>
        </div>
      </div>

      {/* Encabezado Editable de la Orden de Compra */}
      <div className="pn-card p-4 grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-3 text-xs">
        <div>
          <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">N° Orden</label>
          <input
            type="text"
            disabled={isLocked}
            value={orden.id}
            onChange={(e) => setOrden({ ...orden, id: e.target.value })}
            className="w-full rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 font-mono font-bold text-slate-900"
          />
        </div>
        <div>
          <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Fecha Orden</label>
          <input
            type="date"
            disabled={isLocked}
            value={orden.fechaOrden}
            onChange={(e) => setOrden({ ...orden, fechaOrden: e.target.value })}
            className="w-full rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 font-mono"
          />
        </div>
        <div>
          <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Estado Envío</label>
          <select
            disabled={isLocked}
            value={orden.estadoEnvio}
            onChange={(e) => setOrden({ ...orden, estadoEnvio: e.target.value })}
            className="w-full rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 font-semibold"
          >
            <option value="Pendiente">Pendiente</option>
            <option value="Enviada">Enviada</option>
            <option value="Recibida Parcial">Recibida Parcial</option>
            <option value="Recibida Total">Recibida Total</option>
          </select>
        </div>
        <div>
          <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Estado</label>
          <input
            type="text"
            readOnly
            value={orden.estado}
            className="w-full rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1.5 font-extrabold text-center text-slate-800"
          />
        </div>
        <div>
          <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Cód. Proveedor</label>
          <input
            type="text"
            disabled={isLocked}
            value={orden.proveedorCodigo}
            onChange={(e) => setOrden({ ...orden, proveedorCodigo: e.target.value })}
            className="w-full rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 font-mono font-semibold"
          />
        </div>
        <div className="col-span-2 lg:col-span-3">
          <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Nombre Proveedor</label>
          <input
            type="text"
            disabled={isLocked}
            value={orden.proveedorNombre}
            onChange={(e) => setOrden({ ...orden, proveedorNombre: e.target.value })}
            className="w-full rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 font-semibold"
          />
        </div>

        <div className="col-span-2 sm:col-span-2">
          <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Agencia / Bodega</label>
          <select
            disabled={isLocked}
            value={orden.agencia}
            onChange={(e) => setOrden({ ...orden, agencia: e.target.value })}
            className="w-full rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 font-semibold"
          >
            <option value="Bodega / CEDIS">Bodega / CEDIS</option>
            <option value="Sucursal Principal">Sucursal Principal</option>
            <option value="Sucursal Escazú #01">Sucursal Escazú #01</option>
          </select>
        </div>
        <div className="col-span-2 sm:col-span-2">
          <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Tránsito</label>
          <select
            disabled={isLocked}
            value={orden.transito}
            onChange={(e) => setOrden({ ...orden, transito: e.target.value })}
            className="w-full rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 font-semibold"
          >
            <option value="Aplica">Aplica</option>
            <option value="No aplica">No aplica</option>
          </select>
        </div>
        <div className="col-span-2 sm:col-span-4">
          <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Comentario</label>
          <input
            type="text"
            disabled={isLocked}
            placeholder="Observaciones de la orden de compra..."
            value={orden.comentario}
            onChange={(e) => setOrden({ ...orden, comentario: e.target.value })}
            className="w-full rounded-xl border border-slate-200 bg-white px-2.5 py-1.5"
          />
        </div>
      </div>

      {/* Barra de Captura Rápida de Artículo (+ / -) */}
      {!isLocked && (
        <div className="pn-card p-3.5 space-y-2.5">
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-12 gap-2 items-end text-xs">
            <div className="col-span-2 lg:col-span-2 relative">
              <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Artículo / Código</label>
              <input
                type="text"
                placeholder="Buscar código o nombre..."
                value={capSearch}
                onChange={(e) => {
                  setCapSearch(e.target.value);
                  setCapProd(null);
                }}
                className="w-full rounded-xl border border-emerald-300 bg-white px-2.5 py-1.5 font-mono text-xs"
              />
              {capMatches.length > 0 && (
                <div className="absolute left-0 right-0 top-full z-30 mt-1 w-72 rounded-xl border border-slate-200 bg-white shadow-xl divide-y divide-slate-100 overflow-hidden">
                  {capMatches.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => handleSelectCapProd(p)}
                      className="flex w-full items-center justify-between px-3 py-2 text-left text-xs hover:bg-emerald-50"
                    >
                      <span className="truncate font-bold text-slate-900">
                        <span className="font-mono text-slate-500 mr-1.5">{p.codigo}</span>
                        {p.descripcion}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="col-span-2 lg:col-span-2">
              <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Nombre</label>
              <input
                type="text"
                readOnly
                value={capProd?.descripcion || ''}
                placeholder="Nombre del artículo"
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs truncate"
              />
            </div>

            <div>
              <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Tran / PVD / Max</label>
              <div className="flex items-center gap-1">
                <input
                  type="number"
                  min={0}
                  value={capTran}
                  onChange={(e) => setCapTran(e.target.value)}
                  className="w-12 rounded-lg border border-slate-200 bg-white px-1.5 py-1.5 text-center font-mono text-[11px]"
                  title="Tránsito"
                />
                <span className="text-[10px] font-mono text-slate-500 truncate" title="PVD / Exist.">
                  {capProd ? `₡${capProd.precios?.detalle || 0}` : 'PVD'}
                </span>
              </div>
            </div>

            <div>
              <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Factor</label>
              <input
                type="number"
                min={1}
                value={capFactor}
                onChange={(e) => setCapFactor(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-white px-2 py-1.5 text-center font-mono font-bold"
              />
            </div>

            <div>
              <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Exist. / Empaq.</label>
              <div className="flex items-center gap-1">
                <span className="rounded-lg bg-slate-100 px-2 py-1.5 font-mono text-[11px] font-bold text-slate-700">
                  {capExistActual}
                </span>
                <input
                  type="text"
                  value={capEmpaq}
                  onChange={(e) => setCapEmpaq(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 bg-white px-1.5 py-1.5 text-[11px]"
                />
              </div>
            </div>

            <div>
              <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Cant</label>
              <input
                type="number"
                min={1}
                value={capCant}
                onChange={(e) => setCapCant(e.target.value)}
                className="w-full rounded-xl border border-emerald-300 bg-white px-2 py-1.5 text-center font-mono font-extrabold"
              />
            </div>

            <div>
              <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Bono</label>
              <input
                type="number"
                min={0}
                value={capBono}
                onChange={(e) => setCapBono(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-white px-2 py-1.5 text-center font-mono"
              />
            </div>

            <div>
              <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Costo Bruto</label>
              <input
                type="number"
                min={0}
                value={capCostoBruto}
                onChange={(e) => setCapCostoBruto(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-white px-2 py-1.5 text-right font-mono font-bold"
              />
            </div>

            <div>
              <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">% Desc.</label>
              <input
                type="number"
                min={0}
                max={100}
                value={capPctDesc}
                onChange={(e) => setCapPctDesc(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-white px-2 py-1.5 text-center font-mono"
              />
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={handleAddLine}
                className="pn-btn-primary flex-1 inline-flex items-center justify-center rounded-xl py-2"
                title="Agregar línea (+)"
              >
                <Plus className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={handleRemoveSelectedLine}
                className="flex-1 inline-flex items-center justify-center rounded-xl border border-rose-200 bg-rose-50 py-2 text-rose-700 hover:bg-rose-100"
                title="Quitar línea seleccionada (-)"
              >
                <Minus className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Tabla de Detalle de la Orden de Compra (24 Columnas Exactas) */}
      <div className="pn-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-[11px] whitespace-nowrap">
            <thead className="border-b border-slate-200">
              <tr>
                <th className="px-2 py-2.5 font-bold">N°</th>
                <th className="px-2 py-2.5 font-bold text-center">Tran</th>
                <th className="px-2 py-2.5 font-bold">Código</th>
                <th className="px-2 py-2.5 font-bold">Nombre</th>
                <th className="px-2 py-2.5 font-bold text-right">Exist.</th>
                <th className="px-2 py-2.5 font-bold text-right">Cant. Trans</th>
                <th className="px-2 py-2.5 font-bold text-right">Temp.</th>
                <th className="px-2 py-2.5 font-bold text-right">Sug.</th>
                <th className="px-2 py-2.5 font-bold text-right">Esp.</th>
                <th className="px-2 py-2.5 font-bold text-right">Dem.</th>
                <th className="px-2 py-2.5 font-bold text-center">Factor</th>
                <th className="px-2 py-2.5 font-bold">Empaq.</th>
                <th className="px-2 py-2.5 font-bold text-center">Cant.</th>
                <th className="px-2 py-2.5 font-bold text-center">Bon.</th>
                <th className="px-2 py-2.5 font-bold text-center">Calc. IV Bon</th>
                <th className="px-2 py-2.5 font-bold text-right">Costo Bruto</th>
                <th className="px-2 py-2.5 font-bold text-center">%Desc.</th>
                <th className="px-2 py-2.5 font-bold text-right">Desc.</th>
                <th className="px-2 py-2.5 font-bold text-right">Imp.</th>
                <th className="px-2 py-2.5 font-bold text-center">% IVA</th>
                <th className="px-2 py-2.5 font-bold text-right">Gasto</th>
                <th className="px-2 py-2.5 font-bold text-right">Costo Neto</th>
                <th className="px-2 py-2.5 font-bold text-right">Total</th>
                <th className="px-2 py-2.5 font-bold text-right">Monto Bonif.</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {computedLines.length === 0 ? (
                <tr>
                  <td colSpan={24} className="px-4 py-10 text-center text-slate-400">
                    Sin líneas en la orden. Usa la barra superior, pulsa <strong>F9 Sugerido</strong> o{' '}
                    <strong>F11 Importar XML</strong>.
                  </td>
                </tr>
              ) : (
                computedLines.map((l, idx) => (
                  <tr
                    key={l.rowId}
                    onClick={() => setSelectedRowId(l.rowId)}
                    className={`cursor-pointer transition ${
                      selectedRowId === l.rowId ? 'bg-emerald-50/70' : 'hover:bg-slate-50/70'
                    }`}
                  >
                    <td className="px-2 py-2 font-mono text-slate-500">{idx + 1}</td>
                    <td className="px-2 py-2 text-center">
                      <input
                        type="checkbox"
                        disabled={isLocked}
                        checked={Boolean(l.tran)}
                        onChange={(e) => updateLine(l.rowId, { tran: e.target.checked })}
                      />
                    </td>
                    <td className="px-2 py-2 font-mono font-bold text-slate-800">{l.codigo}</td>
                    <td className="px-2 py-2 font-semibold text-slate-900 max-w-[180px] truncate">{l.nombre}</td>
                    <td className="px-2 py-2 text-right font-mono">{l.exist}</td>
                    <td className="px-2 py-2 text-right font-mono">{l.cantTrans}</td>
                    <td className="px-2 py-2 text-right font-mono">{l.temp}</td>
                    <td className="px-2 py-2 text-right font-mono font-bold text-indigo-700">{l.sug}</td>
                    <td className="px-2 py-2 text-right font-mono">{l.esp}</td>
                    <td className="px-2 py-2 text-right font-mono">{l.dem}</td>
                    <td className="px-2 py-2 text-center">
                      <input
                        type="number"
                        min={1}
                        disabled={isLocked}
                        value={l.factor}
                        onChange={(e) => updateLine(l.rowId, { factor: Number(e.target.value) || 1 })}
                        className="w-12 rounded border border-slate-200 bg-white px-1 py-0.5 text-center font-mono"
                      />
                    </td>
                    <td className="px-2 py-2">{l.empaq}</td>
                    <td className="px-2 py-2 text-center">
                      <input
                        type="number"
                        min={0}
                        disabled={isLocked}
                        value={l.cantidad}
                        onChange={(e) => updateLine(l.rowId, { cantidad: Number(e.target.value) || 0 })}
                        className="w-14 rounded border border-emerald-300 bg-white px-1 py-0.5 text-center font-mono font-bold"
                      />
                    </td>
                    <td className="px-2 py-2 text-center">
                      <input
                        type="number"
                        min={0}
                        disabled={isLocked}
                        value={l.bonificacion}
                        onChange={(e) => updateLine(l.rowId, { bonificacion: Number(e.target.value) || 0 })}
                        className="w-12 rounded border border-slate-200 bg-white px-1 py-0.5 text-center font-mono"
                      />
                    </td>
                    <td className="px-2 py-2 text-center">
                      <input
                        type="checkbox"
                        disabled={isLocked}
                        checked={Boolean(l.calcIvBon)}
                        onChange={(e) => updateLine(l.rowId, { calcIvBon: e.target.checked })}
                      />
                    </td>
                    <td className="px-2 py-2 text-right">
                      <input
                        type="number"
                        min={0}
                        disabled={isLocked}
                        value={l.costoBruto}
                        onChange={(e) => updateLine(l.rowId, { costoBruto: Number(e.target.value) || 0 })}
                        className="w-20 rounded border border-slate-200 bg-white px-1.5 py-0.5 text-right font-mono font-bold"
                      />
                    </td>
                    <td className="px-2 py-2 text-center">
                      <input
                        type="number"
                        min={0}
                        max={100}
                        disabled={isLocked}
                        value={l.pctDesc}
                        onChange={(e) => updateLine(l.rowId, { pctDesc: Number(e.target.value) || 0 })}
                        className="w-12 rounded border border-slate-200 bg-white px-1 py-0.5 text-center font-mono"
                      />
                    </td>
                    <td className="px-2 py-2 text-right font-mono text-rose-600">{formatCRC(l.descMonto)}</td>
                    <td className="px-2 py-2 text-right font-mono">{formatCRC(l.impMonto)}</td>
                    <td className="px-2 py-2 text-center font-mono">{l.pctIva}%</td>
                    <td className="px-2 py-2 text-right">
                      <input
                        type="number"
                        min={0}
                        disabled={isLocked}
                        value={l.gasto}
                        onChange={(e) => updateLine(l.rowId, { gasto: Number(e.target.value) || 0 })}
                        className="w-16 rounded border border-slate-200 bg-white px-1 py-0.5 text-right font-mono"
                      />
                    </td>
                    <td className="px-2 py-2 text-right font-mono font-bold text-indigo-700">
                      {formatCRC(l.costoNeto)}
                    </td>
                    <td className="px-2 py-2 text-right font-mono font-extrabold text-slate-900">
                      {formatCRC(l.totalLinea)}
                    </td>
                    <td className="px-2 py-2 text-right font-mono text-emerald-700">{formatCRC(l.montoBonif)}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Resumen de Totales al Pie */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2 border-t border-slate-200 bg-slate-900 px-4 py-3 text-white text-xs">
          <div>
            <div className="text-[10px] uppercase text-slate-400">Subtotal</div>
            <div className="font-mono font-bold">{formatCRC(totals.subtotal)}</div>
          </div>
          <div>
            <div className="text-[10px] uppercase text-slate-400">Descuento</div>
            <div className="font-mono font-bold text-rose-300">-{formatCRC(totals.descuento)}</div>
          </div>
          <div>
            <div className="text-[10px] uppercase text-slate-400">Impuesto</div>
            <div className="font-mono font-bold">{formatCRC(totals.impuesto)}</div>
          </div>
          <div>
            <div className="text-[10px] uppercase text-slate-400">Gasto</div>
            <div className="font-mono font-bold">{formatCRC(totals.gasto)}</div>
          </div>
          <div className="rounded-xl bg-emerald-600/25 border border-emerald-500/40 px-2.5 py-1">
            <div className="text-[10px] uppercase font-bold text-emerald-300">Total</div>
            <div className="font-mono text-sm font-extrabold text-emerald-300">{formatCRC(totals.total)}</div>
          </div>
          <div>
            <div className="text-[10px] uppercase text-slate-400">Monto Bonif.</div>
            <div className="font-mono font-bold text-amber-300">{formatCRC(totals.montoBonif)}</div>
          </div>
        </div>
      </div>

      {/* Integración de Listas de Precios y Márgenes (Precio actual / Precio nuevo / s/Costo / s/Venta) */}
      {computedLines.length > 0 && (
        <div className="pn-card p-4 space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-xs font-extrabold uppercase tracking-wide text-slate-800">
                Actualización de Listas de Precios y Márgenes ({baseCosto === 'ultimo' ? 'Último costo' : 'Costo promedio'})
              </h3>
              <p className="text-[11px] text-slate-500">
                Al pulsar <strong>F5 Aplicar</strong> se actualizarán automáticamente los precios modificados y se registrarán en Bitácoras.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowPriceMarginsPanel((v) => !v)}
              className="pn-btn-outline rounded-lg px-2.5 py-1 text-[11px] font-bold"
            >
              {showPriceMarginsPanel ? 'Ocultar' : 'Mostrar'}
            </button>
          </div>

          {showPriceMarginsPanel && (
            <div className="overflow-x-auto rounded-xl border border-slate-200">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200">
                  <tr>
                    <th className="px-3 py-2 font-bold">Artículo</th>
                    <th className="px-2.5 py-2 font-bold text-right">Costo Base</th>
                    {listasPrecios.map((lp) => (
                      <th key={lp.id} className="px-2.5 py-2 font-bold">
                        {lp.nombre} (Actual → Nuevo &amp; Márgenes)
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {computedLines.map((l) => {
                    const qty = (Number(l.cantidad) || 0) * (Number(l.factor) || 1) + (Number(l.bonificacion) || 0);
                    const costoPromCalc =
                      l.stockPrevio + qty > 0
                        ? Math.round((l.stockPrevio * l.costoPromedioPrev + qty * l.costoNeto) / (l.stockPrevio + qty))
                        : l.costoNeto;
                    const costoBase = baseCosto === 'ultimo' ? l.costoNeto : costoPromCalc;
                    return (
                      <tr key={l.rowId} className="hover:bg-slate-50/70">
                        <td className="px-3 py-2 font-bold text-slate-900">
                          {l.codigo} — {l.nombre}
                        </td>
                        <td className="px-2.5 py-2 text-right font-mono font-bold text-indigo-700">
                          {formatCRC(costoBase)}
                        </td>
                        {listasPrecios.map((lp) => {
                          const cap = lp.id.charAt(0).toUpperCase() + lp.id.slice(1);
                          const actualV = l[`precioActual${cap}`] || 0;
                          const nuevoV = l[`precioNuevo${cap}`] || 0;
                          const { sobreCosto, sobreVenta } = calcMargins(nuevoV, costoBase);
                          return (
                            <td key={lp.id} className="px-2.5 py-2 min-w-[170px]">
                              <div className="text-[10px] font-mono text-slate-400">Actual: {formatCRC(actualV)}</div>
                              <input
                                type="number"
                                min={0}
                                disabled={isLocked}
                                value={nuevoV}
                                onChange={(e) =>
                                  updateLine(l.rowId, { [`precioNuevo${cap}`]: Number(e.target.value) || 0 })
                                }
                                className="mt-0.5 w-full rounded-lg border border-emerald-300 bg-white px-2 py-1 text-right font-mono text-xs font-bold"
                              />
                              <div className="mt-1 flex justify-between gap-1 text-[10px] font-mono">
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
          )}
        </div>
      )}

      {/* Barra de Acciones Inferiores (F1 - F12 & ESC) */}
      <div className="pn-card p-3 flex flex-wrap items-center gap-1.5">
        <button onClick={() => setSearchOrdersOpen(true)} className="pn-btn-outline inline-flex items-center gap-1 rounded-xl px-2.5 py-1.5 text-[11px] font-bold">
          <Search className="h-3.5 w-3.5 text-indigo-600" /> F1 Buscar
        </button>
        <button onClick={handleNuevo} className="pn-btn-outline inline-flex items-center gap-1 rounded-xl px-2.5 py-1.5 text-[11px] font-bold">
          <Plus className="h-3.5 w-3.5 text-emerald-600" /> F2 Nuevo
        </button>
        <button onClick={handleGuardar} disabled={isLocked} className="pn-btn-outline inline-flex items-center gap-1 rounded-xl px-2.5 py-1.5 text-[11px] font-bold disabled:opacity-40">
          <Save className="h-3.5 w-3.5 text-slate-700" /> F3 Guardar
        </button>
        <button onClick={handleEliminar} className="inline-flex items-center gap-1 rounded-xl border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-[11px] font-bold text-rose-700 hover:bg-rose-100">
          <Trash2 className="h-3.5 w-3.5" /> F4 Eliminar
        </button>
        <button onClick={handleAplicar} disabled={isLocked} className="pn-btn-primary inline-flex items-center gap-1 rounded-xl px-3 py-1.5 text-[11px] font-extrabold disabled:opacity-40">
          <CheckCircle2 className="h-3.5 w-3.5" /> F5 Aplicar
        </button>
        <button onClick={handleAnular} disabled={orden.estado === 'ANULADA'} className="pn-btn-outline inline-flex items-center gap-1 rounded-xl px-2.5 py-1.5 text-[11px] font-bold text-rose-700 disabled:opacity-40">
          <Ban className="h-3.5 w-3.5" /> F6 Anular
        </button>
        <button onClick={handleNuevo} className="pn-btn-outline inline-flex items-center gap-1 rounded-xl px-2.5 py-1.5 text-[11px] font-bold">
          <XCircle className="h-3.5 w-3.5 text-slate-500" /> F7 Cancelar
        </button>
        <button onClick={handleImprimir} className="pn-btn-outline inline-flex items-center gap-1 rounded-xl px-2.5 py-1.5 text-[11px] font-bold">
          <Printer className="h-3.5 w-3.5 text-slate-600" /> F8 Imprimir
        </button>
        <button onClick={handleCargarSugerido} disabled={isLocked} className="pn-btn-soft-indigo inline-flex items-center gap-1 rounded-xl px-2.5 py-1.5 text-[11px] font-bold disabled:opacity-40">
          <Sparkles className="h-3.5 w-3.5" /> F9 Sugerido
        </button>
        <button onClick={handleEnviar} disabled={isLocked} className="pn-btn-outline inline-flex items-center gap-1 rounded-xl px-2.5 py-1.5 text-[11px] font-bold text-teal-700 disabled:opacity-40">
          <Send className="h-3.5 w-3.5" /> F10 Enviar
        </button>
        <button onClick={() => setXmlModalOpen(true)} className="pn-btn-indigo inline-flex items-center gap-1 rounded-xl px-2.5 py-1.5 text-[11px] font-bold">
          <Upload className="h-3.5 w-3.5" /> F11 Importar
        </button>
        <button onClick={() => setDisponibilidadOpen(true)} className="pn-btn-outline inline-flex items-center gap-1 rounded-xl px-2.5 py-1.5 text-[11px] font-bold text-indigo-700">
          <Boxes className="h-3.5 w-3.5" /> F12 Disponibilidad
        </button>
        <button onClick={() => setSelectedRowId(null)} className="pn-btn-outline inline-flex items-center gap-1 rounded-xl px-2.5 py-1.5 text-[11px] font-bold text-slate-500 ml-auto">
          <LogOut className="h-3.5 w-3.5" /> ESC Salir
        </button>
      </div>

      {/* Modal F1 Buscar Órdenes Guardadas */}
      {searchOrdersOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-sm">
          <div className="w-full max-w-lg rounded-2xl bg-white p-5 shadow-2xl space-y-3">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
              <h3 className="text-sm font-bold text-slate-900">
                Órdenes de Compra Local ({(data.ordenesCompraLocales || []).length})
              </h3>
              <button onClick={() => setSearchOrdersOpen(false)} className="text-slate-400 hover:text-slate-700">
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="max-h-72 overflow-y-auto space-y-2">
              {(data.ordenesCompraLocales || []).length === 0 ? (
                <p className="py-8 text-center text-xs text-slate-400">No hay órdenes guardadas aún.</p>
              ) : (
                data.ordenesCompraLocales.map((o) => (
                  <button
                    key={o.id}
                    type="button"
                    onClick={() => {
                      setOrden(structuredClone(o));
                      setSearchOrdersOpen(false);
                    }}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-left text-xs hover:border-emerald-400 flex items-center justify-between"
                  >
                    <div>
                      <div className="font-mono font-bold text-slate-900">
                        {o.id} • {o.proveedorNombre}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {o.fechaOrden} • {(o.lineas || []).length} línea(s) • Envío: {o.estadoEnvio}
                      </div>
                    </div>
                    <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
                      {o.estado}
                    </span>
                  </button>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* Modal F12 Disponibilidad por Bodega */}
      {disponibilidadOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-sm">
          <div className="w-full max-w-2xl rounded-2xl bg-white p-5 shadow-2xl space-y-3">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
              <h3 className="text-sm font-bold text-slate-900">Disponibilidad de Inventario por Bodega (F12)</h3>
              <button onClick={() => setDisponibilidadOpen(false)} className="text-slate-400 hover:text-slate-700">
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="max-h-80 overflow-y-auto rounded-xl border border-slate-200">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200">
                  <tr>
                    <th className="px-3 py-2 font-bold">Código</th>
                    <th className="px-3 py-2 font-bold">Producto</th>
                    <th className="px-3 py-2 font-bold text-right">Sucursal</th>
                    <th className="px-3 py-2 font-bold text-right">Bodega</th>
                    <th className="px-3 py-2 font-bold text-right">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {data.productos.map((p) => (
                    <tr key={p.id}>
                      <td className="px-3 py-2 font-mono font-bold text-slate-600">{p.codigo}</td>
                      <td className="px-3 py-2 font-semibold text-slate-900">{p.descripcion}</td>
                      <td className="px-3 py-2 text-right font-mono">{p.stockSucursal}</td>
                      <td className="px-3 py-2 text-right font-mono">{p.stockBodega}</td>
                      <td className="px-3 py-2 text-right font-mono font-extrabold text-emerald-700">
                        {(Number(p.stockSucursal) || 0) + (Number(p.stockBodega) || 0)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      <ImportXmlPurchaseModal isOpen={xmlModalOpen} onClose={() => setXmlModalOpen(false)} />
    </div>
  );
}
