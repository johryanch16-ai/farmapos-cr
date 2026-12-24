import React, { useEffect, useRef, useState } from 'react';
import {
  ShoppingCart,
  Calculator,
  TrendingUp,
  BarChart3,
  Package,
  FileCheck2,
  Settings2,
  RotateCcw,
  Wifi,
  WifiOff,
  RefreshCw,
  DatabaseBackup,
  ShieldAlert,
  CheckCircle2,
  AlertTriangle,
  Info,
  BellRing,
  Users,
  FileCode2,
  ArrowLeftRight,
  History,
  FileBarChart2,
  ChevronDown,
} from 'lucide-react';
import { PosNuevoProvider, usePosNuevo } from './store/PosNuevoContext';
import PosTerminalModule from './components/PosTerminalModule';
import CashCloseModule from './components/CashCloseModule';
import CostPricingMonitorModule from './components/CostPricingMonitorModule';
import ReplenishmentModule from './components/ReplenishmentModule';
import CatalogAndImporterModule from './components/CatalogAndImporterModule';
import HaciendaMonitorModule from './components/HaciendaMonitorModule';
import HaciendaConfigModule from './components/HaciendaConfigModule';
import LowStockAlertsModule from './components/LowStockAlertsModule';
import ClientsModule from './components/ClientsModule';
import PurchasesModule from './components/PurchasesModule';
import InventoryAdjustmentsModule from './components/InventoryAdjustmentsModule';
import AuditLogsModule from './components/AuditLogsModule';
import ReportsModule from './components/ReportsModule';

const INVENTARIO_TABS = ['ajustes', 'costos', 'alertas', 'reposicion', 'catalogo'];
const REPORTES_TABS = ['bitacoras', 'reportes', 'hacienda', 'config'];

