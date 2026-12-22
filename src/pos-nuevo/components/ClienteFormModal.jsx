import React, { useEffect, useMemo, useState } from 'react';
import { X, Save, UserCheck, MapPin, Phone, Briefcase } from 'lucide-react';
import { PROVINCIAS_CR } from '../../data';
import {
  ACTIVIDADES_ECONOMICAS_COMUNES,
  TIPOS_IDENTIFICACION,
} from '../data/haciendaConstants';

const TIPOS_ID_COMPLETOS = [
  ...TIPOS_IDENTIFICACION,
  { code: '05', name: 'Extranjero No Domiciliado / Pasaporte', length: 20 },
];

const CONDICIONES_VENTA = [
  { code: '01', label: '01 - Contado' },
  { code: '02', label: '02 - Crédito' },
  { code: '03', label: '03 - Consignación' },
  { code: '04', label: '04 - Apartado' },
];

const CONVENIOS_PRESET = [
  { label: 'Sin Convenio (0%)', nombre: 'Ninguno', pct: 0 },
  { label: 'MediSmart (15% Descuento)', nombre: 'MediSmart (15% Cobertura)', pct: 15 },
  { label: 'INS Salud (20% Descuento)', nombre: 'INS Salud / Red Médica (20%)', pct: 20 },
  { label: 'PALIG Seguros (10% Descuento)', nombre: 'Pan-American Life PALIG (10%)', pct: 10 },
  { label: 'Ciudadano de Oro (10% Descuento)', nombre: 'Ciudadano de Oro / Adulto Mayor (10%)', pct: 10 },
  { label: 'Convenio Corporativo (5% Descuento)', nombre: 'Crédito Corporativo (5%)', pct: 5 },
];

const EMPTY_CLIENT = {
  id: '',
  tipoId: '01',
  numeroId: '',
  nombre: '',
  nombreComercial: '',
  registradoHacienda: false,
  actividadEconomica: '',
  correo: '',
  correoCopia: '',
  telefono: '',
  provinciaCod: '1',
  provincia: 'San José',
  cantonCod: '02',
  canton: 'Escazú',
  distrito: 'San Rafael',
  barrio: '',
  otrasSenas: '',
  condicionVenta: '01',
  plazoCreditoDias: 0,
  convenio: 'Ninguno',
  convenioDescuento: 0,
  diagnosticoCronico: '',
  listaPrecioPreferida: 'detalle',
  activo: true,
};

