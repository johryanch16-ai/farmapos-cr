import React, { useState } from 'react';
import {
  ShieldCheck,
  KeyRound,
  Building2,
  Eye,
  EyeOff,
  Save,
  Upload,
  Hash,
  CheckCircle2,
  Plus,
  X,
  SlidersHorizontal,
  BellRing,
} from 'lucide-react';
import { usePosNuevo } from '../store/PosNuevoContext';
import {
  ACTIVIDADES_ECONOMICAS_COMUNES,
  TIPOS_DOCUMENTO_V44,
  TIPOS_IDENTIFICACION,
} from '../data/haciendaConstants';
import { buildConsecutivo20 } from '../services/haciendaV44Service';

export default function HaciendaConfigModule() {
  const { data, updateEmisorConfig, notify } = usePosNuevo();
  const [form, setForm] = useState(() => structuredClone(data.emisor));
  const [showSecrets, setShowSecrets] = useState(false);
  const [newActCode, setNewActCode] = useState('');

  const handleAddActividad = () => {
    const clean = newActCode.replace(/\D/g, '').slice(0, 6);
    if (clean.length !== 6) {
      notify('El código de actividad económica debe tener exactamente 6 dígitos.', 'warning');
      return;
    }
    if (!form.actividadesEconomicas.includes(clean)) {
      setForm({ ...form, actividadesEconomicas: [...form.actividadesEconomicas, clean] });
    }
    setNewActCode('');
  };

  const handleRemoveActividad = (code) => {
    setForm({
      ...form,
      actividadesEconomicas: form.actividadesEconomicas.filter((c) => c !== code),
    });
  };

  const handleUploadP12 = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.name.toLowerCase().endsWith('.p12')) {
      notify('Selecciona un archivo de llave criptográfica con extensión .p12', 'error');
      return;
    }
    setForm({
      ...form,
      certificadoNombre: file.name,
      certificadoCargado: true,
    });
    notify(`Llave criptográfica ${file.name} lista para firma XAdES-EPES v4.4.`, 'success');
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    updateEmisorConfig(form);
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {/* Parámetros Generales: Base de Costo, Listas en Compras y Alertas por Correo */}
      <div className="pn-card p-5 space-y-4">
        <div className="flex items-center gap-2.5 border-b border-slate-100 pb-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
            <SlidersHorizontal className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-sm font-bold text-slate-900">
              Parámetros Generales: Cálculo de Precios y Alertas Automáticas
            </h2>
            <p className="text-xs text-slate-500">
              Define la base de costo para márgenes en Compras y el umbral de alertas automáticas por correo.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
          <div className="md:col-span-4">
            <label className="block text-xs font-bold text-slate-600 mb-1.5">
              Base de costo para cálculo de precios
            </label>
            <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-slate-100 p-1">
              <button
                type="button"
                onClick={() => setForm({ ...form, baseCostoCalculo: 'promedio' })}
                className={`rounded-lg py-2 text-xs font-bold transition ${
                  (form.baseCostoCalculo || 'promedio') === 'promedio'
                    ? 'bg-emerald-600 text-white shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Costo promedio
              </button>
              <button
                type="button"
                onClick={() => setForm({ ...form, baseCostoCalculo: 'ultimo' })}
                className={`rounded-lg py-2 text-xs font-bold transition ${
                  form.baseCostoCalculo === 'ultimo'
                    ? 'bg-indigo-600 text-white shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Último costo
              </button>
            </div>
          </div>

          <div className="md:col-span-2">
            <label className="block text-xs font-bold text-slate-600 mb-1.5">Listas en Compras</label>
            <select
              value={form.nivelesPrecioActivos ?? 3}
              onChange={(e) => setForm({ ...form, nivelesPrecioActivos: Number(e.target.value) })}
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold"
            >
              <option value={2}>2 niveles</option>
              <option value={3}>3 niveles</option>
            </select>
          </div>

          <div className="md:col-span-2">
            <label className="block text-xs font-bold text-slate-600 mb-1.5 flex items-center gap-1">
              <BellRing className="h-3.5 w-3.5 text-amber-600" /> Umbral Alerta (%)
            </label>
            <input
              type="number"
              min={1}
              max={100}
              step={0.5}
              value={form.umbralAlertaVariacionPct ?? 5}
              onChange={(e) => setForm({ ...form, umbralAlertaVariacionPct: Number(e.target.value) || 5 })}
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-mono font-bold"
            />
          </div>

          <div className="md:col-span-4">
            <label className="block text-xs font-bold text-slate-600 mb-1.5">
              Correos destinatarios de alertas (separados por coma)
            </label>
            <input
              type="text"
              placeholder="compras@farmacia.com, gerencia@farmacia.com"
              value={form.correosAlertasCosto || ''}
              onChange={(e) => setForm({ ...form, correosAlertasCosto: e.target.value })}
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs"
            />
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Datos del Contribuyente */}
        <div className="lg:col-span-7 pn-card p-5 space-y-4">
          <div className="flex items-center gap-2.5 border-b border-slate-100 pb-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
              <Building2 className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-slate-900">Datos del Contribuyente (Emisor / TRIBU-CR v4.4)</h2>
              <p className="text-xs text-slate-500">
                Arquitectura Plug &amp; Play lista para conectar credenciales oficiales de Hacienda Costa Rica.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="sm:col-span-2">
              <label className="block text-xs font-bold text-slate-600 mb-1">Nombre / Razón Social</label>
              <input
                type="text"
                value={form.razonSocial}
                onChange={(e) => setForm({ ...form, razonSocial: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">Tipo de Identificación</label>
              <select
                value={form.tipoId}
                onChange={(e) => setForm({ ...form, tipoId: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
              >
                {TIPOS_IDENTIFICACION.map((t) => (
                  <option key={t.code} value={t.code}>
                    {t.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">Número de Identificación</label>
              <input
                type="text"
                value={form.identificacion}
                onChange={(e) => setForm({ ...form, identificacion: e.target.value.replace(/\D/g, '') })}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs font-mono"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">Nombre Comercial</label>
              <input
                type="text"
                value={form.nombreComercial}
                onChange={(e) => setForm({ ...form, nombreComercial: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">Correo de Notificaciones</label>
              <input
                type="email"
                value={form.correoNotificaciones}
                onChange={(e) => setForm({ ...form, correoNotificaciones: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
              />
            </div>
          </div>

          {/* Códigos de Actividad Económica (6 dígitos) */}
          <div className="space-y-2 pt-1">
            <label className="block text-xs font-bold text-slate-600">
              Código(s) de Actividad Económica (6 dígitos — Obligatorio v4.4)
            </label>
            <div className="flex flex-wrap gap-1.5">
              {(form.actividadesEconomicas || []).map((code) => (
                <span
                  key={code}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-50 border border-indigo-200 px-2.5 py-1 font-mono text-xs font-bold text-indigo-800"
                >
                  {code}
                  <button type="button" onClick={() => handleRemoveActividad(code)} className="hover:text-rose-600">
                    <X className="h-3.5 w-3.5" />
                  </button>
                </span>
              ))}
            </div>
            <div className="flex flex-wrap gap-2">
              <input
                type="text"
                maxLength={6}
                placeholder="Ej: 477201"
                value={newActCode}
                onChange={(e) => setNewActCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                className="w-32 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-mono"
              />
              <button
                type="button"
                onClick={handleAddActividad}
                className="inline-flex items-center gap-1 rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50"
              >
                <Plus className="h-3.5 w-3.5" /> Agregar
              </button>
              <select
                onChange={(e) => {
                  if (e.target.value && !form.actividadesEconomicas.includes(e.target.value)) {
                    setForm({ ...form, actividadesEconomicas: [...form.actividadesEconomicas, e.target.value] });
                  }
                  e.target.value = '';
                }}
                className="rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs text-slate-600"
              >
                <option value="">+ Elegir actividad común...</option>
                {ACTIVIDADES_ECONOMICAS_COMUNES.map((a) => (
                  <option key={a.code} value={a.code}>
                    {a.code} — {a.name}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {/* Credenciales, Llave Criptográfica .p12 y Entorno */}
        <div className="lg:col-span-5 pn-card p-5 space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
                <KeyRound className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-sm font-bold text-slate-900">Firma Digital y API ATV / TRIBU-CR</h2>
                <p className="text-xs text-slate-500">Campos protegidos para despliegue real</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setShowSecrets((v) => !v)}
              className="rounded-lg border border-slate-200 p-1.5 text-slate-500 hover:bg-slate-100"
              title="Mostrar/ocultar credenciales"
            >
              {showSecrets ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>

          {/* Entorno Selector */}
          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1.5">Entorno de Conexión Hacienda</label>
            <div className="grid grid-cols-2 gap-2 rounded-xl bg-slate-100 p-1">
              <button
                type="button"
                onClick={() => setForm({ ...form, entorno: 'sandbox' })}
                className={`rounded-lg py-2 text-xs font-bold transition ${
                  form.entorno === 'sandbox' ? 'bg-amber-500 text-white shadow-sm' : 'text-slate-600'
                }`}
              >
                Pruebas / Sandbox
              </button>
              <button
                type="button"
                onClick={() => setForm({ ...form, entorno: 'produccion' })}
                className={`rounded-lg py-2 text-xs font-bold transition ${
                  form.entorno === 'produccion' ? 'bg-emerald-600 text-white shadow-sm' : 'text-slate-600'
                }`}
              >
                Producción (Real)
              </button>
            </div>
          </div>

          {/* Llave Criptográfica .p12 */}
          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1">Llave Criptográfica (.p12)</label>
            <label className="flex items-center justify-between rounded-xl border border-dashed border-slate-300 bg-slate-50 px-3.5 py-2.5 cursor-pointer hover:border-indigo-400">
              <div className="flex items-center gap-2 text-xs">
                {form.certificadoCargado ? (
                  <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                ) : (
                  <Upload className="h-4 w-4 text-slate-400" />
                )}
                <span className="font-semibold text-slate-700">
                  {form.certificadoNombre || 'Subir archivo certificado .p12'}
                </span>
              </div>
              <span className="rounded-lg bg-white border border-slate-200 px-2 py-0.5 text-[10px] font-bold text-slate-600">
                Examinar
              </span>
              <input type="file" accept=".p12" onChange={handleUploadP12} className="hidden" />
            </label>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">PIN Certificado (4 dígitos)</label>
              <input
                type={showSecrets ? 'text' : 'password'}
                maxLength={4}
                value={form.pinCertificado}
                onChange={(e) => setForm({ ...form, pinCertificado: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">Contraseña API</label>
              <input
                type={showSecrets ? 'text' : 'password'}
                value={form.passwordApi}
                onChange={(e) => setForm({ ...form, passwordApi: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs font-mono"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1">Usuario API (ATV / TRIBU-CR)</label>
            <input
              type="text"
              value={form.usuarioApi}
              onChange={(e) => setForm({ ...form, usuarioApi: e.target.value })}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs font-mono"
            />
          </div>
        </div>
      </div>

      {/* Sucursales, Terminales y Consecutivos de 20 dígitos */}
      <div className="pn-card p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-100 text-slate-700">
              <Hash className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                Sucursal, Terminal y Consecutivos Independientes (20 dígitos)
              </h3>
              <p className="text-xs text-slate-500">Formato oficial: Sucursal (3) + Terminal (5) + Tipo (2) + Número (10)</p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="flex items-center gap-1.5">
              <label className="text-xs font-bold text-slate-600">Sucursal:</label>
              <input
                type="text"
                maxLength={3}
                value={form.sucursal}
                onChange={(e) => setForm({ ...form, sucursal: e.target.value.replace(/\D/g, '').slice(0, 3) })}
                className="w-16 rounded-lg border border-slate-200 px-2 py-1 text-center font-mono text-xs font-bold"
              />
            </div>
            <div className="flex items-center gap-1.5">
              <label className="text-xs font-bold text-slate-600">Terminal:</label>
              <input
                type="text"
                maxLength={5}
                value={form.terminal}
                onChange={(e) => setForm({ ...form, terminal: e.target.value.replace(/\D/g, '').slice(0, 5) })}
                className="w-20 rounded-lg border border-slate-200 px-2 py-1 text-center font-mono text-xs font-bold"
              />
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {TIPOS_DOCUMENTO_V44.map((docType) => {
            const currentVal = form.consecutivos?.[docType.code] ?? 0;
            const preview20 = buildConsecutivo20(form.sucursal, form.terminal, docType.code, Number(currentVal) + 1);
            return (
              <div key={docType.code} className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="rounded bg-slate-900 px-1.5 py-0.5 font-mono text-[10px] font-bold text-white">
                    {docType.code}
                  </span>
                  <span className="text-[10px] uppercase font-bold text-slate-400">{docType.short}</span>
                </div>
                <div className="text-xs font-bold text-slate-800 leading-tight min-h-[32px]">{docType.name}</div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] text-slate-500">Último #:</span>
                  <input
                    type="number"
                    min={0}
                    value={currentVal}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        consecutivos: { ...form.consecutivos, [docType.code]: Number(e.target.value) || 0 },
                      })
                    }
                    className="w-24 rounded-lg border border-slate-300 bg-white px-2 py-1 text-right font-mono text-xs font-bold"
                  />
                </div>
                <div className="rounded bg-white border border-slate-200 px-2 py-1 font-mono text-[10px] text-emerald-700 truncate">
                  Sig: {preview20}
                </div>
              </div>
            );
          })}
        </div>

        <div className="flex justify-end pt-2">
          <button
            type="submit"
            className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-5 py-2.5 text-xs font-bold text-white hover:bg-emerald-700 shadow-sm"
          >
            <Save className="h-4 w-4" /> Guardar Configuración Tributaria v4.4
          </button>
        </div>
      </div>
    </form>
  );
}