function PosNuevoShell() {
  const {
    data,
    isOfflineMode,
    setIsOfflineMode,
    offlineQueue,
    syncOfflineQueue,
    resetAllToZero,
    restoreDemoData,
    toast,
  } = usePosNuevo();

  const [activeTab, setActiveTab] = useState('pos');
  const [openDropdown, setOpenDropdown] = useState(null); // 'inventario' | 'reportes' | null
  const [confirmZeroOpen, setConfirmZeroOpen] = useState(false);
  const [clearCatalogOnReset, setClearCatalogOnReset] = useState(false);
  const navBarRef = useRef(null);

  useEffect(() => {
    const handleOutside = (e) => {
      if (navBarRef.current && !navBarRef.current.contains(e.target)) {
        setOpenDropdown(null);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const pendingPreventas = data.preventas.filter((p) => p.estado === 'pendiente').length;
  const lowStockCount = data.productos.filter(
    (p) => Number(p.stockSucursal || 0) <= Number(p.alertaStockMinimo ?? 15)
  ).length;

  const isInventarioActive = INVENTARIO_TABS.includes(activeTab);
  const isReportesActive = REPORTES_TABS.includes(activeTab);

  const selectTab = (tabId) => {
    setActiveTab(tabId);
    setOpenDropdown(null);
  };

  return (
    <div className="min-h-screen pb-24 lg:pb-10 text-slate-900 overflow-x-hidden">
      {/* Top SaaS Sandbox Control Bar */}
      <div className="sticky top-0 z-30 border-b border-slate-200/90 bg-white/95 backdrop-blur-md shadow-sm">
        <div className="h-1 w-full bg-gradient-to-r from-[#059669] via-[#10B981] to-indigo-500" />

        <div className="mx-auto max-w-[1440px] px-3 sm:px-5 py-2.5 flex flex-wrap items-center justify-between gap-2.5">
          {/* Brand & Isolation Badge */}
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-[#059669] to-[#10B981] text-white font-extrabold text-xs shadow-md shadow-emerald-600/25">
              4.4
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-sm sm:text-base font-extrabold tracking-tight text-slate-900">
                  Punto de Venta Nuevo
                </h1>
                <span className="rounded-full bg-gradient-to-r from-[#059669] to-[#10B981] px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wide text-white shadow-sm">
                  Sandbox Aislado
                </span>
                <span
                  className={`hidden sm:inline-block rounded-full border px-2.5 py-0.5 text-[10px] font-bold uppercase ${
                    data.emisor.entorno === 'produccion'
                      ? 'border-indigo-200 bg-indigo-50 text-indigo-700'
                      : 'border-amber-200 bg-amber-50 text-amber-800'
                  }`}
                >
                  {data.emisor.entorno === 'produccion' ? 'Hacienda Prod' : 'Hacienda Pruebas'}
                </span>
              </div>
              <p className="text-[11px] text-slate-500 hidden sm:block">
                FarmaVida CR • Facturación Electrónica v4.4 • Sin afectar POS Clásico
              </p>
            </div>
          </div>

          {/* Right Utility Controls */}
          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
            <button
              onClick={() => setIsOfflineMode((v) => !v)}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold shadow-sm transition ${
                isOfflineMode
                  ? 'border-amber-300 bg-amber-50 text-amber-900'
                  : 'border-emerald-200 bg-emerald-50 text-emerald-800 hover:border-emerald-300'
              }`}
              title="Simular caída de luz o internet (Contingencia Móvil)"
            >
              {isOfflineMode ? <WifiOff className="h-3.5 w-3.5 text-amber-600" /> : <Wifi className="h-3.5 w-3.5 text-emerald-600" />}
              <span className="hidden sm:inline">{isOfflineMode ? 'Contingencia Offline' : 'En Línea'}</span>
            </button>

            {offlineQueue.length > 0 && (
              <button
                onClick={syncOfflineQueue}
                className="pn-btn-indigo inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold animate-pulse"
              >
                <RefreshCw className="h-3.5 w-3.5" /> Sincronizar ({offlineQueue.length})
              </button>
            )}

            <button
              onClick={restoreDemoData}
              className="pn-btn-outline inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold"
              title="Restaurar catálogo y datos de demostración"
            >
              <DatabaseBackup className="h-3.5 w-3.5 text-indigo-600" />
              <span className="hidden md:inline">Cargar Demo</span>
            </button>

            <button
              onClick={() => setConfirmZeroOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-bold text-rose-700 shadow-sm hover:bg-rose-100"
              title="Dejar en cero precios, costos, inventarios, consecutivos y ventas"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Reiniciar Todo en Cero</span>
              <span className="sm:hidden">Cero</span>
            </button>
          </div>
        </div>

        {/* Barra de Módulos Rediseñada: 6 botones tipo píldora/tarjeta en 1 línea, CERO scroll horizontal */}
        <div ref={navBarRef} className="hidden lg:block border-t border-slate-100 bg-gradient-to-b from-slate-50/90 to-white">
          <div className="mx-auto max-w-[1440px] px-5 py-2.5 flex items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              {/* 1. Caja & Preventa */}
              <button
                onClick={() => selectTab('pos')}
                className={`inline-flex items-center gap-2 rounded-2xl px-4 py-2 text-xs font-bold transition ${
                  activeTab === 'pos'
                    ? 'bg-gradient-to-r from-[#059669] to-[#10B981] text-white shadow-md shadow-emerald-600/25 border border-emerald-600'
                    : 'bg-white text-slate-700 border border-slate-200/90 shadow-sm hover:border-emerald-300 hover:text-emerald-800'
                }`}
              >
                <ShoppingCart className={`h-4 w-4 ${activeTab === 'pos' ? 'text-white' : 'text-emerald-600'}`} />
                <span>Caja &amp; Preventa</span>
                {pendingPreventas > 0 && (
                  <span
                    className={`rounded-full px-1.5 py-0.5 text-[10px] font-extrabold ${
                      activeTab === 'pos' ? 'bg-white/25 text-white' : 'bg-indigo-100 text-indigo-700'
                    }`}
                  >
                    {pendingPreventas}
                  </span>
                )}
              </button>

              {/* 2. Clientes (Hacienda v4.4) */}
              <button
                onClick={() => selectTab('clientes')}
                className={`inline-flex items-center gap-2 rounded-2xl px-4 py-2 text-xs font-bold transition ${
                  activeTab === 'clientes'
                    ? 'bg-gradient-to-r from-[#059669] to-[#10B981] text-white shadow-md shadow-emerald-600/25 border border-emerald-600'
                    : 'bg-white text-slate-700 border border-slate-200/90 shadow-sm hover:border-emerald-300 hover:text-emerald-800'
                }`}
              >
                <Users className={`h-4 w-4 ${activeTab === 'clientes' ? 'text-white' : 'text-teal-600'}`} />
                <span>Clientes (Hacienda v4.4)</span>
              </button>

              {/* 3. Compras & XML */}
              <button
                onClick={() => selectTab('compras')}
                className={`inline-flex items-center gap-2 rounded-2xl px-4 py-2 text-xs font-bold transition ${
                  activeTab === 'compras'
                    ? 'bg-gradient-to-r from-[#059669] to-[#10B981] text-white shadow-md shadow-emerald-600/25 border border-emerald-600'
                    : 'bg-white text-slate-700 border border-slate-200/90 shadow-sm hover:border-emerald-300 hover:text-emerald-800'
                }`}
              >
                <FileCode2 className={`h-4 w-4 ${activeTab === 'compras' ? 'text-white' : 'text-indigo-600'}`} />
                <span>Compras &amp; XML</span>
                <span
                  className={`rounded-md px-1.5 py-0.5 font-mono text-[9px] font-extrabold ${
                    activeTab === 'compras' ? 'bg-white/25 text-white' : 'bg-indigo-50 text-indigo-700 border border-indigo-200'
                  }`}
                >
                  XML
                </span>
              </button>

              {/* 4. Cierre de Caja */}
              <button
                onClick={() => selectTab('cierre')}
                className={`inline-flex items-center gap-2 rounded-2xl px-4 py-2 text-xs font-bold transition ${
                  activeTab === 'cierre'
                    ? 'bg-gradient-to-r from-[#059669] to-[#10B981] text-white shadow-md shadow-emerald-600/25 border border-emerald-600'
                    : 'bg-white text-slate-700 border border-slate-200/90 shadow-sm hover:border-emerald-300 hover:text-emerald-800'
                }`}
              >
                <Calculator className={`h-4 w-4 ${activeTab === 'cierre' ? 'text-white' : 'text-teal-600'}`} />
                <span>Cierre de Caja</span>
              </button>

              {/* 5. Inventario ▾ (Dropdown con punto naranja de alerta) */}
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setOpenDropdown((v) => (v === 'inventario' ? null : 'inventario'))}
                  className={`inline-flex items-center gap-2 rounded-2xl px-4 py-2 text-xs font-bold transition ${
                    isInventarioActive
                      ? 'bg-gradient-to-r from-[#059669] to-[#10B981] text-white shadow-md shadow-emerald-600/25 border border-emerald-600'
                      : 'bg-white text-slate-700 border border-slate-200/90 shadow-sm hover:border-emerald-300 hover:text-emerald-800'
                  }`}
                >
                  <span className="relative inline-flex">
                    <Package className={`h-4 w-4 ${isInventarioActive ? 'text-white' : 'text-teal-600'}`} />
                    {lowStockCount > 0 && (
                      <span className="absolute -right-1 -top-1 h-2 w-2 rounded-full bg-orange-500 ring-2 ring-white" />
                    )}
                  </span>
                  <span>Inventario</span>
                  <ChevronDown className="h-3.5 w-3.5 opacity-80" />
                </button>

                {openDropdown === 'inventario' && (
                  <div className="absolute left-0 top-full z-40 mt-2 w-64 rounded-2xl border border-slate-200 bg-white p-1.5 shadow-2xl space-y-0.5">
                    {[
                      { id: 'ajustes', label: 'Ajustes y Toma Física', icon: ArrowLeftRight },
                      { id: 'costos', label: 'Costos y Precios', icon: TrendingUp },
                      { id: 'alertas', label: 'Alertas de Stock', icon: BellRing, badge: lowStockCount },
                      { id: 'reposicion', label: 'Pedidos Sugeridos', icon: BarChart3 },
                      { id: 'catalogo', label: 'Catálogo y Excel', icon: Package },
                    ].map((item) => {
                      const Icon = item.icon;
                      const active = activeTab === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => selectTab(item.id)}
                          className={`flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-xs font-bold transition ${
                            active
                              ? 'bg-emerald-50 text-emerald-800'
                              : 'text-slate-700 hover:bg-slate-50 hover:text-slate-900'
                          }`}
                        >
                          <span className="inline-flex items-center gap-2">
                            <Icon className={`h-4 w-4 ${active ? 'text-emerald-600' : 'text-slate-400'}`} />
                            {item.label}
                          </span>
                          {item.badge > 0 && (
                            <span className="rounded-full bg-orange-100 px-2 py-0.5 text-[10px] font-extrabold text-orange-800">
                              {item.badge}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* 6. Reportes y Control ▾ (Dropdown) */}
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setOpenDropdown((v) => (v === 'reportes' ? null : 'reportes'))}
                  className={`inline-flex items-center gap-2 rounded-2xl px-4 py-2 text-xs font-bold transition ${
                    isReportesActive
                      ? 'bg-gradient-to-r from-[#059669] to-[#10B981] text-white shadow-md shadow-emerald-600/25 border border-emerald-600'
                      : 'bg-white text-slate-700 border border-slate-200/90 shadow-sm hover:border-emerald-300 hover:text-emerald-800'
                  }`}
                >
                  <FileBarChart2 className={`h-4 w-4 ${isReportesActive ? 'text-white' : 'text-indigo-600'}`} />
                  <span>Reportes y Control</span>
                  <ChevronDown className="h-3.5 w-3.5 opacity-80" />
                </button>

                {openDropdown === 'reportes' && (
                  <div className="absolute right-0 top-full z-40 mt-2 w-64 rounded-2xl border border-slate-200 bg-white p-1.5 shadow-2xl space-y-0.5">
                    {[
                      { id: 'bitacoras', label: 'Bitácora de Precios y Costos', icon: History },
                      { id: 'reportes', label: 'Reportes Inventario / Ventas', icon: FileBarChart2 },
                      { id: 'hacienda', label: 'Monitor Hacienda v4.4', icon: FileCheck2 },
                      { id: 'config', label: 'Configuración General', icon: Settings2 },
                    ].map((item) => {
                      const Icon = item.icon;
                      const active = activeTab === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => selectTab(item.id)}
                          className={`flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-xs font-bold transition ${
                            active
                              ? 'bg-emerald-50 text-emerald-800'
                              : 'text-slate-700 hover:bg-slate-50 hover:text-slate-900'
                          }`}
                        >
                          <Icon className={`h-4 w-4 ${active ? 'text-emerald-600' : 'text-slate-400'}`} />
                          <span>{item.label}</span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Active Module Content */}
      <main className="mx-auto max-w-[1440px] px-3 sm:px-5 pt-4">
        {activeTab === 'pos' && <PosTerminalModule onNavigate={setActiveTab} />}
        {activeTab === 'clientes' && <ClientsModule />}
        {activeTab === 'compras' && <PurchasesModule />}
        {activeTab === 'ajustes' && <InventoryAdjustmentsModule />}
        {activeTab === 'cierre' && <CashCloseModule />}
        {activeTab === 'costos' && <CostPricingMonitorModule />}
        {activeTab === 'alertas' && <LowStockAlertsModule onNavigate={setActiveTab} />}
        {activeTab === 'reposicion' && <ReplenishmentModule />}
        {activeTab === 'catalogo' && <CatalogAndImporterModule />}
        {activeTab === 'bitacoras' && <AuditLogsModule />}
        {activeTab === 'reportes' && <ReportsModule />}
        {activeTab === 'hacienda' && <HaciendaMonitorModule />}
        {activeTab === 'config' && <HaciendaConfigModule />}
      </main>

      {/* Mobile Bottom Navigation Bar */}
      <nav className="fixed bottom-0 left-0 right-0 z-40 border-t border-slate-200 bg-white/95 backdrop-blur lg:hidden">
        <div className="grid grid-cols-6 gap-0.5 px-1 py-1.5">
          {[
            { id: 'pos', label: 'POS', icon: ShoppingCart },
            { id: 'clientes', label: 'Clientes', icon: Users },
            { id: 'compras', label: 'Compras', icon: FileCode2 },
            { id: 'cierre', label: 'Cierre', icon: Calculator },
            { id: 'catalogo', label: 'Invent.', icon: Package },
            { id: 'reportes', label: 'Reportes', icon: FileBarChart2 },
          ].map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => selectTab(item.id)}
                className={`flex flex-col items-center gap-0.5 rounded-xl py-1 text-[10px] font-bold transition ${
                  isActive ? 'text-emerald-700 bg-emerald-50' : 'text-slate-500'
                }`}
              >
                <Icon className="h-4 w-4" />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Confirmation Modal: Reset All to Zero */}
      {confirmZeroOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl bg-white p-5 shadow-2xl space-y-4">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-rose-100 text-rose-600">
                <ShieldAlert className="h-5 w-5" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  ¿Reiniciar Datos de Prueba (Todo en Cero)?
                </h3>
                <p className="mt-1 text-xs text-slate-600 leading-relaxed">
                  Esta acción dejará en <strong>0</strong> los precios, costos, existencias, consecutivos v4.4,
                  preventas, ventas, cierres y compras <strong>solo dentro del Sandbox</strong>. Tu POS Clásico no se
                  verá afectado.
                </p>
              </div>
            </div>
            <label className="flex items-start gap-2 rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs font-semibold text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={clearCatalogOnReset}
                onChange={(e) => setClearCatalogOnReset(e.target.checked)}
                className="mt-0.5"
              />
              <span>Eliminar también todos los productos de prueba (dejar el catálogo vacío para ingresar manualmente)</span>
            </label>
            <div className="flex justify-end gap-2">
              <button
                onClick={() => setConfirmZeroOpen(false)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-bold text-slate-600"
              >
                Cancelar
              </button>
              <button
                onClick={async () => {
                  await resetAllToZero(clearCatalogOnReset);
                  setConfirmZeroOpen(false);
                }}
                className="rounded-xl bg-rose-600 px-4 py-2 text-xs font-bold text-white hover:bg-rose-700"
              >
                Sí, Reiniciar Todo en Cero
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Toast Notification */}
      {toast && (
        <div className="fixed top-20 right-4 z-50 max-w-sm">
          <div
            className={`flex items-center gap-2.5 rounded-2xl px-4 py-3 text-xs font-bold shadow-xl border ${
              toast.type === 'error'
                ? 'bg-rose-950 text-white border-rose-800'
                : toast.type === 'warning'
                ? 'bg-amber-950 text-amber-50 border-amber-800'
                : toast.type === 'info'
                ? 'bg-indigo-950 text-white border-indigo-800'
                : 'bg-slate-900 text-white border-slate-700'
            }`}
          >
            {toast.type === 'error' || toast.type === 'warning' ? (
              <AlertTriangle className="h-4 w-4 text-amber-400 shrink-0" />
            ) : toast.type === 'info' ? (
              <Info className="h-4 w-4 text-indigo-400 shrink-0" />
            ) : (
              <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
            )}
            <span>{toast.message}</span>
          </div>
        </div>
      )}
    </div>
  );
}

export default function PosNuevoApp() {
  return (
    <PosNuevoProvider>
      <PosNuevoShell />
    </PosNuevoProvider>
  );
}