export default function ClienteFormModal({
  isOpen,
  initialClient,
  listasPrecios,
  onSave,
  onClose,
}) {
  const [form, setForm] = useState(EMPTY_CLIENT);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    setErrorMsg('');
    if (initialClient) {
      const hasAct =
        initialClient.registradoHacienda !== undefined
          ? Boolean(initialClient.registradoHacienda)
          : Boolean(initialClient.actividadEconomica && initialClient.actividadEconomica !== '000000');
      setForm({
        ...EMPTY_CLIENT,
        ...initialClient,
        registradoHacienda: hasAct,
        actividadEconomica: hasAct ? initialClient.actividadEconomica || '477201' : '',
      });
    } else {
      setForm(structuredClone(EMPTY_CLIENT));
    }
  }, [isOpen, initialClient]);

  const cantonesObj = useMemo(() => {
    return PROVINCIAS_CR[form.provinciaCod]?.cantones || PROVINCIAS_CR['1'].cantones;
  }, [form.provinciaCod]);

  const distritosList = useMemo(() => {
    return cantonesObj[form.cantonCod]?.distritos || Object.values(cantonesObj)[0]?.distritos || [];
  }, [cantonesObj, form.cantonCod]);

  if (!isOpen) return null;

  const handleProvinciaChange = (provCod) => {
    const prov = PROVINCIAS_CR[provCod] || PROVINCIAS_CR['1'];
    const firstCantonCod = Object.keys(prov.cantones)[0];
    const firstCanton = prov.cantones[firstCantonCod];
    setForm((prev) => ({
      ...prev,
      provinciaCod: provCod,
      provincia: prov.nombre,
      cantonCod: firstCantonCod,
      canton: firstCanton.nombre,
      distrito: firstCanton.distritos[0] || '',
    }));
  };

  const handleCantonChange = (cantonCod) => {
    const canton = cantonesObj[cantonCod];
    if (!canton) return;
    setForm((prev) => ({
      ...prev,
      cantonCod,
      canton: canton.nombre,
      distrito: canton.distritos[0] || '',
    }));
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!form.nombre.trim()) {
      setErrorMsg('El nombre completo o razón social es obligatorio.');
      return;
    }
    if (!form.numeroId.trim()) {
      setErrorMsg('El número de identificación / cédula es obligatorio.');
      return;
    }
    if (form.registradoHacienda && form.actividadEconomica.trim().length !== 6) {
      setErrorMsg('Si el cliente está registrado en Hacienda, el código de Actividad Económica debe tener 6 dígitos.');
      return;
    }
    onSave(form);
  };

  const idHintMap = {
    '01': 'Cédula Física: 9 dígitos (ej. 1-1452-0899)',
    '02': 'Cédula Jurídica: 10 dígitos (ej. 3-101-554433)',
    '03': 'DIMEX: 11 o 12 dígitos',
    '04': 'NITE: 10 dígitos',
    '05': 'Pasaporte o ID extranjero (hasta 20 caracteres)',
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-3 backdrop-blur-sm">
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-3xl max-h-[92vh] overflow-hidden rounded-2xl bg-white shadow-2xl border border-slate-200 flex flex-col"
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-200 bg-gradient-to-r from-emerald-50 via-teal-50/60 to-white px-5 py-3.5">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-600 to-teal-600 text-white shadow-sm">
              <UserCheck className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-sm font-extrabold text-slate-900">
                {form.id ? `Editar Cliente — ${form.nombre}` : 'Nuevo Cliente (Receptor Hacienda v4.4)'}
              </h3>
              <p className="text-xs text-slate-500">
                Entorno Sandbox aislado • Disponible al instante en Caja &amp; Preventa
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

        {/* Scrollable Body */}
        <div className="overflow-y-auto p-5 space-y-5">
          {errorMsg && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-bold text-rose-700">
              {errorMsg}
            </div>
          )}

          {/* Bloque 1: Identificación Tributaria */}
          <div className="space-y-3">
            <div className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wide text-emerald-800 border-b border-emerald-100 pb-1.5">
              <UserCheck className="h-3.5 w-3.5" /> 1. Identificación Tributaria (Hacienda v4.4)
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">Tipo de Identificación *</label>
                <select
                  value={form.tipoId}
                  onChange={(e) => setForm({ ...form, tipoId: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium"
                >
                  {TIPOS_ID_COMPLETOS.map((t) => (
                    <option key={t.code} value={t.code}>
                      {t.code} - {t.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">Número de Identificación / Cédula *</label>
                <input
                  type="text"
                  required
                  placeholder="Ej. 1-1452-0899 o 3-101-554433"
                  value={form.numeroId}
                  onChange={(e) => setForm({ ...form, numeroId: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-mono"
                />
                <span className="text-[10px] text-slate-400">{idHintMap[form.tipoId]}</span>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">Nombre Completo o Razón Social *</label>
                <input
                  type="text"
                  required
                  placeholder="Nombre exacto registrado"
                  value={form.nombre}
                  onChange={(e) => setForm({ ...form, nombre: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">Nombre Comercial (Opcional)</label>
                <input
                  type="text"
                  placeholder="Ej. Clínica o Empresa"
                  value={form.nombreComercial}
                  onChange={(e) => setForm({ ...form, nombreComercial: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs"
                />
              </div>
            </div>

            {/* Toggle: ¿Registrado en Hacienda? */}
            <div className="rounded-xl border border-slate-200 bg-slate-50/80 p-3 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="text-xs font-bold text-slate-800">¿El cliente está registrado en Hacienda?</div>
                  <div className="text-[11px] text-slate-500">
                    Actívalo solo si requiere Código de Actividad Económica (6 dígitos) en Factura Electrónica.
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    const next = !form.registradoHacienda;
                    setForm((prev) => ({
                      ...prev,
                      registradoHacienda: next,
                      actividadEconomica: next ? prev.actividadEconomica || '477201' : '',
                    }));
                  }}
                  className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-bold transition ${
                    form.registradoHacienda
                      ? 'bg-emerald-600 text-white shadow-sm'
                      : 'border border-slate-300 bg-white text-slate-600 hover:border-emerald-400'
                  }`}
                >
                  <span
                    className={`h-2 w-2 rounded-full ${
                      form.registradoHacienda ? 'bg-emerald-200' : 'bg-slate-400'
                    }`}
                  />
                  {form.registradoHacienda ? 'Sí, registrado en Hacienda' : 'No registrado en Hacienda'}
                </button>
              </div>

              {form.registradoHacienda && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 rounded-xl border border-emerald-200 bg-emerald-50/60 p-3">
                  <div>
                    <label className="block text-[11px] font-bold text-emerald-900 mb-1">
                      Código Actividad Económica (6 dígitos) *
                    </label>
                    <input
                      type="text"
                      maxLength={6}
                      placeholder="Ej. 477201"
                      value={form.actividadEconomica}
                      onChange={(e) =>
                        setForm({ ...form, actividadEconomica: e.target.value.replace(/\D/g, '').slice(0, 6) })
                      }
                      className="w-full rounded-lg border border-emerald-300 bg-white px-3 py-1.5 text-xs font-mono font-bold"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-emerald-900 mb-1">
                      Actividades Económicas Frecuentes (Hacienda)
                    </label>
                    <select
                      value={
                        ACTIVIDADES_ECONOMICAS_COMUNES.some((a) => a.code === form.actividadEconomica)
                          ? form.actividadEconomica
                          : ''
                      }
                      onChange={(e) => {
                        if (e.target.value) setForm({ ...form, actividadEconomica: e.target.value });
                      }}
                      className="w-full rounded-lg border border-emerald-300 bg-white px-2.5 py-1.5 text-xs"
                    >
                      <option value="">-- Seleccionar actividad frecuente --</option>
                      {ACTIVIDADES_ECONOMICAS_COMUNES.map((a) => (
                        <option key={a.code} value={a.code}>
                          {a.code} - {a.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Bloque 2: Contacto XML/PDF */}
          <div className="space-y-3">
            <div className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wide text-emerald-800 border-b border-emerald-100 pb-1.5">
              <Phone className="h-3.5 w-3.5" /> 2. Contacto para Comprobantes Electrónicos (XML / PDF)
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">Correo Facturación (XML)</label>
                <input
                  type="email"
                  placeholder="cliente@dominio.com"
                  value={form.correo}
                  onChange={(e) => setForm({ ...form, correo: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">Correo Copia / Contabilidad</label>
                <input
                  type="email"
                  placeholder="contabilidad@empresa.cr"
                  value={form.correoCopia}
                  onChange={(e) => setForm({ ...form, correoCopia: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">Teléfono (+506)</label>
                <input
                  type="text"
                  placeholder="8888-8888"
                  value={form.telefono}
                  onChange={(e) => setForm({ ...form, telefono: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-mono"
                />
              </div>
            </div>
          </div>

          {/* Bloque 3: Domicilio Fiscal (CR) */}
          <div className="space-y-3">
            <div className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wide text-emerald-800 border-b border-emerald-100 pb-1.5">
              <MapPin className="h-3.5 w-3.5" /> 3. Domicilio Fiscal (Costa Rica)
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">Provincia</label>
                <select
                  value={form.provinciaCod}
                  onChange={(e) => handleProvinciaChange(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-xs"
                >
                  {Object.entries(PROVINCIAS_CR).map(([cod, p]) => (
                    <option key={cod} value={cod}>
                      {p.nombre}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">Cantón</label>
                <select
                  value={form.cantonCod}
                  onChange={(e) => handleCantonChange(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-xs"
                >
                  {Object.entries(cantonesObj).map(([cod, c]) => (
                    <option key={cod} value={cod}>
                      {c.nombre}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">Distrito</label>
                <select
                  value={form.distrito}
                  onChange={(e) => setForm({ ...form, distrito: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-xs"
                >
                  {distritosList.map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">Barrio</label>
                <input
                  type="text"
                  placeholder="Ej. Los Laureles"
                  value={form.barrio}
                  onChange={(e) => setForm({ ...form, barrio: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-xs"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">Otras Señas Exactas</label>
              <input
                type="text"
                placeholder="Ej. 200m norte de la Iglesia Católica, local #2"
                value={form.otrasSenas}
                onChange={(e) => setForm({ ...form, otrasSenas: e.target.value })}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs"
              />
            </div>
          </div>

          {/* Bloque 4: Condiciones Comerciales y Lista de Precios */}
          <div className="space-y-3">
            <div className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wide text-emerald-800 border-b border-emerald-100 pb-1.5">
              <Briefcase className="h-3.5 w-3.5" /> 4. Condición Comercial, Lista de Precios y Convenio
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">Lista de Precio Preferida</label>
                <select
                  value={form.listaPrecioPreferida}
                  onChange={(e) => setForm({ ...form, listaPrecioPreferida: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold"
                >
                  {(listasPrecios || [
                    { id: 'detalle', nombre: 'Detalle' },
                    { id: 'mayorista', nombre: 'Mayorista' },
                    { id: 'especial', nombre: 'Especial' },
                  ]).map((lp) => (
                    <option key={lp.id} value={lp.id}>
                      {lp.nombre}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">Condición de Venta (DGT)</label>
                <select
                  value={form.condicionVenta}
                  onChange={(e) => setForm({ ...form, condicionVenta: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs"
                >
                  {CONDICIONES_VENTA.map((cv) => (
                    <option key={cv.code} value={cv.code}>
                      {cv.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">Plazo Crédito (Días)</label>
                <input
                  type="number"
                  min={0}
                  max={180}
                  value={form.plazoCreditoDias}
                  onChange={(e) => setForm({ ...form, plazoCreditoDias: Number(e.target.value) || 0 })}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-mono"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">Convenio / Aseguradora</label>
                <select
                  value={form.convenio}
                  onChange={(e) => {
                    const found = CONVENIOS_PRESET.find((c) => c.nombre === e.target.value);
                    setForm({
                      ...form,
                      convenio: found ? found.nombre : 'Ninguno',
                      convenioDescuento: found ? found.pct : 0,
                    });
                  }}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs"
                >
                  {CONVENIOS_PRESET.map((c) => (
                    <option key={c.nombre} value={c.nombre}>
                      {c.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">
                  Seguimiento Farmacéutico / Crónico (Opcional)
                </label>
                <input
                  type="text"
                  placeholder="Ej. Diabetes Tipo 2 / Hipertensión"
                  value={form.diagnosticoCronico}
                  onChange={(e) => setForm({ ...form, diagnosticoCronico: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs"
                />
              </div>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-2 border-t border-slate-200 bg-slate-50 px-5 py-3.5">
          <button
            type="button"
            onClick={onClose}
            className="pn-btn-outline rounded-xl px-4 py-2 text-xs font-bold"
          >
            Cancelar
          </button>
          <button
            type="submit"
            className="pn-btn-primary inline-flex items-center gap-1.5 rounded-xl px-5 py-2 text-xs font-extrabold"
          >
            <Save className="h-4 w-4" /> {form.id ? 'Guardar Cambios' : 'Registrar Cliente'}
          </button>
        </div>
      </form>
    </div>
  );
}
