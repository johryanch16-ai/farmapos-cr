import React, { useMemo, useState } from 'react';
import {
  Users,
  Search,
  UserPlus,
  Edit3,
  Trash2,
  Power,
  CheckCircle2,
  Building2,
  Mail,
  Phone,
  MapPin,
  ShieldCheck,
} from 'lucide-react';
import { usePosNuevo } from '../store/PosNuevoContext';
import ClienteFormModal from './ClienteFormModal';

const TIPO_ID_SHORT = {
  '01': 'Física',
  '02': 'Jurídica',
  '03': 'DIMEX',
  '04': 'NITE',
  '05': 'Extranjero',
};

export default function ClientsModule() {
  const { data, upsertCliente, toggleClienteActivo, deleteCliente } = usePosNuevo();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('todos'); // 'todos' | 'activos' | 'inactivos'
  const [modalOpen, setModalOpen] = useState(false);
  const [editingClient, setEditingClient] = useState(null);
  const [confirmDeleteClient, setConfirmDeleteClient] = useState(null);

  const clientes = data.clientes || [];
  const listasPrecios = data.listasPrecios || [
    { id: 'detalle', nombre: 'Detalle' },
    { id: 'mayorista', nombre: 'Mayorista' },
    { id: 'especial', nombre: 'Especial' },
  ];

  const stats = useMemo(() => {
    const activos = clientes.filter((c) => c.activo !== false).length;
    const enHacienda = clientes.filter((c) => c.registradoHacienda && c.activo !== false).length;
    const conConvenio = clientes.filter((c) => (c.convenioDescuento || 0) > 0 && c.activo !== false).length;
    return { total: clientes.length, activos, enHacienda, conConvenio };
  }, [clientes]);

  const filteredClients = useMemo(() => {
    const q = search.trim().toLowerCase();
    return clientes.filter((c) => {
      const isActive = c.activo !== false;
      if (statusFilter === 'activos' && !isActive) return false;
      if (statusFilter === 'inactivos' && isActive) return false;
      if (!q) return true;
      return (
        (c.nombre || '').toLowerCase().includes(q) ||
        (c.nombreComercial || '').toLowerCase().includes(q) ||
        (c.numeroId || '').toLowerCase().includes(q) ||
        (c.telefono || '').toLowerCase().includes(q) ||
        (c.correo || '').toLowerCase().includes(q)
      );
    });
  }, [clientes, search, statusFilter]);

  const openNewModal = () => {
    setEditingClient(null);
    setModalOpen(true);
  };

  const openEditModal = (client) => {
    setEditingClient(client);
    setModalOpen(true);
  };

  const openHaciendaModal = (client) => {
    setEditingClient({
      ...client,
      registradoHacienda: true,
      actividadEconomica: client.actividadEconomica || '477201',
    });
    setModalOpen(true);
  };

  const handleSave = (formValues) => {
    upsertCliente(formValues);
    setModalOpen(false);
    setEditingClient(null);
  };

  const getListaLabel = (id) => listasPrecios.find((l) => l.id === id)?.nombre || id || 'Detalle';

  return (
    <div className="space-y-4">
      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="pn-card p-4 flex items-center justify-between">
          <div>
            <div className="text-[11px] font-bold uppercase tracking-wide text-slate-400">Total Clientes</div>
            <div className="mt-1 text-2xl font-extrabold text-slate-900">{stats.total}</div>
          </div>
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-600">
            <Users className="h-5 w-5" />
          </div>
        </div>
        <div className="pn-card p-4 flex items-center justify-between">
          <div>
            <div className="text-[11px] font-bold uppercase tracking-wide text-slate-400">Activos en Caja</div>
            <div className="mt-1 text-2xl font-extrabold text-emerald-600">{stats.activos}</div>
          </div>
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-50 border border-teal-200 text-teal-600">
            <CheckCircle2 className="h-5 w-5" />
          </div>
        </div>
        <div className="pn-card p-4 flex items-center justify-between">
          <div>
            <div className="text-[11px] font-bold uppercase tracking-wide text-slate-400">Registrados Hacienda</div>
            <div className="mt-1 text-2xl font-extrabold text-indigo-600">{stats.enHacienda}</div>
          </div>
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-50 border border-indigo-200 text-indigo-600">
            <Building2 className="h-5 w-5" />
          </div>
        </div>
        <div className="pn-card p-4 flex items-center justify-between">
          <div>
            <div className="text-[11px] font-bold uppercase tracking-wide text-slate-400">Con Convenio</div>
            <div className="mt-1 text-2xl font-extrabold text-amber-600">{stats.conConvenio}</div>
          </div>
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-50 border border-amber-200 text-amber-600">
            <ShieldCheck className="h-5 w-5" />
          </div>
        </div>
      </div>

      {/* Toolbar: Search, Filter, + Nuevo Cliente */}
      <div className="pn-card p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5 flex-1 min-w-[240px]">
          <div className="relative flex-1 max-w-md">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar por nombre, cédula, teléfono o correo..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-xs focus:bg-white"
            />
          </div>

          <div className="inline-flex rounded-xl border border-slate-200 bg-slate-50 p-0.5">
            {[
              { id: 'todos', label: 'Todos' },
              { id: 'activos', label: 'Activos' },
              { id: 'inactivos', label: 'Inactivos' },
            ].map((tab) => (
              <button
                key={tab.id}
                onClick={() => setStatusFilter(tab.id)}
                className={`rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                  statusFilter === tab.id ? 'bg-slate-900 text-white shadow-sm' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <button
          onClick={openNewModal}
          className="pn-btn-primary inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-extrabold"
        >
          <UserPlus className="h-4 w-4" /> + Nuevo Cliente
        </button>
      </div>

      {/* Clients Table */}
      <div className="pn-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200">
              <tr>
                <th className="px-4 py-3 font-bold">Identificación / Tipo</th>
                <th className="px-3 py-3 font-bold">Nombre / Razón Social &amp; Hacienda</th>
                <th className="px-3 py-3 font-bold">Contacto (XML / Tel)</th>
                <th className="px-3 py-3 font-bold">Domicilio / Lista / Convenio</th>
                <th className="px-3 py-3 font-bold text-center">Estado</th>
                <th className="px-4 py-3 font-bold text-right">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredClients.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-12 text-center">
                    <Users className="mx-auto mb-2 h-10 w-10 text-slate-300" />
                    <p className="text-sm font-bold text-slate-700">No se encontraron clientes</p>
                    <p className="mt-1 text-xs text-slate-500">
                      Registra un cliente nuevo con &ldquo;+ Nuevo Cliente&rdquo; para usarlo en Factura Electrónica y Caja.
                    </p>
                  </td>
                </tr>
              ) : (
                filteredClients.map((c) => {
                  const isActive = c.activo !== false;
                  return (
                    <tr key={c.id} className={!isActive ? 'bg-slate-50/80 opacity-65' : 'hover:bg-slate-50/70'}>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <div className="font-mono font-bold text-slate-900">{c.numeroId || 'Sin ID'}</div>
                        <span className="inline-block mt-0.5 rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold text-slate-600">
                          {c.tipoId || '01'} • {TIPO_ID_SHORT[c.tipoId] || 'Física'}
                        </span>
                      </td>

                      <td className="px-3 py-3">
                        <div className="font-bold text-slate-900">{c.nombre}</div>
                        {c.nombreComercial && (
                          <div className="text-[11px] font-semibold text-teal-700">{c.nombreComercial}</div>
                        )}
                        <div className="mt-0.5 text-[10px] font-mono text-slate-500">
                          {c.registradoHacienda && c.actividadEconomica
                            ? `Hacienda CIIU: ${c.actividadEconomica}`
                            : 'Particular (No registrado en Hacienda)'}
                        </div>
                      </td>

                      <td className="px-3 py-3 space-y-0.5">
                        <div className="flex items-center gap-1 text-slate-700">
                          <Mail className="h-3 w-3 text-slate-400 shrink-0" />
                          <span className="truncate max-w-[200px]">{c.correo || 'Sin correo'}</span>
                        </div>
                        <div className="flex items-center gap-1 font-mono text-[11px] text-slate-600">
                          <Phone className="h-3 w-3 text-slate-400 shrink-0" />
                          <span>{c.telefono ? `+506 ${c.telefono}` : 'Sin teléfono'}</span>
                        </div>
                      </td>

                      <td className="px-3 py-3 space-y-1">
                        <div className="flex items-center gap-1 text-[11px] text-slate-600">
                          <MapPin className="h-3 w-3 text-slate-400 shrink-0" />
                          <span className="truncate max-w-[190px]">
                            {[c.provincia, c.canton, c.distrito].filter(Boolean).join(', ') || 'Costa Rica'}
                          </span>
                        </div>
                        <div className="flex flex-wrap items-center gap-1">
                          <span className="rounded bg-emerald-50 border border-emerald-200 px-1.5 py-0.5 text-[10px] font-bold text-emerald-700">
                            Lista: {getListaLabel(c.listaPrecioPreferida)}
                          </span>
                          {c.convenio && c.convenio !== 'Ninguno' && (
                            <span className="rounded bg-amber-50 border border-amber-200 px-1.5 py-0.5 text-[10px] font-bold text-amber-800">
                              {c.convenio}
                            </span>
                          )}
                        </div>
                      </td>

                      <td className="px-3 py-3 text-center">
                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-extrabold ${
                            isActive ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-200 text-slate-600'
                          }`}
                        >
                          {isActive ? 'Activo' : 'Inactivo'}
                        </span>
                      </td>

                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            onClick={() => openHaciendaModal(c)}
                            className="inline-flex items-center gap-1 rounded-lg border border-indigo-200 bg-indigo-50 px-2.5 py-1.5 text-[11px] font-bold text-indigo-700 hover:bg-indigo-100"
                            title="Gestionar datos fiscales / Facturación Electrónica v4.4"
                          >
                            <Building2 className="h-3.5 w-3.5" /> Facturación / Hacienda
                          </button>
                          <button
                            onClick={() => openEditModal(c)}
                            className="pn-btn-outline inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-[11px] font-bold"
                            title="Editar cliente"
                          >
                            <Edit3 className="h-3.5 w-3.5 text-teal-600" /> Editar
                          </button>
                          <button
                            onClick={() => toggleClienteActivo(c.id)}
                            className={`rounded-lg border p-1.5 transition ${
                              isActive
                                ? 'border-amber-200 bg-amber-50 text-amber-700 hover:bg-amber-100'
                                : 'border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                            }`}
                            title={isActive ? 'Desactivar cliente' : 'Reactivar cliente'}
                          >
                            <Power className="h-3.5 w-3.5" />
                          </button>
                          <button
                            onClick={() => setConfirmDeleteClient(c)}
                            className="rounded-lg border border-rose-200 bg-rose-50 p-1.5 text-rose-600 hover:bg-rose-100"
                            title="Eliminar cliente"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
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

      {/* Create / Edit Modal */}
      <ClienteFormModal
        isOpen={modalOpen}
        initialClient={editingClient}
        listasPrecios={listasPrecios}
        onSave={handleSave}
        onClose={() => {
          setModalOpen(false);
          setEditingClient(null);
        }}
      />

      {/* Delete Confirmation Modal */}
      {confirmDeleteClient && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-sm">
          <div className="w-full max-w-sm rounded-2xl bg-white p-5 shadow-2xl space-y-4">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-rose-100 text-rose-600">
                <Trash2 className="h-5 w-5" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-slate-900">¿Eliminar cliente del Sandbox?</h3>
                <p className="mt-1 text-xs text-slate-600">
                  Se eliminará a <strong>{confirmDeleteClient.nombre}</strong> del directorio de pruebas. Si prefieres
                  conservarlo inactivo, usa el botón de desactivar.
                </p>
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button
                onClick={() => setConfirmDeleteClient(null)}
                className="pn-btn-outline rounded-xl px-4 py-2 text-xs font-bold"
              >
                Cancelar
              </button>
              <button
                onClick={() => {
                  deleteCliente(confirmDeleteClient.id);
                  setConfirmDeleteClient(null);
                }}
                className="rounded-xl bg-rose-600 px-4 py-2 text-xs font-bold text-white hover:bg-rose-700"
              >
                Sí, Eliminar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
