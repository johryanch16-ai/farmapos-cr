import React, { useMemo, useState } from 'react';
import {
  Search,
  ShoppingCart,
  Send,
  Receipt,
  Plus,
  Minus,
  Trash2,
  ClipboardList,
  CheckCircle2,
  AlertCircle,
  WifiOff,
  Tag,
  UserCheck,
  ChevronRight,
  SlidersHorizontal,
  UserPlus,
  Users,
  X,
  Save,
  ArrowUpRight,
  PanelLeftClose,
  PanelLeftOpen,
  PanelRightClose,
  PanelRightOpen,
  FolderKanban,
  Truck,
  User,
  ScanBarcode,
  ChevronDown,
} from 'lucide-react';
import { usePosNuevo } from '../store/PosNuevoContext';
import {
  ACTIVIDADES_ECONOMICAS_COMUNES,
  formatCRC,
  MEDIOS_PAGO_V44,
  NATURALEZA_DESCUENTO_V44,
  TIPOS_IDENTIFICACION,
} from '../data/haciendaConstants';
import TicketPreviewModal from './TicketPreviewModal';
import ClienteFormModal from './ClienteFormModal';

export default function PosTerminalModule({ onNavigate }) {
  const {
    data,
    isOfflineMode,
    createPreventa,
    emitirComprobante,
    upsertCliente,
    updateListasPrecios,
    notify,
  } = usePosNuevo();

  const [subTab, setSubTab] = useState('terminal'); // 'terminal' | 'preventas'
  const [search, setSearch] = useState('');
  const [categoriaFilter, setCategoriaFilter] = useState('');
  const [catPopoverOpen, setCatPopoverOpen] = useState(false);
  const [leftPanelOpen, setLeftPanelOpen] = useState(true);
  const [rightPanelOpen, setRightPanelOpen] = useState(true);
  const [listaPrecio, setListaPrecio] = useState('detalle'); // 'detalle' | 'mayorista' | 'especial'
  const [tipoDocumento, setTipoDocumento] = useState('04'); // '04' TE por defecto | '01' FE
  const [medioPago, setMedioPago] = useState('01');
  const [esExpress, setEsExpress] = useState(false);
  const [vendedor, setVendedor] = useState('Cajero Principal');
  const [mensajero, setMensajero] = useState('');
  const [cart, setCart] = useState([]);
  const [activePreventaId, setActivePreventaId] = useState(null);
  const [clienteRefPreventa, setClienteRefPreventa] = useState('');
  const [mobileCartOpen, setMobileCartOpen] = useState(false);
  const [previewDoc, setPreviewDoc] = useState(null);
  const [editListsModalOpen, setEditListsModalOpen] = useState(false);
  const [listsDraft, setListsDraft] = useState([]);
  const [selectedClienteId, setSelectedClienteId] = useState('');
  const [quickClientModalOpen, setQuickClientModalOpen] = useState(false);

  const listasPrecios = data.listasPrecios || [
    { id: 'detalle', nombre: 'Detalle', descripcion: 'Precio público general' },
    { id: 'mayorista', nombre: 'Mayorista', descripcion: 'Precio por volumen' },
    { id: 'especial', nombre: 'Especial', descripcion: 'Convenios o VIP' },
  ];
  const activeListaObj = listasPrecios.find((l) => l.id === listaPrecio) || listasPrecios[0];
  const clientesGuardados = useMemo(
    () => (data.clientes || []).filter((c) => c.activo !== false),
    [data.clientes]
  );

  // Receptor data (required when tipoDocumento === '01' Factura Electrónica)
  const [receptorRegistradoHacienda, setReceptorRegistradoHacienda] = useState(false);
  const [receptor, setReceptor] = useState({
    tipoId: '01',
    numeroId: '',
    nombre: '',
    correo: '',
    actividadEconomica: '',
    telefono: '',
  });

  const handleSelectSavedCliente = (cliId) => {
    setSelectedClienteId(cliId);
    if (!cliId) {
      setReceptorRegistradoHacienda(false);
      setReceptor({ tipoId: '01', numeroId: '', nombre: '', correo: '', actividadEconomica: '', telefono: '' });
      setClienteRefPreventa('');
      return;
    }
    const found = clientesGuardados.find((c) => c.id === cliId);
    if (found) {
      const hasAct = Boolean(found.actividadEconomica && found.actividadEconomica !== '000000');
      setReceptorRegistradoHacienda(hasAct);
      setReceptor({
        tipoId: found.tipoId || '01',
        numeroId: found.numeroId || '',
        nombre: found.nombre || '',
        correo: found.correo || '',
        actividadEconomica: hasAct ? found.actividadEconomica : '',
        telefono: found.telefono || '',
      });
      setClienteRefPreventa(found.nombre || '');
      if (found.listaPrecioPreferida) {
        setListaPrecio(found.listaPrecioPreferida);
      }
      notify(`Cliente "${found.nombre}" seleccionado (Lista: ${found.listaPrecioPreferida || 'detalle'}).`, 'info');
    }
  };

  const handleSaveCurrentCliente = () => {
    const saved = upsertCliente({
      ...receptor,
      listaPrecioPreferida: listaPrecio,
    });
    if (saved) {
      setSelectedClienteId(saved.id);
    }
  };

  const openEditListsModal = () => {
    setListsDraft(structuredClone(listasPrecios));
    setEditListsModalOpen(true);
  };

  const categorias = useMemo(() => {
    const set = new Set([...(data.categorias || []), ...data.productos.map((p) => p.categoria || 'General')]);
    return Array.from(set).filter(Boolean);
  }, [data.categorias, data.productos]);

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q && !categoriaFilter) return [];
    return data.productos.filter((p) => {
      const catOk = !categoriaFilter || p.categoria === categoriaFilter;
      if (!catOk) return false;
      if (!q) return true;
      return (
        p.descripcion.toLowerCase().includes(q) ||
        p.codigo.toLowerCase().includes(q) ||
        (p.cabys || '').includes(q)
      );
    });
  }, [data.productos, search, categoriaFilter]);

  const addToCart = (prod) => {
    setCart((prev) => {
      const existing = prev.find((i) => i.productId === prod.id);
      if (existing) {
        return prev.map((i) =>
          i.productId === prod.id ? { ...i, cantidad: i.cantidad + 1 } : i
        );
      }
      return [
        ...prev,
        {
          productId: prod.id,
          cantidad: 1,
          descuentoPct: 0,
          codigoDescuento: '08',
        },
      ];
    });
  };

  const updateCartItem = (productId, patch) => {
    setCart((prev) =>
      prev
        .map((item) => (item.productId === productId ? { ...item, ...patch } : item))
        .filter((item) => item.cantidad > 0)
    );
  };

  // Compute detailed lines with Hacienda v4.4 math & min-margin validation
  const cartLines = useMemo(() => {
    return cart
      .map((entry) => {
        const prod = data.productos.find((p) => p.id === entry.productId);
        if (!prod) return null;

        const precioUnitario = Number(prod.precios?.[listaPrecio] ?? prod.precios?.detalle ?? 0);
        const subtotalBruto = precioUnitario * entry.cantidad;
        const descuentoPct = Math.max(0, Math.min(100, Number(entry.descuentoPct) || 0));
        const descuentoMonto = subtotalBruto * (descuentoPct / 100);
        const subtotalNeto = subtotalBruto - descuentoMonto;

        const tarifaIva = Number(prod.tarifaIva) || 0;
        let impuestoMonto = subtotalNeto * (tarifaIva / 100);
        let montoExoneracion = 0;
        if (prod.exoneracion?.activa && Number(prod.exoneracion.porcentaje) > 0) {
          const pctExo = Math.min(tarifaIva, Number(prod.exoneracion.porcentaje));
          montoExoneracion = subtotalNeto * (pctExo / 100);
          impuestoMonto = Math.max(0, impuestoMonto - montoExoneracion);
        }

        const totalLinea = subtotalNeto + impuestoMonto;

        // Margin validation
        const precioNetoUnit = precioUnitario * (1 - descuentoPct / 100);
        const margenRealPct =
          precioNetoUnit > 0 ? ((precioNetoUnit - prod.costoActual) / precioNetoUnit) * 100 : 0;
        const margenMinimo = Number(prod.margenMinimoPct ?? data.emisor.margenMinimoGlobalPct ?? 18);
        const bajoMargen = prod.costoActual > 0 && precioNetoUnit > 0 && margenRealPct < margenMinimo;

        const natObj = NATURALEZA_DESCUENTO_V44.find((n) => n.code === entry.codigoDescuento);
        const stockSucursalActual = Number(prod.stockSucursal) || 0;
        const stockRestante = Math.max(0, stockSucursalActual - entry.cantidad);
        const alertaStockMinimo = Number(prod.alertaStockMinimo ?? 15);
        const stockBajoTrasVenta = stockRestante <= alertaStockMinimo;

        return {
          ...prod,
          productId: prod.id,
          cantidad: entry.cantidad,
          precioUnitario,
          subtotalBruto,
          descuentoPct,
          descuentoMonto,
          codigoDescuento: entry.codigoDescuento || '08',
          naturalezaDescuento: natObj?.label || 'Descuento comercial autorizado',
          subtotalNeto,
          impuestoMonto,
          montoExoneracion,
          totalLinea,
          margenRealPct,
          margenMinimo,
          bajoMargen,
          stockSucursalActual,
          stockRestante,
          alertaStockMinimo,
          stockBajoTrasVenta,
        };
      })
      .filter(Boolean);
  }, [cart, data.productos, data.emisor.margenMinimoGlobalPct, listaPrecio]);

  const totals = useMemo(() => {
    return cartLines.reduce(
      (acc, line) => ({
        subtotalBruto: acc.subtotalBruto + line.subtotalBruto,
        totalDescuentos: acc.totalDescuentos + line.descuentoMonto,
        subtotalNeto: acc.subtotalNeto + line.subtotalNeto,
        totalImpuesto: acc.totalImpuesto + line.impuestoMonto,
        total: acc.total + line.totalLinea,
        hasMarginWarning: acc.hasMarginWarning || line.bajoMargen,
      }),
      { subtotalBruto: 0, totalDescuentos: 0, subtotalNeto: 0, totalImpuesto: 0, total: 0, hasMarginWarning: false }
    );
  }, [cartLines]);

  const handleSendPreventa = async () => {
    if (cartLines.length === 0) {
      notify('Agrega al menos un producto para crear una preventa.', 'warning');
      return;
    }
    await createPreventa({
      vendedor: vendedor.trim() || 'Terminal Móvil / Mostrador',
      esExpress,
      mensajero: esExpress ? mensajero.trim() : '',
      clienteReferencia: clienteRefPreventa.trim() || receptor.nombre.trim() || 'Cliente Mostrador',
      listaPrecio,
      tipoDocumento,
      items: cart,
    });
    setCart([]);
    setClienteRefPreventa('');
    setActivePreventaId(null);
    setEsExpress(false);
    setMensajero('');
    setTipoDocumento('04');
    setMobileCartOpen(false);
  };

  const handleEmitirFactura = async () => {
    if (cartLines.length === 0) {
      notify('El carrito está vacío.', 'warning');
      return;
    }
    if (totals.hasMarginWarning) {
      notify('Uno o más productos están por debajo del margen mínimo permitido. Ajusta el descuento.', 'error');
      return;
    }
    if (tipoDocumento === '01') {
      if (!receptor.numeroId.trim() || !receptor.nombre.trim() || !receptor.correo.trim()) {
        notify('Para Factura Electrónica (01) se requiere Cédula, Nombre y Correo electrónico.', 'error');
        return;
      }
      if (receptorRegistradoHacienda && receptor.actividadEconomica.trim().length !== 6) {
        notify('Si el cliente está registrado en Hacienda, el código de Actividad Económica debe tener 6 dígitos.', 'error');
        return;
      }
    }

    const doc = await emitirComprobante({
      tipoDocumento,
      receptor: tipoDocumento === '01' ? receptor : null,
      medioPago,
      listaPrecio,
      esExpress,
      vendedor: vendedor.trim() || 'Cajero Principal',
      mensajero: esExpress ? mensajero.trim() : '',
      items: cartLines,
      preventaId: activePreventaId,
    });

    setCart([]);
    setActivePreventaId(null);
    setEsExpress(false);
    setMensajero('');
    setTipoDocumento('04');
    setMobileCartOpen(false);
    if (doc) setPreviewDoc(doc);
  };

  const loadPreventaIntoCart = (prev) => {
    setCart(prev.items || []);
    setListaPrecio(prev.listaPrecio || 'detalle');
    setTipoDocumento(prev.tipoDocumento || '04');
    setActivePreventaId(prev.id);
    setSubTab('terminal');
    setMobileCartOpen(true);
    notify(`Preventa ${prev.id} cargada en caja lista para facturar.`, 'info');
  };

  const pendingPreventas = data.preventas.filter((p) => p.estado === 'pendiente');

  return (
    <div className="space-y-4">
      {/* Sub-navigation bar: Terminal vs Preventas Queue */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1 shadow-sm">
          <button
            onClick={() => setSubTab('terminal')}
            className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-bold transition ${
              subTab === 'terminal'
                ? 'bg-gradient-to-r from-emerald-600 to-teal-600 text-white shadow-sm'
                : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
            }`}
          >
            <ShoppingCart className={`h-4 w-4 ${subTab === 'terminal' ? 'text-emerald-100' : 'text-emerald-600'}`} /> Terminal POS / Preventa
          </button>
          <button
            onClick={() => setSubTab('preventas')}
            className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-bold transition ${
              subTab === 'preventas'
                ? 'bg-gradient-to-r from-indigo-600 to-violet-600 text-white shadow-sm'
                : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
            }`}
          >
            <ClipboardList className={`h-4 w-4 ${subTab === 'preventas' ? 'text-indigo-100' : 'text-indigo-600'}`} /> Cola de Preventas
            {pendingPreventas.length > 0 && (
              <span
                className={`rounded-full px-2 py-0.5 text-[10px] font-extrabold ${
                  subTab === 'preventas' ? 'bg-white/25 text-white' : 'bg-indigo-600 text-white'
                }`}
              >
                {pendingPreventas.length}
              </span>
            )}
          </button>
          {subTab === 'terminal' && (
            <button
              type="button"
              onClick={() => setCatPopoverOpen(true)}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-bold transition ${
                categoriaFilter
                  ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                  : 'text-slate-600 hover:bg-slate-50 hover:text-emerald-700'
              }`}
              title="Abrir selector de categorías y productos bajo demanda"
            >
              <FolderKanban className="h-4 w-4 text-emerald-600" />
              <span>{categoriaFilter || 'Categorías'}</span>
              <ChevronDown className="h-3.5 w-3.5 opacity-75" />
            </button>
          )}
        </div>

        {/* Lista de precios selector + Panel Toggles + Configurar Listas */}
        <div className="flex flex-wrap items-center gap-2">
          {subTab === 'terminal' && (
            <div className="hidden lg:inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white p-1 shadow-sm">
              <button
                type="button"
                onClick={() => setLeftPanelOpen((v) => !v)}
                className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-bold transition ${
                  leftPanelOpen ? 'bg-slate-100 text-slate-800' : 'text-slate-400 hover:text-slate-700'
                }`}
                title={leftPanelOpen ? 'Ocultar panel izquierdo (Búsqueda)' : 'Mostrar panel izquierdo (Búsqueda)'}
              >
                {leftPanelOpen ? <PanelLeftClose className="h-3.5 w-3.5" /> : <PanelLeftOpen className="h-3.5 w-3.5" />}
                <span>Izq.</span>
              </button>
              <button
                type="button"
                onClick={() => setRightPanelOpen((v) => !v)}
                className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-bold transition ${
                  rightPanelOpen ? 'bg-slate-100 text-slate-800' : 'text-slate-400 hover:text-slate-700'
                }`}
                title={rightPanelOpen ? 'Ocultar panel derecho (Facturación)' : 'Mostrar panel derecho (Facturación)'}
              >
                {rightPanelOpen ? <PanelRightClose className="h-3.5 w-3.5" /> : <PanelRightOpen className="h-3.5 w-3.5" />}
                <span>Der.</span>
              </button>
            </div>
          )}

          <span className="text-xs font-bold text-slate-600">Lista:</span>
          <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1 shadow-sm">
            {listasPrecios.map((lp) => (
              <button
                key={lp.id}
                onClick={() => setListaPrecio(lp.id)}
                title={lp.descripcion || lp.nombre}
                className={`rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                  listaPrecio === lp.id
                    ? 'bg-gradient-to-r from-slate-900 to-slate-800 text-white shadow-sm'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                {lp.nombre}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={openEditListsModal}
            className="pn-btn-outline inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold"
            title="Renombrar listas de precios o ir a editar sus precios"
          >
            <SlidersHorizontal className="h-3.5 w-3.5 text-teal-600" />
            <span>Editar listas</span>
          </button>
        </div>
      </div>

      {subTab === 'preventas' ? (
        /* Cola de Preventas */
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {data.preventas.length === 0 ? (
            <div className="col-span-full pn-card p-10 text-center text-slate-500">
              <ClipboardList className="mx-auto mb-2 h-10 w-10 text-slate-300" />
              <p className="text-sm font-semibold">No hay preventas registradas.</p>
              <p className="text-xs mt-1">Desde el Terminal POS móvil o mostrador puedes enviar preventas a esta cola.</p>
            </div>
          ) : (
            data.preventas.map((pr) => {
              const totalEst = (pr.items || []).reduce((acc, it) => {
                const p = data.productos.find((prod) => prod.id === it.productId);
                if (!p) return acc;
                const price = p.precios?.[pr.listaPrecio || 'detalle'] || 0;
                return acc + price * it.cantidad * (1 - (it.descuentoPct || 0) / 100);
              }, 0);
              return (
                <div key={pr.id} className="pn-card p-4 flex flex-col justify-between gap-3">
                  <div>
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-xs font-bold text-indigo-700 bg-indigo-50 px-2.5 py-1 rounded-lg">
                        {pr.id}
                      </span>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                          pr.estado === 'pendiente'
                            ? 'bg-amber-100 text-amber-800'
                            : 'bg-emerald-100 text-emerald-800'
                        }`}
                      >
                        {pr.estado === 'pendiente' ? 'Pendiente en Caja' : 'Facturada'}
                      </span>
                    </div>
                    <h4 className="mt-2.5 text-sm font-bold text-slate-900">{pr.clienteReferencia}</h4>
                    <p className="text-xs text-slate-500">
                      {pr.vendedor} • {new Date(pr.creadaEn).toLocaleTimeString('es-CR')} • Lista {pr.listaPrecio}
                    </p>
                    <div className="mt-3 space-y-1 border-t border-slate-100 pt-2">
                      {(pr.items || []).map((it, i) => {
                        const prod = data.productos.find((p) => p.id === it.productId);
                        return (
                          <div key={i} className="flex justify-between text-xs text-slate-700">
                            <span className="truncate pr-2">
                              {it.cantidad}x {prod?.descripcion || it.productId}
                            </span>
                            <span className="font-mono font-semibold">
                              {formatCRC((prod?.precios?.[pr.listaPrecio || 'detalle'] || 0) * it.cantidad)}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                  <div className="flex items-center justify-between border-t border-slate-100 pt-3">
                    <div>
                      <div className="text-[10px] uppercase text-slate-400 font-bold">Total Estimado</div>
                      <div className="text-base font-extrabold text-slate-900">{formatCRC(totalEst)}</div>
                    </div>
                    {pr.estado === 'pendiente' && (
                      <button
                        onClick={() => loadPreventaIntoCart(pr)}
                        className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-emerald-700"
                      >
                        Cargar en Caja <ChevronRight className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      ) : (
        /* Centered Clean Billing Card (No empty left panel) */
        <div className="mx-auto max-w-3xl">
          {rightPanelOpen && (
            <div className="pn-card rounded-3xl p-5 sm:p-6 space-y-4">
              {isOfflineMode && (
                <div className="flex items-center gap-2 rounded-xl bg-amber-50 border border-amber-200 px-3 py-2 text-xs font-semibold text-amber-800">
                  <WifiOff className="h-4 w-4 shrink-0" />
                  Modo Contingencia Móvil activo: las operaciones se guardan en caché local (Situación 3).
                </div>
              )}

              {/* 1. Pestañas superiores: Tiquete (04) por defecto y Factura (01) */}
              <div className="grid grid-cols-2 gap-1.5 rounded-2xl border border-slate-200 bg-slate-100/80 p-1">
                <button
                  onClick={() => setTipoDocumento('04')}
                  className={`rounded-xl py-2.5 text-xs font-extrabold transition ${
                    tipoDocumento === '04'
                      ? 'bg-gradient-to-r from-[#059669] to-[#10B981] text-white shadow-sm'
                      : 'text-slate-600 hover:bg-white/70 hover:text-slate-900'
                  }`}
                >
                  Tiquete Electrónico (04)
                </button>
                <button
                  onClick={() => setTipoDocumento('01')}
                  className={`rounded-xl py-2.5 text-xs font-extrabold transition ${
                    tipoDocumento === '01'
                      ? 'bg-gradient-to-r from-indigo-600 to-violet-600 text-white shadow-sm'
                      : 'text-slate-600 hover:bg-white/70 hover:text-slate-900'
                  }`}
                >
                  Factura Electrónica (01)
                </button>
              </div>

              {/* Vendedor + Express (Domicilio) + Mensajero */}
              <div className="rounded-xl border border-slate-200 bg-slate-50/80 p-2.5 space-y-2">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 items-center">
                  <div className="relative">
                    <User className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                    <input
                      type="text"
                      placeholder="Vendedor"
                      value={vendedor}
                      onChange={(e) => setVendedor(e.target.value)}
                      className="w-full rounded-lg border border-slate-200 bg-white py-1.5 pl-8 pr-2.5 text-xs font-semibold text-slate-800"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => setEsExpress((v) => !v)}
                    className={`inline-flex items-center justify-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-extrabold transition ${
                      esExpress
                        ? 'border-emerald-500 bg-emerald-600 text-white shadow-sm'
                        : 'border-slate-200 bg-white text-slate-600 hover:border-emerald-300'
                    }`}
                  >
                    <Truck className="h-3.5 w-3.5" />
                    <span>{esExpress ? 'Express (Domicilio) ✓' : 'Marcar Express (Domicilio)'}</span>
                  </button>
                </div>

                {esExpress && (
                  <div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50/70 px-2.5 py-1.5">
                    <Truck className="h-4 w-4 text-emerald-700 shrink-0" />
                    <input
                      type="text"
                      placeholder="Asignar Mensajero (nombre o moto)..."
                      value={mensajero}
                      onChange={(e) => setMensajero(e.target.value)}
                      className="w-full bg-white rounded-lg border border-emerald-300 px-2.5 py-1 text-xs font-semibold text-slate-900"
                    />
                  </div>
                )}
              </div>

              {/* Selector rápido de Clientes Guardados */}
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-2.5 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-slate-700">
                    <Users className="h-3.5 w-3.5 text-emerald-600" />
                    Cliente Guardado ({clientesGuardados.length})
                  </span>
                  {selectedClienteId && (
                    <button
                      type="button"
                      onClick={() => handleSelectSavedCliente('')}
                      className="text-[10px] font-bold text-slate-500 hover:text-rose-600"
                    >
                      Limpiar selección
                    </button>
                  )}
                </div>
                <div className="flex items-center gap-1.5">
                  <select
                    value={selectedClienteId}
                    onChange={(e) => handleSelectSavedCliente(e.target.value)}
                    className="flex-1 min-w-0 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-800"
                  >
                    <option value="">-- Seleccionar cliente guardado o escribir uno nuevo --</option>
                    {clientesGuardados.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.nombre} {c.numeroId ? `(${c.numeroId})` : ''} • Lista {c.listaPrecioPreferida || 'detalle'}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() => setQuickClientModalOpen(true)}
                    className="pn-btn-primary inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg"
                    title="Registrar cliente nuevo sin salir de la venta"
                  >
                    <Plus className="h-4 w-4" />
                  </button>
                </div>
              </div>

              {/* Datos Receptor (Obligatorios para Factura Electrónica v4.4) */}
              {tipoDocumento === '01' ? (
                <div className="rounded-xl border border-indigo-200 bg-indigo-50/40 p-3 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 text-xs font-bold text-indigo-900">
                      <UserCheck className="h-4 w-4 text-indigo-600" /> Datos del Receptor (FE v4.4)
                    </div>
                    <button
                      type="button"
                      onClick={handleSaveCurrentCliente}
                      className="inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-2.5 py-1 text-[10px] font-bold text-white hover:bg-indigo-700"
                      title="Guardar cliente en el directorio para no volver a escribirlo"
                    >
                      <UserPlus className="h-3 w-3" /> Guardar cliente
                    </button>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <select
                      value={receptor.tipoId}
                      onChange={(e) => setReceptor({ ...receptor, tipoId: e.target.value })}
                      className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
                    >
                      {TIPOS_IDENTIFICACION.map((t) => (
                        <option key={t.code} value={t.code}>
                          {t.name}
                        </option>
                      ))}
                    </select>
                    <input
                      type="text"
                      placeholder="Cédula / ID *"
                      value={receptor.numeroId}
                      onChange={(e) => setReceptor({ ...receptor, numeroId: e.target.value })}
                      className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
                    />
                  </div>
                  <input
                    type="text"
                    placeholder="Nombre o Razón Social del Receptor *"
                    value={receptor.nombre}
                    onChange={(e) => setReceptor({ ...receptor, nombre: e.target.value })}
                    className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
                  />
                  <input
                    type="email"
                    placeholder="Correo electrónico *"
                    value={receptor.correo}
                    onChange={(e) => setReceptor({ ...receptor, correo: e.target.value })}
                    className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
                  />

                  {/* Botón Toggle: ¿Registrado en Hacienda? */}
                  <div className="flex items-center justify-between gap-2 rounded-lg border border-indigo-200/80 bg-white/90 px-2.5 py-2">
                    <span className="text-[11px] font-bold text-slate-700">¿Registrado en Hacienda?</span>
                    <button
                      type="button"
                      onClick={() => {
                        const next = !receptorRegistradoHacienda;
                        setReceptorRegistradoHacienda(next);
                        setReceptor((prev) => ({
                          ...prev,
                          actividadEconomica: next ? (prev.actividadEconomica || '477201') : '',
                        }));
                      }}
                      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[10px] font-extrabold transition ${
                        receptorRegistradoHacienda
                          ? 'bg-emerald-600 text-white shadow-sm'
                          : 'border border-slate-300 bg-slate-100 text-slate-600 hover:border-indigo-400'
                      }`}
                    >
                      <span
                        className={`h-2 w-2 rounded-full ${
                          receptorRegistradoHacienda ? 'bg-emerald-200' : 'bg-slate-400'
                        }`}
                      />
                      {receptorRegistradoHacienda ? 'Sí, registrado' : 'No registrado'}
                    </button>
                  </div>

                  {receptorRegistradoHacienda && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 rounded-lg border border-emerald-200 bg-emerald-50/60 p-2">
                      <div>
                        <label className="block text-[10px] font-bold text-emerald-900 mb-0.5">
                          Código Act. Económica (6 díg.) *
                        </label>
                        <input
                          type="text"
                          maxLength={6}
                          placeholder="Ej: 477201"
                          value={receptor.actividadEconomica}
                          onChange={(e) =>
                            setReceptor({ ...receptor, actividadEconomica: e.target.value.replace(/\D/g, '').slice(0, 6) })
                          }
                          className="w-full rounded-lg border border-emerald-300 bg-white px-2.5 py-1.5 text-xs font-mono"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] font-bold text-emerald-900 mb-0.5">
                          Actividades Frecuentes (Hacienda)
                        </label>
                        <select
                          value={
                            ACTIVIDADES_ECONOMICAS_COMUNES.some((a) => a.code === receptor.actividadEconomica)
                              ? receptor.actividadEconomica
                              : ''
                          }
                          onChange={(e) => {
                            if (e.target.value) {
                              setReceptor({ ...receptor, actividadEconomica: e.target.value });
                            }
                          }}
                          className="w-full rounded-lg border border-emerald-300 bg-white px-2 py-1.5 text-[11px]"
                        >
                          <option value="">-- Elegir frecuente --</option>
                          {ACTIVIDADES_ECONOMICAS_COMUNES.map((a) => (
                            <option key={a.code} value={a.code}>
                              {a.code} - {a.name}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                  )}
                  <p className="text-[10px] text-indigo-700">
                    Al facturar o pulsar &ldquo;Guardar cliente&rdquo;, sus datos y lista de precio quedan guardados para futuras ventas.
                  </p>
                </div>
              ) : (
                <div className="flex gap-1.5">
                  <input
                    type="text"
                    placeholder="Referencia rápida para Preventa / Cliente (opcional)"
                    value={clienteRefPreventa}
                    onChange={(e) => setClienteRefPreventa(e.target.value)}
                    className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs focus:bg-white focus:outline-none focus:border-emerald-500"
                  />
                  {clienteRefPreventa.trim() && !selectedClienteId && (
                    <button
                      type="button"
                      onClick={() => {
                        const saved = upsertCliente({
                          nombre: clienteRefPreventa.trim(),
                          tipoId: '01',
                          numeroId: '',
                          correo: '',
                          actividadEconomica: '477201',
                          listaPrecioPreferida: listaPrecio,
                        });
                        if (saved) setSelectedClienteId(saved.id);
                      }}
                      className="inline-flex items-center gap-1 rounded-xl border border-emerald-200 bg-emerald-50 px-2.5 py-2 text-[11px] font-bold text-emerald-700 hover:bg-emerald-100 whitespace-nowrap"
                      title="Guardar este cliente para futuras ventas"
                    >
                      <UserPlus className="h-3.5 w-3.5" /> Guardar
                    </button>
                  )}
                </div>
              )}

              {/* 4. Fila 3 — Buscador Prominente JUSTO ARRIBA del carrito con ícono de escáner */}
              <div className="relative">
                <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-emerald-600" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Buscar artículo por nombre, código o CAByS (13 dígitos)..."
                  className="w-full rounded-xl border border-emerald-300 bg-emerald-50/35 py-2.5 pl-10 pr-10 text-sm font-medium text-slate-900 shadow-sm focus:border-emerald-500 focus:bg-white focus:outline-none"
                />
                <ScanBarcode
                  className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                  title="Listo para escáner de código de barras"
                />
                {search.trim().length > 0 && (
                  <div className="absolute left-0 right-0 top-full z-30 mt-1.5 max-h-72 overflow-y-auto rounded-2xl border border-slate-200 bg-white shadow-2xl divide-y divide-slate-100">
                    {filteredProducts.length === 0 ? (
                      <div className="px-4 py-5 text-center text-xs text-slate-400">
                        No se encontraron artículos para &ldquo;{search}&rdquo;.
                      </div>
                    ) : (
                      filteredProducts.map((prod) => {
                        const price = prod.precios?.[listaPrecio] ?? prod.precios?.detalle ?? 0;
                        return (
                          <button
                            key={prod.id}
                            type="button"
                            onClick={() => {
                              addToCart(prod);
                              setSearch('');
                            }}
                            className="flex w-full items-center justify-between gap-3 px-4 py-2.5 text-left hover:bg-emerald-50 transition"
                          >
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-2">
                                <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] font-bold text-slate-600">
                                  {prod.codigo}
                                </span>
                                <span className="truncate text-xs font-bold text-slate-900">{prod.descripcion}</span>
                              </div>
                              <div className="mt-0.5 flex flex-wrap items-center gap-2 text-[10px] text-slate-500">
                                <span>{prod.categoria}</span>
                                <span className="font-mono">CAByS: {prod.cabys}</span>
                                <span className="font-bold text-emerald-700">
                                  Suc: {prod.stockSucursal} • Bod: {prod.stockBodega}
                                </span>
                              </div>
                            </div>
                            <div className="flex items-center gap-2 shrink-0">
                              <span className="font-mono text-xs font-extrabold text-emerald-700">{formatCRC(price)}</span>
                              <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-600 text-white">
                                <Plus className="h-3.5 w-3.5" />
                              </span>
                            </div>
                          </button>
                        );
                      })
                    )}
                  </div>
                )}
              </div>

              {/* 5. Fila 4 — Área de productos / carrito */}
              <div className="max-h-72 overflow-y-auto space-y-2 pr-1">
                {cartLines.length === 0 ? (
                  <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50/50 py-10 px-4 text-center text-xs font-medium text-slate-500">
                    Toca cualquier producto o escribe en el buscador para agregarlo a la venta o preventa
                  </div>
                ) : (
                  cartLines.map((line) => (
                    <div
                      key={line.id}
                      className={`rounded-xl border p-2.5 ${
                        line.bajoMargen ? 'border-rose-300 bg-rose-50/50' : 'border-slate-200 bg-slate-50/60'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex-1 min-w-0">
                          <div className="truncate text-xs font-bold text-slate-900">{line.descripcion}</div>
                          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-slate-500">
                            <span>
                              {formatCRC(line.precioUnitario)} • IVA {line.tarifaIva}%
                            </span>
                            <span
                              className={`inline-flex items-center gap-1 text-[10px] font-medium ${
                                line.stockRestante <= 0
                                  ? 'text-rose-600'
                                  : line.stockBajoTrasVenta
                                  ? 'text-amber-700'
                                  : 'text-slate-400'
                              }`}
                              title={`Existencia en sucursal: ${line.stockSucursalActual} u. | Aviso configurado: ≤ ${line.alertaStockMinimo} u.`}
                            >
                              <span
                                className={`h-1.5 w-1.5 rounded-full ${
                                  line.stockRestante <= 0
                                    ? 'bg-rose-500'
                                    : line.stockBajoTrasVenta
                                    ? 'bg-amber-500'
                                    : 'bg-slate-300'
                                }`}
                              />
                              Quedan {line.stockSucursalActual} u. → tras venta: {line.stockRestante} u.
                            </span>
                          </div>
                        </div>
                        <div className="text-right font-mono text-xs font-extrabold text-slate-900">
                          {formatCRC(line.totalLinea)}
                        </div>
                      </div>

                      <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                        <div className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white p-0.5">
                          <button
                            onClick={() => updateCartItem(line.id, { cantidad: line.cantidad - 1 })}
                            className="rounded p-1 text-slate-600 hover:bg-slate-100"
                          >
                            <Minus className="h-3.5 w-3.5" />
                          </button>
                          <span className="w-7 text-center text-xs font-bold">{line.cantidad}</span>
                          <button
                            onClick={() => updateCartItem(line.id, { cantidad: line.cantidad + 1 })}
                            className="rounded p-1 text-slate-600 hover:bg-slate-100"
                          >
                            <Plus className="h-3.5 w-3.5" />
                          </button>
                        </div>

                        {/* Discount % + Nature code v4.4 */}
                        <div className="flex items-center gap-1">
                          <Tag className="h-3 w-3 text-slate-400" />
                          <input
                            type="number"
                            min={0}
                            max={50}
                            value={line.descuentoPct}
                            onChange={(e) => updateCartItem(line.id, { descuentoPct: Number(e.target.value) })}
                            className="w-12 rounded-lg border border-slate-200 bg-white px-1.5 py-1 text-xs text-center"
                            title="Descuento %"
                          />
                          <span className="text-[10px] text-slate-500">%</span>
                          {line.descuentoPct > 0 && (
                            <select
                              value={line.codigoDescuento}
                              onChange={(e) => updateCartItem(line.id, { codigoDescuento: e.target.value })}
                              className="max-w-[110px] rounded-lg border border-slate-200 bg-white px-1 py-1 text-[10px]"
                            >
                              {NATURALEZA_DESCUENTO_V44.map((n) => (
                                <option key={n.code} value={n.code}>
                                  {n.label}
                                </option>
                              ))}
                            </select>
                          )}
                          <button
                            onClick={() => updateCartItem(line.id, { cantidad: 0 })}
                            className="rounded p-1 text-rose-500 hover:bg-rose-50"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>

                      {line.bajoMargen && (
                        <div className="mt-1.5 flex items-center gap-1 text-[10px] font-bold text-rose-700">
                          <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                          Margen actual ({line.margenRealPct.toFixed(1)}%) menor al mínimo autorizado ({line.margenMinimo}%).
                        </div>
                      )}
                    </div>
                  ))
                )}
              </div>

              {/* Payment Method v4.4 */}
              <div>
                <label className="block text-[11px] font-extrabold uppercase tracking-wide text-slate-500 mb-2">
                  Medio de Pago Oficial v4.4
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {MEDIOS_PAGO_V44.map((mp) => (
                    <button
                      key={mp.code}
                      onClick={() => setMedioPago(mp.code)}
                      className={`rounded-xl border px-2.5 py-2 text-[11px] font-bold transition ${
                        medioPago === mp.code
                          ? 'border-emerald-500 bg-gradient-to-b from-emerald-50 to-teal-50 text-emerald-800 shadow-sm ring-2 ring-emerald-500/20'
                          : 'border-slate-200 bg-gradient-to-b from-white to-slate-50 text-slate-600 hover:border-slate-300 hover:text-slate-900'
                      }`}
                    >
                      {mp.short}
                    </button>
                  ))}
                </div>
              </div>

              {/* Totals */}
              <div className="rounded-2xl bg-gradient-to-br from-slate-900 via-slate-800 to-emerald-950 p-4 text-white space-y-1.5 shadow-lg shadow-slate-900/15 border border-slate-700/60">
                <div className="flex justify-between text-xs text-slate-300">
                  <span>Subtotal Neto</span>
                  <span className="font-mono font-semibold">{formatCRC(totals.subtotalNeto)}</span>
                </div>
                {totals.totalDescuentos > 0 && (
                  <div className="flex justify-between text-xs text-emerald-400">
                    <span>Descuentos</span>
                    <span className="font-mono font-semibold">-{formatCRC(totals.totalDescuentos)}</span>
                  </div>
                )}
                <div className="flex justify-between text-xs text-slate-300">
                  <span>IVA Total</span>
                  <span className="font-mono font-semibold">{formatCRC(totals.totalImpuesto)}</span>
                </div>
                <div className="flex justify-between border-t border-white/15 pt-2.5 text-lg font-extrabold">
                  <span>TOTAL</span>
                  <span className="font-mono text-emerald-400">{formatCRC(totals.total)}</span>
                </div>
              </div>

              {/* Dual Action Buttons: Preventa vs Facturar */}
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  onClick={handleSendPreventa}
                  className="pn-btn-soft-indigo inline-flex items-center justify-center gap-1.5 rounded-xl px-3 py-3 text-xs font-extrabold"
                >
                  <Send className="h-4 w-4" /> Enviar Preventa
                </button>
                <button
                  onClick={handleEmitirFactura}
                  className="pn-btn-primary inline-flex items-center justify-center gap-1.5 rounded-xl px-3 py-3 text-xs font-extrabold"
                >
                  <Receipt className="h-4 w-4" /> Facturar (v4.4)
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Mobile Floating Cart Bar */}
      {subTab === 'terminal' && (
        <div className="fixed bottom-16 left-3 right-3 z-30 lg:hidden">
          <button
            onClick={() => setMobileCartOpen((v) => !v)}
            className="flex w-full items-center justify-between rounded-2xl bg-slate-900 px-4 py-3 text-white shadow-xl"
          >
            <div className="flex items-center gap-2">
              <ShoppingCart className="h-5 w-5 text-emerald-400" />
              <span className="text-xs font-bold">
                {mobileCartOpen ? 'Ver Catálogo' : `Ver Carrito (${cart.reduce((a, i) => a + i.cantidad, 0)} art.)`}
              </span>
            </div>
            <span className="font-mono text-sm font-extrabold text-emerald-400">{formatCRC(totals.total)}</span>
          </button>
        </div>
      )}

      {/* Modal / Drawer Bajo Demanda de Categorías y Productos */}
      {catPopoverOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-3 backdrop-blur-sm">
          <div className="w-full max-w-3xl max-h-[88vh] overflow-hidden rounded-2xl bg-white shadow-2xl border border-slate-200 flex flex-col">
            <div className="flex items-center justify-between border-b border-slate-200 bg-gradient-to-r from-emerald-50 to-white px-5 py-3.5">
              <div className="flex items-center gap-2">
                <FolderKanban className="h-5 w-5 text-emerald-600" />
                <div>
                  <h3 className="text-sm font-extrabold text-slate-900">Explorar por Categorías</h3>
                  <p className="text-xs text-slate-500">Elige una categoría y toca cualquier producto para agregarlo a la factura.</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setCatPopoverOpen(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-200 hover:text-slate-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-12 flex-1 overflow-hidden">
              <div className="sm:col-span-4 border-b sm:border-b-0 sm:border-r border-slate-200 bg-slate-50 p-3 overflow-y-auto space-y-1">
                <button
                  type="button"
                  onClick={() => setCategoriaFilter('')}
                  className={`flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-xs font-bold transition ${
                    !categoriaFilter ? 'bg-emerald-600 text-white shadow-sm' : 'text-slate-700 hover:bg-white'
                  }`}
                >
                  <span>Todas las Categorías</span>
                  <span className="font-mono text-[10px]">{data.productos.length}</span>
                </button>
                {categorias.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setCategoriaFilter(cat)}
                    className={`flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-xs font-bold transition ${
                      categoriaFilter === cat ? 'bg-emerald-600 text-white shadow-sm' : 'text-slate-700 hover:bg-white'
                    }`}
                  >
                    <span className="truncate">{cat}</span>
                    <span className="font-mono text-[10px]">
                      {data.productos.filter((p) => p.categoria === cat).length}
                    </span>
                  </button>
                ))}
              </div>

              <div className="sm:col-span-8 p-3 overflow-y-auto divide-y divide-slate-100">
                {data.productos
                  .filter((p) => !categoriaFilter || p.categoria === categoriaFilter)
                  .map((prod) => {
                    const price = prod.precios?.[listaPrecio] ?? prod.precios?.detalle ?? 0;
                    return (
                      <button
                        key={prod.id}
                        type="button"
                        onClick={() => {
                          addToCart(prod);
                          notify(`"${prod.descripcion}" agregado al carrito.`, 'success');
                        }}
                        className="flex w-full items-center justify-between gap-3 py-2.5 px-2 text-left hover:bg-emerald-50 rounded-xl transition"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="text-xs font-bold text-slate-900 truncate">{prod.descripcion}</div>
                          <div className="text-[10px] text-slate-500 font-mono">
                            {prod.codigo} • Suc: {prod.stockSucursal} • Bod: {prod.stockBodega}
                          </div>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <span className="font-mono text-xs font-extrabold text-emerald-700">{formatCRC(price)}</span>
                          <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-600 text-white">
                            <Plus className="h-3.5 w-3.5" />
                          </span>
                        </div>
                      </button>
                    );
                  })}
              </div>
            </div>
          </div>
        </div>
      )}

      <TicketPreviewModal doc={previewDoc} emisor={data.emisor} onClose={() => setPreviewDoc(null)} />

      {/* Modal rápido para registrar cliente sin salir de la venta */}
      <ClienteFormModal
        isOpen={quickClientModalOpen}
        initialClient={null}
        listasPrecios={listasPrecios}
        onSave={(formValues) => {
          const saved = upsertCliente(formValues);
          setQuickClientModalOpen(false);
          if (saved) {
            setSelectedClienteId(saved.id);
            setReceptorRegistradoHacienda(Boolean(saved.registradoHacienda));
            setReceptor({
              tipoId: saved.tipoId || '01',
              numeroId: saved.numeroId || '',
              nombre: saved.nombre || '',
              correo: saved.correo || '',
              actividadEconomica: saved.registradoHacienda ? saved.actividadEconomica || '' : '',
              telefono: saved.telefono || '',
            });
            setClienteRefPreventa(saved.nombre || '');
            if (saved.listaPrecioPreferida) {
              setListaPrecio(saved.listaPrecioPreferida);
            }
          }
        }}
        onClose={() => setQuickClientModalOpen(false)}
      />

      {/* Modal para Configurar / Renombrar Listas de Precios */}
      {editListsModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl bg-white p-5 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-sm font-bold text-slate-900">Configurar Listas de Precios</h3>
                <p className="text-xs text-slate-500">
                  Personaliza los nombres de tus 3 listas o edita los precios de cada producto.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditListsModalOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-3">
              {listsDraft.map((item, idx) => (
                <div key={item.id} className="rounded-xl border border-slate-200 bg-slate-50 p-3 space-y-2">
                  <div className="text-[10px] font-bold uppercase text-slate-400">Lista #{idx + 1} ({item.id})</div>
                  <input
                    type="text"
                    value={item.nombre}
                    onChange={(e) =>
                      setListsDraft((prev) =>
                        prev.map((l, i) => (i === idx ? { ...l, nombre: e.target.value } : l))
                      )
                    }
                    placeholder="Nombre de la lista"
                    className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-bold text-slate-900"
                  />
                  <input
                    type="text"
                    value={item.descripcion || ''}
                    onChange={(e) =>
                      setListsDraft((prev) =>
                        prev.map((l, i) => (i === idx ? { ...l, descripcion: e.target.value } : l))
                      )
                    }
                    placeholder="Descripción breve (opcional)"
                    className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] text-slate-600"
                  />
                </div>
              ))}
            </div>

            <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-3 flex items-center justify-between gap-2">
              <div className="text-[11px] text-emerald-900">
                <strong>¿Quieres cambiar los montos (₡) por producto?</strong>
                <div className="text-emerald-700">Hazlo en Costos &amp; Precios o en Catálogo &amp; Excel.</div>
              </div>
              {onNavigate && (
                <button
                  type="button"
                  onClick={() => {
                    setEditListsModalOpen(false);
                    onNavigate('costos');
                  }}
                  className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1.5 text-[11px] font-bold text-white hover:bg-emerald-700 whitespace-nowrap"
                >
                  Ir a Precios <ArrowUpRight className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setEditListsModalOpen(false)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-50"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={() => {
                  updateListasPrecios(listsDraft);
                  setEditListsModalOpen(false);
                }}
                className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-xs font-bold text-white hover:bg-slate-800"
              >
                <Save className="h-3.5 w-3.5" /> Guardar Nombres
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
