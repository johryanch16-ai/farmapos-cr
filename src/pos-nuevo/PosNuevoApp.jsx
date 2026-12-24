import React, { useState } from 'react';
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
  ShoppingBag,
  ArrowLeftRight,
  History,
  FileBarChart2,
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

const NAV_ITEMS = [
  { id: 'pos', label: 'Caja & Preventa', short: 'POS', icon: ShoppingCart },
  { id: 'clientes', label: 'Clientes', short: 'Clientes', icon: Users },
  { id: 'compras', label: 'Compras & XML', short: 'Compras', icon: ShoppingBag },
  { id: 'ajustes', label: 'Ajustes & Toma', short: 'Ajustes', icon: ArrowLeftRight },
  { id: 'cierre', label: 'Cierre de Caja', short: 'Cierre', icon: Calculator },
  { id: 'costos', label: 'Costos & Precios', short: 'Costos', icon: TrendingUp },
  { id: 'alertas', label: 'Alertas Stock', short: 'Alertas', icon: BellRing },
  { id: 'reposicion', label: 'Pedidos Sugeridos', short: 'Pedidos', icon: BarChart3 },
  { id: 'catalogo', label: 'Catálogo & Excel', short: 'Catálogo', icon: Package },
  { id: 'bitacoras', label: 'Bitácoras', short: 'Bitác.', icon: History },
  { id: 'reportes', label: 'Reportes', short: 'Reportes', icon: FileBarChart2 },
  { id: 'hacienda', label: 'Monitor v4.4', short: 'Hacienda', icon: FileCheck2 },
  { id: 'config', label: 'Config. Tributaria', short: 'Config', icon: Settings2 },
];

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
  const [confirmZeroOpen, setConfirmZeroOpen] = useState(false);
  const [clearCatalogOnReset, setClearCatalogOnReset] = useState(false);

  const pendingPreventas = data.preventas.filter((p) => p.estado === 'pendiente').length;
  const pendingCompras = data.comprasRecibidas.filter((c) => c.estadoReceptor === 'pendiente').length;
  const lowStockCount = data.productos.filter(
    (p) => Number(p.stockSucursal || 0) <= Number(p.alertaStockMinimo ?? 15)
  ).length;

  return (
    <div className="min-h-screen pb-24 lg:pb-10 text-slate-900">
      {/* Top SaaS Sandbox Control Bar */}
      <div className="sticky top-0 z-30 border-b border-slate-200/90 bg-white/95 backdrop-blur-md shadow-sm">
        <div className="h-1 w-full bg-gradient-to-r from-emerald-500 via-teal-500 to-indigo-500" />
        <div className="mx-auto max-w-[1440px] px-3 sm:px-5 py-2.5 flex flex-wrap items-center justify-between gap-2.5">
          {/* Brand & Isolation Badge */}
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-500 via-teal-600 to-cyan-700 text-white font-extrabold text-sm shadow-md shadow-emerald-600/25">
              4.4
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-sm sm:text-base font-extrabold tracking-tight text-slate-900">
                  Punto de Venta Nuevo
                </h1>
                <span className="rounded-full bg-gradient-to-r from-emerald-500 to-teal-500 px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wide text-white shadow-sm">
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
                Entorno independiente • El POS de producción permanece 100% intacto
              </p>
            </div>
          </div>

          {/* Right Utility Controls: Contingency, Sync, Reset to Zero */}
          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
            {/* Offline Contingency Switch */}
            <button
              onClick={() => setIsOfflineMode((v) => !v)}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold shadow-sm transition ${
                isOfflineMode
                  ? 'border-amber-300 bg-gradient-to-b from-amber-50 to-amber-100 text-amber-900'
                  : 'border-emerald-200 bg-gradient-to-b from-emerald-50 to-teal-50 text-emerald-800 hover:border-emerald-300'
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
              className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-gradient-to-b from-rose-50 to-rose-100/80 px-3 py-1.5 text-xs font-bold text-rose-700 shadow-sm hover:border-rose-300 hover:from-rose-100 hover:to-rose-100"
              title="Dejar en cero precios, costos, inventarios, consecutivos y ventas"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Reiniciar Datos de Prueba (Todo en Cero)</span>
            </button>
          </div>
        </div>

        {/* Desktop Internal Navigation */}
        <div className="hidden lg:block border-t border-slate-100 bg-gradient-to-b from-slate-50/90 to-white">
          <div className="mx-auto max-w-[1440px] px-5 py-2 flex items-center gap-1.5 overflow-x-auto">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              const badge =
                item.id === 'pos' && pendingPreventas > 0
                  ? pendingPreventas
                  : item.id === 'alertas' && lowStockCount > 0
                  ? lowStockCount
                  : item.id === 'hacienda' && pendingCompras > 0
                  ? pendingCompras
                  : 0;
              return (
                <button
                  key={item.id}
                  onClick={() => setActiveTab(item.id)}
                  className={`inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-bold transition whitespace-nowrap ${
                    isActive
                      ? 'bg-gradient-to-r from-emerald-600 to-teal-600 text-white shadow-md shadow-emerald-600/25'
                      : 'text-slate-600 border border-transparent hover:border-slate-200 hover:bg-white hover:text-slate-900 hover:shadow-sm'
                  }`}
                >
                  <Icon className={`h-4 w-4 ${isActive ? 'text-emerald-100' : 'text-teal-600'}`} />
                  <span>{item.label}</span>
                  {badge > 0 && (
                    <span
                      className={`rounded-full px-1.5 py-0.5 text-[10px] font-extrabold ${
                        isActive
                          ? 'bg-white/25 text-white'
                          : item.id === 'alertas'
                          ? 'bg-amber-100 text-amber-800'
                          : 'bg-indigo-100 text-indigo-700'
                      }`}
                    >
                      {badge}
                    </span>
                  )}
                </button>
              );
            })}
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

      {/* Mobile Bottom Navigation Bar (100% Mobile-First) */}
      <nav className="fixed bottom-0 left-0 right-0 z-40 border-t border-slate-200 bg-white/95 backdrop-blur lg:hidden">
        <div className="flex items-center justify-around px-1 py-1.5 overflow-x-auto">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setActiveTab(item.id)}
                className={`flex flex-col items-center gap-0.5 rounded-xl px-2 py-1 text-[10px] font-bold transition ${
                  isActive ? 'text-emerald-700 bg-emerald-50' : 'text-slate-500'
                }`}
              >
                <Icon className="h-4 w-4" />
                <span>{item.short}</span>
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
                  preventas, ventas, cierres y compras <strong>solo dentro del Sandbox</strong>. Tu POS actual de
                  producción no se verá afectado.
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
