import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import {
  createSeedState,
  createZeroedState,
  DEFAULT_CATEGORIAS,
  DEFAULT_CLIENTES,
  DEFAULT_LISTAS_PRECIOS,
} from '../data/seedData';
import {
  buildClave50,
  buildConsecutivo20,
  buildHaciendaResponseXml,
  buildMensajeReceptorXml,
  buildSignedXmlV44,
} from '../services/haciendaV44Service';
import {
  clearOfflineQueue,
  enqueueOfflineOperation,
  getOfflineQueue,
  removeOfflineItem,
} from '../services/offlineDb';
import { getTarifaRateByCode } from '../data/haciendaConstants';

const STORAGE_KEY = 'pos_nuevo_sandbox_v44_state';
const BACKUP_PRODUCTS_KEY = 'pos_nuevo_sandbox_v44_productos_backup';

const PosNuevoContext = createContext(null);

function loadPersistedState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createSeedState();
    const parsed = JSON.parse(raw);
    if (!parsed || !parsed.emisor || !Array.isArray(parsed.productos)) {
      return createSeedState();
    }
    return {
      ...parsed,
      emisor: {
        baseCostoCalculo: 'promedio',
        nivelesPrecioActivos: 3,
        ...parsed.emisor,
      },
      productos: parsed.productos.map((p) => ({
        ...p,
        costoPromedio: p.costoPromedio !== undefined ? Number(p.costoPromedio) : Number(p.costoActual) || 0,
        ultimoCosto: p.ultimoCosto !== undefined ? Number(p.ultimoCosto) : Number(p.costoActual) || 0,
        alertaStockMinimo: p.alertaStockMinimo !== undefined ? Number(p.alertaStockMinimo) : 15,
      })),
      categorias: Array.isArray(parsed.categorias) ? parsed.categorias : [...DEFAULT_CATEGORIAS],
      clientes: Array.isArray(parsed.clientes)
        ? parsed.clientes.map((c) => ({
            ...c,
            activo: c.activo !== false,
            registradoHacienda:
              c.registradoHacienda !== undefined
                ? Boolean(c.registradoHacienda)
                : Boolean(c.actividadEconomica && c.actividadEconomica !== '000000'),
          }))
        : structuredClone(DEFAULT_CLIENTES),
      listasPrecios: Array.isArray(parsed.listasPrecios)
        ? parsed.listasPrecios
        : structuredClone(DEFAULT_LISTAS_PRECIOS),
      compras: Array.isArray(parsed.compras) ? parsed.compras : [],
      ordenesCompraLocales: Array.isArray(parsed.ordenesCompraLocales) ? parsed.ordenesCompraLocales : [],
      ajustesInventario: Array.isArray(parsed.ajustesInventario) ? parsed.ajustesInventario : [],
      tomasFisicas: Array.isArray(parsed.tomasFisicas) ? parsed.tomasFisicas : [],
      kardex: Array.isArray(parsed.kardex) ? parsed.kardex : [],
      bitacoraCostos: Array.isArray(parsed.bitacoraCostos) ? parsed.bitacoraCostos : [],
      bitacoraPrecios: Array.isArray(parsed.bitacoraPrecios) ? parsed.bitacoraPrecios : [],
    };
  } catch {
    return createSeedState();
  }
}

export function PosNuevoProvider({ children }) {
  const [data, setData] = useState(loadPersistedState);
  const [isOfflineMode, setIsOfflineMode] = useState(() => !navigator.onLine);
  const [offlineQueue, setOfflineQueue] = useState([]);
  const [toast, setToast] = useState(null);
  const [hasProductsBackup, setHasProductsBackup] = useState(() => {
    try {
      return Boolean(localStorage.getItem(BACKUP_PRODUCTS_KEY));
    } catch {
      return false;
    }
  });

  const notify = useCallback((message, type = 'success') => {
    setToast({ id: Date.now(), message, type });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 4200);
    return () => clearTimeout(t);
  }, [toast]);

  // Persist isolated sandbox state
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    } catch (err) {
      console.error('Error guardando Sandbox POS Nuevo:', err);
    }
  }, [data]);

  // Load IndexedDB offline queue on mount
  useEffect(() => {
    getOfflineQueue().then(setOfflineQueue);
  }, []);

  // Browser online/offline listeners for Mobile Contingency
  useEffect(() => {
    const handleOffline = () => {
      setIsOfflineMode(true);
      notify('Conexión perdida: Activado Modo Contingencia Móvil (caché local).', 'warning');
    };
    const handleOnline = () => {
      setIsOfflineMode(false);
      notify('Conexión recuperada. Puedes sincronizar las operaciones en caché.', 'info');
    };
    window.addEventListener('offline', handleOffline);
    window.addEventListener('online', handleOnline);
    return () => {
      window.removeEventListener('offline', handleOffline);
      window.removeEventListener('online', handleOnline);
    };
  }, [notify]);

  // Helper: Trigger automatic email alert when cost/price variation exceeds threshold
  const logEmailAlert = useCallback((prevAlerts, { tipo, destinatarios, asunto, resumen }) => {
    return [
      {
        id: `MAIL-${Date.now().toString().slice(-5)}`,
        tipo,
        fecha: new Date().toISOString(),
        destinatarios,
        asunto,
        resumen,
        estado: 'enviado_simulado',
      },
      ...prevAlerts,
    ];
  }, []);

  // 1. Reset all data to ZERO (optionally clearing demo products completely)
  const resetAllToZero = useCallback(
    async (clearCatalog = true) => {
      await clearOfflineQueue();
      setOfflineQueue([]);
      setData((prev) => createZeroedState(prev, clearCatalog));
      notify(
        clearCatalog
          ? 'Catálogo vaciado y datos reiniciados en CERO. Listo para ingresar productos manualmente.'
          : 'Datos de prueba reiniciados en CERO (precios, costos, stock, consecutivos y ventas).',
        'warning'
      );
    },
    [notify]
  );

  // Clear only products catalog to start entering manually
  const clearProductsCatalog = useCallback(() => {
    setData((prev) => ({ ...prev, productos: [] }));
    notify('Catálogo de productos eliminado. Ya puedes ingresar tus artículos manualmente.', 'warning');
  }, [notify]);

  const deleteProduct = useCallback(
    (productId) => {
      setData((prev) => ({
        ...prev,
        productos: prev.productos.filter((p) => p.id !== productId),
      }));
      notify('Producto eliminado del catálogo.', 'info');
    },
    [notify]
  );

  // Poner únicamente precios y existencias (stock) en 0 conservando ID, nombre y metadatos (+ Backup)
  const resetPreciosYStockCeroWithBackup = useCallback(() => {
    setData((prev) => {
      const snapshot = {
        createdAt: new Date().toISOString(),
        totalProductos: prev.productos.length,
        productos: prev.productos,
      };
      try {
        localStorage.setItem(BACKUP_PRODUCTS_KEY, JSON.stringify(snapshot));
        setHasProductsBackup(true);
      } catch (err) {
        console.warn('No se pudo guardar backup en localStorage:', err);
      }
      try {
        const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 16);
        const blob = new Blob([JSON.stringify(snapshot, null, 2)], { type: 'application/json;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `backup_precios_stock_pos_nuevo_${stamp}.json`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
      } catch (err) {
        console.warn('No se pudo descargar backup:', err);
      }

      const updatedProducts = prev.productos.map((p) => ({
        ...p,
        costoAnterior: 0,
        costoActual: 0,
        precioCompetencia: 0,
        precios: { detalle: 0, mayorista: 0, especial: 0 },
        stockSucursal: 0,
        stockBodega: 0,
        ventas90Dias: 0,
      }));
      return { ...prev, productos: updatedProducts };
    });

    notify('Backup descargado y guardado. Precios y existencias puestos en 0 conservando tus productos.', 'warning');
  }, [notify]);

  // Limpiar datos operativos de productos conservando únicamente id y descripcion (+ Backup automático JSON y localStorage)
  const resetProductsKeepNamesOnlyWithBackup = useCallback(() => {
    setData((prev) => {
      const snapshot = {
        createdAt: new Date().toISOString(),
        totalProductos: prev.productos.length,
        productos: prev.productos,
      };
      try {
        localStorage.setItem(BACKUP_PRODUCTS_KEY, JSON.stringify(snapshot));
        setHasProductsBackup(true);
      } catch (err) {
        console.warn('No se pudo guardar backup en localStorage:', err);
      }

      // Descargar copia de respaldo JSON automáticamente
      try {
        const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 16);
        const blob = new Blob([JSON.stringify(snapshot, null, 2)], { type: 'application/json;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `backup_productos_pos_nuevo_${stamp}.json`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
      } catch (err) {
        console.warn('No se pudo descargar archivo de backup:', err);
      }

      const cleanedProducts = prev.productos.map((p) => ({
        id: p.id,
        descripcion: p.descripcion,
        codigo: '',
        categoria: '',
        cabys: '',
        unidad: '',
        impuestoCodigo: '',
        tarifaIvaCodigo: '',
        tarifaIva: 0,
        costoAnterior: 0,
        costoActual: 0,
        precioCompetencia: 0,
        precios: { detalle: 0, mayorista: 0, especial: 0 },
        descuentoMaxAutorizado: 0,
        margenMinimoPct: 0,
        stockSucursal: 0,
        stockBodega: 0,
        alertaStockMinimo: 0,
        ventas90Dias: 0,
        exoneracion: {
          activa: false,
          tipoDocumento: '',
          numeroDocumento: '',
          institucion: '',
          fecha: '',
          porcentaje: 0,
        },
        historialCostos: [],
      }));

      return { ...prev, productos: cleanedProducts };
    });

    notify('Backup descargado y guardado. Productos limpiados conservando únicamente ID y Nombre.', 'warning');
  }, [notify]);

  // Restaurar catálogo desde el último respaldo local
  const restoreProductsBackup = useCallback(() => {
    try {
      const raw = localStorage.getItem(BACKUP_PRODUCTS_KEY);
      if (!raw) {
        notify('No se encontró un respaldo guardado.', 'warning');
        return;
      }
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed?.productos)) {
        setData((prev) => ({ ...prev, productos: parsed.productos }));
        notify(`Backup restaurado (${parsed.productos.length} productos recuperados).`, 'success');
      }
    } catch {
      notify('Error al leer el respaldo guardado.', 'error');
    }
  }, [notify]);

  // Restore demo seed data
  const restoreDemoData = useCallback(async () => {
    await clearOfflineQueue();
    setOfflineQueue([]);
    setData(createSeedState());
    notify('Datos de demostración restaurados correctamente.', 'success');
  }, [notify]);

  // 2. Bulk import products from Excel/CSV (LISTA.xlsx)
  const importProductsBulk = useCallback(
    (importedList, replaceExisting = false) => {
      setData((prev) => {
        const nextProducts = replaceExisting ? [] : [...prev.productos];
        importedList.forEach((item, idx) => {
          const existingIdx = nextProducts.findIndex(
            (p) => p.codigo.toLowerCase() === String(item.codigo || '').toLowerCase()
          );
          const tarifaCode = item.tarifaIvaCodigo || '03';
          const tarifaRate = item.tarifaIva !== undefined ? Number(item.tarifaIva) : getTarifaRateByCode(tarifaCode);
          const normalized = {
            id: existingIdx >= 0 ? nextProducts[existingIdx].id : `PN-IMP-${Date.now()}-${idx}`,
            codigo: String(item.codigo || `SKU-${idx + 1}`).trim(),
            descripcion: String(item.descripcion || 'Producto sin descripción').trim(),
            categoria: String(item.categoria || 'General').trim(),
            cabys: String(item.cabys || '3526000010100').replace(/\D/g, '').padEnd(13, '0').slice(0, 13),
            unidad: item.unidad || 'Unid',
            impuestoCodigo: item.impuestoCodigo || '01',
            tarifaIvaCodigo: tarifaCode,
            tarifaIva: tarifaRate,
            costoAnterior: existingIdx >= 0 ? nextProducts[existingIdx].costoActual : Number(item.costoActual) || 0,
            costoActual: Number(item.costoActual) || 0,
            precioCompetencia: Number(item.precioCompetencia) || 0,
            precios: {
              detalle: Number(item.precioDetalle) || 0,
              mayorista: Number(item.precioMayorista) || Math.round((Number(item.precioDetalle) || 0) * 0.88),
              especial: Number(item.precioEspecial) || Math.round((Number(item.precioDetalle) || 0) * 0.93),
            },
            descuentoMaxAutorizado: Number(item.descuentoMaxAutorizado) || 10,
            margenMinimoPct: Number(item.margenMinimoPct) || prev.emisor.margenMinimoGlobalPct || 18,
            stockSucursal: Number(item.stockSucursal) || 0,
            stockBodega: Number(item.stockBodega) || 0,
            alertaStockMinimo:
              item.alertaStockMinimo !== undefined && item.alertaStockMinimo !== ''
                ? Math.max(0, Number(item.alertaStockMinimo) || 0)
                : existingIdx >= 0
                ? nextProducts[existingIdx].alertaStockMinimo ?? 15
                : 15,
            ventas90Dias: Number(item.ventas90Dias) || 0,
            exoneracion: { activa: false, tipoDocumento: '04', numeroDocumento: '', institucion: '', fecha: '', porcentaje: 0 },
            historialCostos:
              existingIdx >= 0
                ? [
                    ...nextProducts[existingIdx].historialCostos,
                    { fecha: new Date().toISOString().slice(0, 10), costo: Number(item.costoActual) || 0, proveedor: 'Importación Excel' },
                  ]
                : [{ fecha: new Date().toISOString().slice(0, 10), costo: Number(item.costoActual) || 0, proveedor: 'Importación Excel' }],
          };
          if (existingIdx >= 0) {
            nextProducts[existingIdx] = normalized;
          } else {
            nextProducts.push(normalized);
          }
        });
        return { ...prev, productos: nextProducts };
      });
      notify(`Se importaron ${importedList.length} productos al entorno de pruebas.`, 'success');
    },
    [notify]
  );

  // 3. Upsert single product (Catalog v4.4)
  const upsertProduct = useCallback(
    (product) => {
      setData((prev) => {
        const exists = prev.productos.some((p) => p.id === product.id);
        const productos = exists
          ? prev.productos.map((p) => (p.id === product.id ? product : p))
          : [{ ...product, id: product.id || `PN-${Date.now()}` }, ...prev.productos];
        return { ...prev, productos };
      });
      notify('Producto guardado en el catálogo v4.4.', 'success');
    },
    [notify]
  );

  // 4. Update cost, competitor price, price lists & check >X% email alert
  const updateProductPricingAndCost = useCallback(
    (productId, updates) => {
      let triggeredAlertText = null;
      setData((prev) => {
        const umbral = Number(prev.emisor.umbralAlertaVariacionPct) || 5;
        let nextAlerts = prev.alertasCorreo;
        let nextBitacoraCostos = [...(prev.bitacoraCostos || [])];
        let nextBitacoraPrecios = [...(prev.bitacoraPrecios || [])];
        const nowIso = new Date().toISOString();

        const productos = prev.productos.map((p) => {
          if (p.id !== productId) return p;

          const newCosto = updates.costoActual !== undefined ? Number(updates.costoActual) : p.costoActual;
          const newDetalle = updates.precios?.detalle !== undefined ? Number(updates.precios.detalle) : p.precios.detalle;
          const newMayorista = updates.precios?.mayorista !== undefined ? Number(updates.precios.mayorista) : p.precios.mayorista;
          const newEspecial = updates.precios?.especial !== undefined ? Number(updates.precios.especial) : p.precios.especial;

          const costoVarPct = p.costoActual > 0 ? ((newCosto - p.costoActual) / p.costoActual) * 100 : 0;
          const precioVarPct = p.precios.detalle > 0 ? ((newDetalle - p.precios.detalle) / p.precios.detalle) * 100 : 0;

          if (newCosto !== p.costoActual) {
            nextBitacoraCostos.unshift({
              id: `BC-${Date.now()}-${Math.floor(Math.random() * 999)}`,
              fecha: nowIso,
              productId: p.id,
              codigo: p.codigo,
              producto: p.descripcion,
              valorAnterior: p.costoActual,
              valorNuevo: newCosto,
              diferencia: newCosto - p.costoActual,
              variacionPct: costoVarPct,
              usuario: updates.usuario || 'Administración',
              origen: updates.proveedorNota || 'Monitor de Costos',
            });
          }

          [
            { key: 'Detalle', oldV: p.precios.detalle, newV: newDetalle },
            { key: 'Mayorista', oldV: p.precios.mayorista, newV: newMayorista },
            { key: 'Especial', oldV: p.precios.especial, newV: newEspecial },
          ].forEach((entry) => {
            if (entry.newV !== entry.oldV) {
              const vPct = entry.oldV > 0 ? ((entry.newV - entry.oldV) / entry.oldV) * 100 : 0;
              nextBitacoraPrecios.unshift({
                id: `BP-${Date.now()}-${Math.floor(Math.random() * 999)}`,
                fecha: nowIso,
                productId: p.id,
                codigo: p.codigo,
                producto: p.descripcion,
                lista: entry.key,
                valorAnterior: entry.oldV,
                valorNuevo: entry.newV,
                diferencia: entry.newV - entry.oldV,
                variacionPct: vPct,
                usuario: updates.usuario || 'Administración',
                origen: `Monitor (${entry.key})`,
              });
            }
          });

          if (Math.abs(costoVarPct) >= umbral || Math.abs(precioVarPct) >= umbral) {
            const detalles = [];
            if (Math.abs(costoVarPct) >= umbral) {
              detalles.push(`Costo varió ${costoVarPct.toFixed(1)}% (de ₡${p.costoActual} a ₡${newCosto})`);
            }
            if (Math.abs(precioVarPct) >= umbral) {
              detalles.push(`Precio Detalle varió ${precioVarPct.toFixed(1)}% (de ₡${p.precios.detalle} a ₡${newDetalle})`);
            }
            triggeredAlertText = `${p.descripcion}: ${detalles.join(' | ')}`;
            nextAlerts = logEmailAlert(nextAlerts, {
              tipo: 'alerta_costo',
              destinatarios: prev.emisor.correosAlertasCosto,
              asunto: `⚠️ Alerta Automática (> ${umbral}%) — ${p.codigo} ${p.descripcion}`,
              resumen: triggeredAlertText,
            });
          }

          const costoChanged = newCosto !== p.costoActual;
          const historialCostos = costoChanged
            ? [
                ...p.historialCostos,
                {
                  fecha: nowIso.slice(0, 10),
                  costo: newCosto,
                  proveedor: updates.proveedorNota || 'Actualización Manual',
                },
              ]
            : p.historialCostos;

          return {
            ...p,
            costoAnterior: costoChanged ? p.costoActual : p.costoAnterior,
            costoActual: newCosto,
            ultimoCosto: costoChanged ? newCosto : p.ultimoCosto ?? newCosto,
            costoPromedio: costoChanged ? Math.round(((p.costoPromedio || p.costoActual || newCosto) + newCosto) / 2) : p.costoPromedio ?? newCosto,
            precioCompetencia: updates.precioCompetencia !== undefined ? Number(updates.precioCompetencia) : p.precioCompetencia,
            precios: { ...p.precios, ...(updates.precios || {}) },
            descuentoMaxAutorizado:
              updates.descuentoMaxAutorizado !== undefined ? Number(updates.descuentoMaxAutorizado) : p.descuentoMaxAutorizado,
            margenMinimoPct: updates.margenMinimoPct !== undefined ? Number(updates.margenMinimoPct) : p.margenMinimoPct,
            historialCostos,
          };
        });

        return {
          ...prev,
          productos,
          alertasCorreo: nextAlerts,
          bitacoraCostos: nextBitacoraCostos,
          bitacoraPrecios: nextBitacoraPrecios,
        };
      });

      if (triggeredAlertText) {
        notify(`Actualizado + Correo de alerta enviado (> umbral): ${triggeredAlertText}`, 'warning');
      } else {
        notify('Costos y listas de precios actualizados.', 'success');
      }
    },
    [logEmailAlert, notify]
  );

  // 5. Create Preventa (Mobile / Counter queue)
  const createPreventa = useCallback(
    async (preventaPayload) => {
      const nueva = {
        id: `PREV-${Date.now().toString().slice(-4)}`,
        creadaEn: new Date().toISOString(),
        estado: 'pendiente',
        ...preventaPayload,
      };
      if (isOfflineMode) {
        const queued = await enqueueOfflineOperation({ type: 'PREVENTA', payload: nueva });
        setOfflineQueue((q) => [...q, queued]);
        notify(`Sin conexión: Preventa ${nueva.id} guardada en caché local.`, 'warning');
      }
      setData((prev) => ({ ...prev, preventas: [nueva, ...prev.preventas] }));
      if (!isOfflineMode) {
        notify(`Preventa ${nueva.id} enviada a la cola de caja.`, 'success');
      }
      return nueva;
    },
    [isOfflineMode, notify]
  );

  const updatePreventaStatus = useCallback((preventaId, estado) => {
    setData((prev) => ({
      ...prev,
      preventas: prev.preventas.map((pr) => (pr.id === preventaId ? { ...pr, estado } : pr)),
    }));
  }, []);

  // 6. Emit Electronic Document v4.4 (TE 04 / FE 01) — supports Online & Mobile Offline Contingency + Express/Mensajero + Kardex
  const emitirComprobante = useCallback(
    async ({ tipoDocumento, receptor, medioPago, listaPrecio, items, preventaId, esExpress = false, vendedor = 'Cajero Principal', mensajero = '' }) => {
      let createdDoc = null;
      setData((prev) => {
        const nextNum = (Number(prev.emisor.consecutivos[tipoDocumento]) || 0) + 1;
        const consecutivo = buildConsecutivo20(prev.emisor.sucursal, prev.emisor.terminal, tipoDocumento, nextNum);
        const situacion = isOfflineMode ? '3' : '1';
        const clave = buildClave50({
          cedula: prev.emisor.identificacion,
          consecutivo20: consecutivo,
          situacion,
        });

        const subtotalBruto = items.reduce((a, i) => a + i.subtotalBruto, 0);
        const totalDescuentos = items.reduce((a, i) => a + i.descuentoMonto, 0);
        const subtotalNeto = items.reduce((a, i) => a + i.subtotalNeto, 0);
        const totalImpuesto = items.reduce((a, i) => a + i.impuestoMonto, 0);
        const total = items.reduce((a, i) => a + i.totalLinea, 0);

        createdDoc = {
          id: `DOC-${Date.now().toString().slice(-5)}`,
          tipoDocumento,
          consecutivo,
          clave,
          fecha: new Date().toISOString(),
          emisorNombre: prev.emisor.nombreComercial,
          receptor: tipoDocumento === '01' ? receptor : null,
          medioPago,
          listaPrecio,
          esExpress: Boolean(esExpress),
          vendedor: vendedor || 'Cajero Principal',
          mensajero: esExpress ? mensajero || '' : '',
          items,
          subtotalBruto,
          totalDescuentos,
          subtotalNeto,
          totalImpuesto,
          total,
          estadoHacienda: isOfflineMode ? 'pendiente' : 'aceptado',
          mensajeHacienda: isOfflineMode
            ? 'Almacenado en contingencia móvil (Situación 3: Sin Internet). Pendiente de envío a Hacienda.'
            : `Aceptado en entorno ${prev.emisor.entorno.toUpperCase()} v4.4 (Simulación).`,
          anuladoPorNC: null,
          origenOffline: isOfflineMode,
        };

        const nextKardex = [...(prev.kardex || [])];
        // Deduct stock & increment sales volume + log Kardex
        const productos = prev.productos.map((p) => {
          const sold = items.find((it) => it.id === p.id);
          if (!sold) return p;
          const nuevoStock = Math.max(0, Number(p.stockSucursal) - Number(sold.cantidad));
          nextKardex.unshift({
            id: `KDX-${Date.now()}-${Math.floor(Math.random() * 999)}`,
            fecha: createdDoc.fecha,
            tipo: 'VENTA',
            documento: consecutivo,
            bodega: 'Sucursal',
            productId: p.id,
            codigo: p.codigo,
            producto: p.descripcion,
            cantidad: -Number(sold.cantidad),
            costoUnitario: Number(p.costoActual) || 0,
            costoTotal: (Number(p.costoActual) || 0) * Number(sold.cantidad),
            saldoResultante: nuevoStock,
            usuario: vendedor || 'Cajero Principal',
          });
          return {
            ...p,
            stockSucursal: nuevoStock,
            ventas90Dias: Number(p.ventas90Dias) + Number(sold.cantidad),
          };
        });

        const preventas = preventaId
          ? prev.preventas.map((pr) => (pr.id === preventaId ? { ...pr, estado: 'facturada' } : pr))
          : prev.preventas;

        // Auto-guardar o actualizar cliente si viene con nombre y cédula
        let nextClientes = prev.clientes || [];
        if (receptor && receptor.numeroId?.trim() && receptor.nombre?.trim()) {
          const cleanId = receptor.numeroId.trim();
          const idx = nextClientes.findIndex((c) => c.numeroId === cleanId);
          const clienteRecord = {
            id: idx >= 0 ? nextClientes[idx].id : `CLI-${Date.now().toString().slice(-5)}`,
            tipoId: receptor.tipoId || '01',
            numeroId: cleanId,
            nombre: receptor.nombre.trim(),
            correo: (receptor.correo || '').trim(),
            actividadEconomica: (receptor.actividadEconomica || '477201').trim(),
            telefono: (receptor.telefono || '').trim(),
            listaPrecioPreferida: listaPrecio || 'detalle',
          };
          nextClientes =
            idx >= 0
              ? nextClientes.map((c, i) => (i === idx ? clienteRecord : c))
              : [clienteRecord, ...nextClientes];
        }

        return {
          ...prev,
          productos,
          clientes: nextClientes,
          preventas,
          kardex: nextKardex,
          ventas: [createdDoc, ...prev.ventas],
          emisor: {
            ...prev.emisor,
            consecutivos: { ...prev.emisor.consecutivos, [tipoDocumento]: nextNum },
          },
        };
      });

      if (isOfflineMode && createdDoc) {
        const queued = await enqueueOfflineOperation({ type: 'COMPROBANTE', payload: createdDoc });
        setOfflineQueue((q) => [...q, queued]);
        notify(`Contingencia Móvil: Comprobante ${createdDoc.consecutivo} guardado offline.`, 'warning');
      } else if (createdDoc) {
        notify(`Comprobante ${createdDoc.consecutivo} emitido y aceptado (v4.4).`, 'success');
      }

      return createdDoc;
    },
    [isOfflineMode, notify]
  );

  // Sync offline queue to Hacienda (simulated)
  const syncOfflineQueue = useCallback(async () => {
    if (isOfflineMode) {
      notify('Desactiva el Modo Contingencia o recupera internet antes de sincronizar.', 'warning');
      return;
    }
    const items = await getOfflineQueue();
    if (items.length === 0) {
      notify('No hay operaciones pendientes en caché local.', 'info');
      return;
    }
    const docIds = items.filter((i) => i.type === 'COMPROBANTE').map((i) => i.payload?.id);
    setData((prev) => ({
      ...prev,
      ventas: prev.ventas.map((v) =>
        docIds.includes(v.id)
          ? {
              ...v,
              estadoHacienda: 'aceptado',
              mensajeHacienda: 'Sincronizado desde Contingencia Móvil y aceptado por Hacienda v4.4.',
            }
          : v
      ),
    }));
    for (const item of items) {
      await removeOfflineItem(item.queueId);
    }
    setOfflineQueue([]);
    notify(`Sincronización completada: ${items.length} operación(es) enviadas correctamente.`, 'success');
  }, [isOfflineMode, notify]);

  // 7. Anular factura con Nota de Crédito Electrónica (03)
  const anularConNotaCredito = useCallback(
    (docId, razon = 'Anulación total de comprobante electrónico') => {
      setData((prev) => {
        const original = prev.ventas.find((v) => v.id === docId);
        if (!original || original.anuladoPorNC) return prev;

        const nextNcNum = (Number(prev.emisor.consecutivos['03']) || 0) + 1;
        const consecutivo = buildConsecutivo20(prev.emisor.sucursal, prev.emisor.terminal, '03', nextNcNum);
        const clave = buildClave50({ cedula: prev.emisor.identificacion, consecutivo20: consecutivo, situacion: '1' });

        const ncDoc = {
          ...original,
          id: `NC-${Date.now().toString().slice(-5)}`,
          tipoDocumento: '03',
          consecutivo,
          clave,
          fecha: new Date().toISOString(),
          estadoHacienda: 'aceptado',
          mensajeHacienda: 'Nota de Crédito Electrónica (03) aceptada por Hacienda v4.4.',
          anuladoPorNC: null,
          referencia: {
            tipoDoc: original.tipoDocumento,
            clave: original.clave,
            fecha: original.fecha,
            codigo: '01',
            razon,
          },
        };

        // Restore stock
        const productos = prev.productos.map((p) => {
          const item = (original.items || []).find((i) => i.id === p.id);
          if (!item) return p;
          return { ...p, stockSucursal: Number(p.stockSucursal) + Number(item.cantidad) };
        });

        return {
          ...prev,
          productos,
          ventas: [
            ncDoc,
            ...prev.ventas.map((v) => (v.id === docId ? { ...v, anuladoPorNC: consecutivo } : v)),
          ],
          emisor: {
            ...prev.emisor,
            consecutivos: { ...prev.emisor.consecutivos, '03': nextNcNum },
          },
        };
      });
      notify('Nota de Crédito Electrónica (03) generada y stock restaurado.', 'success');
    },
    [notify]
  );

  // 8. Cash Register Close (Arqueo diario + automated email)
  const registrarCierreCaja = useCallback(
    (cierrePayload) => {
      const nuevoCierre = {
        id: `CIE-${Date.now().toString().slice(-5)}`,
        fecha: new Date().toISOString(),
        ...cierrePayload,
      };
      setData((prev) => ({
        ...prev,
        cierresCaja: [nuevoCierre, ...prev.cierresCaja],
        alertasCorreo: logEmailAlert(prev.alertasCorreo, {
          tipo: 'cierre_caja',
          destinatarios: cierrePayload.destinatarios?.join(', ') || prev.emisor.correosCierreCaja,
          asunto: `📊 Cierre de Caja ${nuevoCierre.id} — ${prev.emisor.nombreComercial}`,
          resumen: `Esperado: ₡${cierrePayload.totalEsperado.toFixed(2)} | Reportado: ₡${cierrePayload.totalReportado.toFixed(2)} | Diferencia: ₡${cierrePayload.diferenciaTotal.toFixed(2)}`,
        }),
      }));
      notify(`Cierre de caja ${nuevoCierre.id} registrado y enviado por correo.`, 'success');
      return nuevoCierre;
    },
    [logEmailAlert, notify]
  );

  // 9. Update Replenishment Parameters & Convert to Purchase Order
  const updateReplenishmentParams = useCallback((params) => {
    setData((prev) => ({
      ...prev,
      parametrosReposicion: { ...prev.parametrosReposicion, ...params },
    }));
  }, []);

  const createPurchaseOrder = useCallback(
    (itemsSugeridos) => {
      const oc = {
        id: `OC-${Date.now().toString().slice(-5)}`,
        fecha: new Date().toISOString(),
        estado: 'emitida',
        items: itemsSugeridos,
        totalEstimado: itemsSugeridos.reduce((acc, it) => acc + it.sugeridoPedir * it.costoActual, 0),
      };
      setData((prev) => ({
        ...prev,
        ordenesCompra: [oc, ...prev.ordenesCompra],
      }));
      notify(`Orden de Compra ${oc.id} generada con ${itemsSugeridos.length} productos.`, 'success');
      return oc;
    },
    [notify]
  );

  // 10. Update Hacienda v4.4 Emisor Config
  const updateEmisorConfig = useCallback(
    (updates) => {
      setData((prev) => ({
        ...prev,
        emisor: { ...prev.emisor, ...updates },
      }));
      notify('Configuración tributaria v4.4 (TRIBU-CR) guardada.', 'success');
    },
    [notify]
  );

  // 11. Receive Supplier XML (Mensaje Receptor) + Auto-feed Cost Monitor!
  const addSupplierXmlPurchase = useCallback(
    (parsedCompra) => {
      const nueva = {
        id: `COMP-XML-${Date.now().toString().slice(-4)}`,
        ...parsedCompra,
        estadoReceptor: 'pendiente',
        consecutivoReceptor: null,
        costosSincronizados: false,
      };
      setData((prev) => ({
        ...prev,
        comprasRecibidas: [nueva, ...prev.comprasRecibidas],
      }));
      notify(`XML de ${nueva.proveedorNombre} cargado en Recepción de Compras.`, 'success');
      return nueva;
    },
    [notify]
  );

  const emitirMensajeReceptor = useCallback(
    (compraId, tipoMensaje, sincronizarCostos = true) => {
      // tipoMensaje: '05' (Aceptación), '06' (Parcial), '07' (Rechazo)
      let affectedAlerts = [];
      setData((prev) => {
        const compra = prev.comprasRecibidas.find((c) => c.id === compraId);
        if (!compra) return prev;

        const nextNum = (Number(prev.emisor.consecutivos[tipoMensaje]) || 0) + 1;
        const consecutivoReceptor = buildConsecutivo20(prev.emisor.sucursal, prev.emisor.terminal, tipoMensaje, nextNum);
        const xmlMr = buildMensajeReceptorXml(compra, tipoMensaje, consecutivoReceptor, prev.emisor);

        let nextProducts = prev.productos;
        let nextAlerts = prev.alertasCorreo;
        const umbral = Number(prev.emisor.umbralAlertaVariacionPct) || 5;

        if (sincronizarCostos && (tipoMensaje === '05' || tipoMensaje === '06')) {
          nextProducts = prev.productos.map((p) => {
            const match = compra.items.find(
              (it) =>
                (it.codigo && it.codigo.toLowerCase() === p.codigo.toLowerCase()) ||
                (it.cabys && it.cabys === p.cabys && it.descripcion.toLowerCase().includes(p.descripcion.split(' ')[0].toLowerCase()))
            );
            if (!match) return p;

            const nuevoCosto = Number(match.costoUnitario) || p.costoActual;
            const varPct = p.costoActual > 0 ? ((nuevoCosto - p.costoActual) / p.costoActual) * 100 : 0;
            if (Math.abs(varPct) >= umbral) {
              affectedAlerts.push(`${p.descripcion} (${varPct > 0 ? '+' : ''}${varPct.toFixed(1)}%)`);
            }
            return {
              ...p,
              costoAnterior: p.costoActual,
              costoActual: nuevoCosto,
              stockBodega: Number(p.stockBodega) + Number(match.cantidad || 0),
              historialCostos: [
                ...p.historialCostos,
                {
                  fecha: new Date().toISOString().slice(0, 10),
                  costo: nuevoCosto,
                  proveedor: compra.proveedorNombre,
                },
              ],
            };
          });

          if (affectedAlerts.length > 0) {
            nextAlerts = logEmailAlert(nextAlerts, {
              tipo: 'alerta_costo',
              destinatarios: prev.emisor.correosAlertasCosto,
              asunto: `⚠️ Alerta XML Compras (> ${umbral}%) — ${compra.proveedorNombre}`,
              resumen: `Costos actualizados desde factura ${compra.consecutivoProveedor}: ${affectedAlerts.join(', ')}`,
            });
          }
        }

        return {
          ...prev,
          productos: nextProducts,
          alertasCorreo: nextAlerts,
          comprasRecibidas: prev.comprasRecibidas.map((c) =>
            c.id === compraId
              ? {
                  ...c,
                  estadoReceptor: tipoMensaje,
                  consecutivoReceptor,
                  xmlMensajeReceptor: xmlMr,
                  costosSincronizados: sincronizarCostos && (tipoMensaje === '05' || tipoMensaje === '06'),
                }
              : c
          ),
          emisor: {
            ...prev.emisor,
            consecutivos: { ...prev.emisor.consecutivos, [tipoMensaje]: nextNum },
          },
        };
      });

      const labelMap = { '05': 'Aceptación Total (05)', '06': 'Aceptación Parcial (06)', '07': 'Rechazo (07)' };
      if (affectedAlerts.length > 0) {
        notify(`${labelMap[tipoMensaje]} emitido + Alerta de variación de costos enviada (${affectedAlerts.length} art.).`, 'warning');
      } else {
        notify(`Mensaje Receptor ${labelMap[tipoMensaje]} emitido ante Hacienda v4.4.`, 'success');
      }
    },
    [logEmailAlert, notify]
  );

  // 12. Clientes frecuentes (guardar / actualizar / activar-desactivar / eliminar)
  const upsertCliente = useCallback(
    (cliente) => {
      const cleanId = String(cliente.numeroId || '').trim();
      const cleanNombre = String(cliente.nombre || '').trim();
      if (!cleanNombre) {
        notify('Ingresa al menos el nombre o razón social del cliente.', 'warning');
        return null;
      }
      let savedRecord = null;
      setData((prev) => {
        const list = prev.clientes || [];
        const existingIdx = cliente.id
          ? list.findIndex((c) => c.id === cliente.id)
          : cleanId
          ? list.findIndex((c) => c.numeroId === cleanId)
          : -1;

        const existing = existingIdx >= 0 ? list[existingIdx] : {};
        const regHacienda =
          cliente.registradoHacienda !== undefined
            ? Boolean(cliente.registradoHacienda)
            : Boolean(cliente.actividadEconomica && cliente.actividadEconomica !== '000000');

        savedRecord = {
          ...existing,
          id: existingIdx >= 0 ? existing.id : `CLI-${Date.now().toString().slice(-5)}`,
          tipoId: cliente.tipoId || existing.tipoId || '01',
          numeroId: cleanId,
          nombre: cleanNombre,
          nombreComercial: String(cliente.nombreComercial ?? existing.nombreComercial ?? '').trim(),
          registradoHacienda: regHacienda,
          actividadEconomica: regHacienda ? String(cliente.actividadEconomica || existing.actividadEconomica || '477201').trim() : '',
          correo: String(cliente.correo ?? existing.correo ?? '').trim(),
          correoCopia: String(cliente.correoCopia ?? existing.correoCopia ?? '').trim(),
          telefono: String(cliente.telefono ?? existing.telefono ?? '').trim(),
          provinciaCod: cliente.provinciaCod ?? existing.provinciaCod ?? '1',
          provincia: cliente.provincia ?? existing.provincia ?? 'San José',
          cantonCod: cliente.cantonCod ?? existing.cantonCod ?? '01',
          canton: cliente.canton ?? existing.canton ?? 'San José',
          distrito: cliente.distrito ?? existing.distrito ?? '',
          barrio: String(cliente.barrio ?? existing.barrio ?? '').trim(),
          otrasSenas: String(cliente.otrasSenas ?? existing.otrasSenas ?? '').trim(),
          condicionVenta: cliente.condicionVenta ?? existing.condicionVenta ?? '01',
          plazoCreditoDias: Number(cliente.plazoCreditoDias ?? existing.plazoCreditoDias ?? 0) || 0,
          convenio: cliente.convenio ?? existing.convenio ?? 'Ninguno',
          convenioDescuento: Number(cliente.convenioDescuento ?? existing.convenioDescuento ?? 0) || 0,
          diagnosticoCronico: String(cliente.diagnosticoCronico ?? existing.diagnosticoCronico ?? '').trim(),
          listaPrecioPreferida: cliente.listaPrecioPreferida || existing.listaPrecioPreferida || 'detalle',
          activo: cliente.activo !== undefined ? Boolean(cliente.activo) : existing.activo !== false,
        };

        const nextClientes =
          existingIdx >= 0
            ? list.map((c, i) => (i === existingIdx ? savedRecord : c))
            : [savedRecord, ...list];

        return { ...prev, clientes: nextClientes };
      });
      notify(`Cliente "${cleanNombre}" guardado en el directorio del Sandbox.`, 'success');
      return savedRecord;
    },
    [notify]
  );

  const toggleClienteActivo = useCallback(
    (clienteId) => {
      setData((prev) => ({
        ...prev,
        clientes: (prev.clientes || []).map((c) =>
          c.id === clienteId ? { ...c, activo: c.activo === false ? true : false } : c
        ),
      }));
      notify('Estado del cliente actualizado.', 'info');
    },
    [notify]
  );

  const deleteCliente = useCallback(
    (clienteId) => {
      setData((prev) => ({
        ...prev,
        clientes: (prev.clientes || []).filter((c) => c.id !== clienteId),
      }));
      notify('Cliente eliminado del directorio del Sandbox.', 'info');
    },
    [notify]
  );

  // 13. Configurar nombres / descripciones de Listas de Precios (Detalle / Mayorista / Especial)
  const updateListasPrecios = useCallback(
    (nuevasListas) => {
      setData((prev) => ({
        ...prev,
        listasPrecios: nuevasListas,
      }));
      notify('Nombres de listas de precios actualizados.', 'success');
    },
    [notify]
  );

  // 14. Actualizar umbral de alerta de stock bajo por producto
  const updateProductStockAlert = useCallback(
    (productId, alertaStockMinimo) => {
      const val = Math.max(0, Number(alertaStockMinimo) || 0);
      setData((prev) => ({
        ...prev,
        productos: prev.productos.map((p) =>
          p.id === productId ? { ...p, alertaStockMinimo: val } : p
        ),
      }));
      notify(`Umbral de alerta actualizado a ≤ ${val} unidades.`, 'success');
    },
    [notify]
  );

  // 15. Categorías personalizables (creadas desde Pedidos u otros módulos)
  const addCategoria = useCallback(
    (nombre) => {
      const clean = String(nombre || '').trim();
      if (!clean) return;
      setData((prev) => {
        const list = prev.categorias || [];
        if (list.some((c) => c.toLowerCase() === clean.toLowerCase())) return prev;
        return { ...prev, categorias: [...list, clean] };
      });
      notify(`Categoría "${clean}" agregada.`, 'success');
    },
    [notify]
  );

  const deleteCategoria = useCallback(
    (nombre) => {
      setData((prev) => ({
        ...prev,
        categorias: (prev.categorias || []).filter((c) => c !== nombre),
      }));
      notify(`Categoría "${nombre}" eliminada.`, 'info');
    },
    [notify]
  );

  // 16. Aplicar Compra (Manual o desde XML v4.4) con actualización de costos, listas de precios, Kardex, bitácoras y alertas
  const applyPurchaseAndUpdateCatalog = useCallback(
    ({
      proveedorNombre,
      proveedorCedula = '',
      clave = '',
      consecutivo = '',
      fechaEmision = new Date().toISOString(),
      moneda = 'CRC',
      bodegaDestino = 'Bodega',
      origen = 'Compra Manual',
      usuario = 'Compras / Administración',
      lineas = [],
    }) => {
      if (!lineas.length) return null;
      const compraId = `CMP-${Date.now().toString().slice(-5)}`;
      let alertItems = [];

      setData((prev) => {
        const baseCosto = prev.emisor.baseCostoCalculo || 'promedio';
        const umbral = Number(prev.emisor.umbralAlertaVariacionPct) || 5;
        let nextProducts = [...prev.productos];
        const nextKardex = [...(prev.kardex || [])];
        const nextBitacoraCostos = [...(prev.bitacoraCostos || [])];
        const nextBitacoraPrecios = [...(prev.bitacoraPrecios || [])];
        let nextCategorias = [...(prev.categorias || [])];
        const nowIso = new Date().toISOString();

        lineas.forEach((ln, idx) => {
          const qty = Math.max(0, Number(ln.cantidad) || 0);
          const newUnitCost = Math.max(0, Number(ln.costoUnitario) || 0);
          const cat = String(ln.categoria || 'General').trim() || 'General';
          if (!nextCategorias.some((c) => c.toLowerCase() === cat.toLowerCase())) {
            nextCategorias.push(cat);
          }

          let existingIdx = ln.matchedProductId
            ? nextProducts.findIndex((p) => p.id === ln.matchedProductId)
            : nextProducts.findIndex(
                (p) => ln.codigo && p.codigo.toLowerCase() === String(ln.codigo).toLowerCase()
              );

          const pDetalle = Number(ln.precioNuevoDetalle ?? ln.precios?.detalle ?? 0);
          const pMayorista = Number(ln.precioNuevoMayorista ?? ln.precios?.mayorista ?? 0);
          const pEspecial = Number(ln.precioNuevoEspecial ?? ln.precios?.especial ?? 0);

          if (existingIdx >= 0) {
            const p = nextProducts[existingIdx];
            const stockPrevio = (Number(p.stockSucursal) || 0) + (Number(p.stockBodega) || 0);
            const costoPrevioProm = Number(p.costoPromedio ?? p.costoActual ?? 0);
            const nuevoPromedio =
              stockPrevio + qty > 0
                ? Math.round((stockPrevio * costoPrevioProm + qty * newUnitCost) / (stockPrevio + qty))
                : newUnitCost;
            const nuevoUltimo = newUnitCost;
            const nuevoCostoBase = baseCosto === 'ultimo' ? nuevoUltimo : nuevoPromedio;

            // Bitácora de Costos
            if (nuevoCostoBase !== p.costoActual) {
              const varPct = p.costoActual > 0 ? ((nuevoCostoBase - p.costoActual) / p.costoActual) * 100 : 0;
              nextBitacoraCostos.unshift({
                id: `BC-${Date.now()}-${idx}`,
                fecha: nowIso,
                productId: p.id,
                codigo: p.codigo,
                producto: p.descripcion,
                valorAnterior: p.costoActual,
                valorNuevo: nuevoCostoBase,
                diferencia: nuevoCostoBase - p.costoActual,
                variacionPct: varPct,
                usuario,
                origen: `${origen} (${compraId})`,
              });
              if (Math.abs(varPct) >= umbral) {
                alertItems.push(`${p.descripcion}: costo ${varPct > 0 ? '+' : ''}${varPct.toFixed(1)}%`);
              }
            }

            // Bitácora de Precios
            const nextPrecios = {
              detalle: pDetalle > 0 ? pDetalle : p.precios?.detalle || 0,
              mayorista: pMayorista > 0 ? pMayorista : p.precios?.mayorista || 0,
              especial: pEspecial > 0 ? pEspecial : p.precios?.especial || 0,
            };
            [
              { key: 'Detalle', oldV: p.precios?.detalle || 0, newV: nextPrecios.detalle },
              { key: 'Mayorista', oldV: p.precios?.mayorista || 0, newV: nextPrecios.mayorista },
              { key: 'Especial', oldV: p.precios?.especial || 0, newV: nextPrecios.especial },
            ].forEach((pr) => {
              if (pr.newV !== pr.oldV) {
                const vPct = pr.oldV > 0 ? ((pr.newV - pr.oldV) / pr.oldV) * 100 : 0;
                nextBitacoraPrecios.unshift({
                  id: `BP-${Date.now()}-${idx}-${pr.key}`,
                  fecha: nowIso,
                  productId: p.id,
                  codigo: p.codigo,
                  producto: p.descripcion,
                  lista: pr.key,
                  valorAnterior: pr.oldV,
                  valorNuevo: pr.newV,
                  diferencia: pr.newV - pr.oldV,
                  variacionPct: vPct,
                  usuario,
                  origen: `${origen} (${compraId})`,
                });
                if (pr.key === 'Detalle' && Math.abs(vPct) >= umbral) {
                  alertItems.push(`${p.descripcion}: precio Detalle ${vPct > 0 ? '+' : ''}${vPct.toFixed(1)}%`);
                }
              }
            });

            const nextSuc = bodegaDestino === 'Sucursal' ? (Number(p.stockSucursal) || 0) + qty : Number(p.stockSucursal) || 0;
            const nextBod = bodegaDestino !== 'Sucursal' ? (Number(p.stockBodega) || 0) + qty : Number(p.stockBodega) || 0;

            nextProducts[existingIdx] = {
              ...p,
              categoria: cat,
              costoAnterior: p.costoActual,
              costoActual: nuevoCostoBase,
              costoPromedio: nuevoPromedio,
              ultimoCosto: nuevoUltimo,
              precios: nextPrecios,
              stockSucursal: nextSuc,
              stockBodega: nextBod,
              historialCostos: [
                ...(p.historialCostos || []),
                { fecha: nowIso.slice(0, 10), costo: newUnitCost, proveedor: proveedorNombre || origen },
              ],
            };

            nextKardex.unshift({
              id: `KDX-${Date.now()}-${idx}`,
              fecha: nowIso,
              tipo: 'COMPRA',
              documento: consecutivo || compraId,
              bodega: bodegaDestino,
              productId: p.id,
              codigo: p.codigo,
              producto: p.descripcion,
              cantidad: qty,
              costoUnitario: newUnitCost,
              costoTotal: qty * newUnitCost,
              saldoResultante: bodegaDestino === 'Sucursal' ? nextSuc : nextBod,
              usuario,
            });
          } else {
            // Crear producto nuevo desde la compra / XML
            const newId = `PN-XML-${Date.now()}-${idx}`;
            const tarifaIva = Number(ln.tarifaIva ?? 2);
            const tarifaCode =
              ln.tarifaIvaCodigo ||
              (tarifaIva === 0 ? '01' : tarifaIva === 1 ? '02' : tarifaIva === 2 ? '03' : tarifaIva === 4 ? '04' : '08');
            const newProd = {
              id: newId,
              codigo: String(ln.codigo || `SKU-${Date.now().toString().slice(-4)}-${idx}`).trim(),
              descripcion: String(ln.descripcion || `Artículo ${idx + 1}`).trim(),
              categoria: cat,
              cabys: String(ln.cabys || '3526000010100').replace(/\D/g, '').padEnd(13, '0').slice(0, 13),
              unidad: ln.unidad || 'Unid',
              impuestoCodigo: '01',
              tarifaIvaCodigo: tarifaCode,
              tarifaIva,
              costoAnterior: newUnitCost,
              costoActual: newUnitCost,
              costoPromedio: newUnitCost,
              ultimoCosto: newUnitCost,
              precioCompetencia: 0,
              precios: {
                detalle: pDetalle > 0 ? pDetalle : Math.round(newUnitCost * 1.45),
                mayorista: pMayorista > 0 ? pMayorista : Math.round(newUnitCost * 1.25),
                especial: pEspecial > 0 ? pEspecial : Math.round(newUnitCost * 1.35),
              },
              descuentoMaxAutorizado: 10,
              margenMinimoPct: prev.emisor.margenMinimoGlobalPct || 18,
              stockSucursal: bodegaDestino === 'Sucursal' ? qty : 0,
              stockBodega: bodegaDestino !== 'Sucursal' ? qty : 0,
              alertaStockMinimo: 15,
              ventas90Dias: 0,
              exoneracion: { activa: false, tipoDocumento: '04', numeroDocumento: '', institucion: '', fecha: '', porcentaje: 0 },
              historialCostos: [{ fecha: nowIso.slice(0, 10), costo: newUnitCost, proveedor: proveedorNombre || origen }],
            };
            nextProducts = [newProd, ...nextProducts];

            nextKardex.unshift({
              id: `KDX-${Date.now()}-${idx}`,
              fecha: nowIso,
              tipo: 'COMPRA_NUEVO',
              documento: consecutivo || compraId,
              bodega: bodegaDestino,
              productId: newId,
              codigo: newProd.codigo,
              producto: newProd.descripcion,
              cantidad: qty,
              costoUnitario: newUnitCost,
              costoTotal: qty * newUnitCost,
              saldoResultante: qty,
              usuario,
            });
          }
        });

        let nextAlerts = prev.alertasCorreo;
        if (alertItems.length > 0) {
          nextAlerts = logEmailAlert(nextAlerts, {
            tipo: 'alerta_costo',
            destinatarios: prev.emisor.correosAlertasCosto,
            asunto: `⚠️ Alerta Automática (> ${umbral}%) en ${origen} — ${proveedorNombre || compraId}`,
            resumen: alertItems.join(' | '),
          });
        }

        const compraRecord = {
          id: compraId,
          fecha: nowIso,
          fechaEmision,
          proveedorNombre: proveedorNombre || 'Proveedor General',
          proveedorCedula,
          clave,
          consecutivo: consecutivo || compraId,
          moneda,
          bodegaDestino,
          origen,
          totalLineas: lineas.length,
          totalCosto: lineas.reduce((a, l) => a + (Number(l.cantidad) || 0) * (Number(l.costoUnitario) || 0), 0),
          lineas,
        };

        return {
          ...prev,
          productos: nextProducts,
          categorias: nextCategorias,
          compras: [compraRecord, ...(prev.compras || [])],
          kardex: nextKardex,
          bitacoraCostos: nextBitacoraCostos,
          bitacoraPrecios: nextBitacoraPrecios,
          alertasCorreo: nextAlerts,
        };
      });

      if (alertItems.length > 0) {
        notify(`Compra ${compraId} aplicada + Correo de alerta enviado (${alertItems.length} variación(es) > umbral).`, 'warning');
      } else {
        notify(`Compra ${compraId} aplicada: inventario, costos y precios actualizados.`, 'success');
      }
      return compraId;
    },
    [logEmailAlert, notify]
  );

  // 17. Ajustes de Inventario (Guardar, Eliminar, Aplicar al Stock y Kardex)
  const saveAjusteInventario = useCallback(
    (ajuste) => {
      const id = ajuste.id || `AJ-${Date.now().toString().slice(-5)}`;
      const record = {
        ...ajuste,
        id,
        estado: ajuste.estado || 'Borrador',
        fecha: ajuste.fecha || new Date().toISOString().slice(0, 10),
      };
      setData((prev) => {
        const exists = (prev.ajustesInventario || []).some((a) => a.id === id);
        const list = exists
          ? prev.ajustesInventario.map((a) => (a.id === id ? record : a))
          : [record, ...(prev.ajustesInventario || [])];
        return { ...prev, ajustesInventario: list };
      });
      notify(`Ajuste ${id} guardado (${record.estado}).`, 'success');
      return record;
    },
    [notify]
  );

  const deleteAjusteInventario = useCallback(
    (ajusteId) => {
      setData((prev) => ({
        ...prev,
        ajustesInventario: (prev.ajustesInventario || []).filter((a) => a.id !== ajusteId),
      }));
      notify(`Ajuste ${ajusteId} eliminado.`, 'info');
    },
    [notify]
  );

  const applyAjusteInventario = useCallback(
    (ajustePayload) => {
      const id = ajustePayload.id || `AJ-${Date.now().toString().slice(-5)}`;
      const isSalida = ajustePayload.tipo === 'SALIDA';
      const bodega = ajustePayload.bodega || 'Sucursal';
      const nowIso = new Date().toISOString();

      setData((prev) => {
        const nextKardex = [...(prev.kardex || [])];
        const nextProducts = prev.productos.map((p) => {
          const line = (ajustePayload.lineas || []).find((l) => l.productId === p.id);
          if (!line) return p;
          const delta = isSalida ? -Math.abs(Number(line.cantidad) || 0) : Math.abs(Number(line.cantidad) || 0);
          const nextSuc = bodega === 'Sucursal' ? Math.max(0, (Number(p.stockSucursal) || 0) + delta) : Number(p.stockSucursal) || 0;
          const nextBod = bodega !== 'Sucursal' ? Math.max(0, (Number(p.stockBodega) || 0) + delta) : Number(p.stockBodega) || 0;

          nextKardex.unshift({
            id: `KDX-${Date.now()}-${Math.floor(Math.random() * 999)}`,
            fecha: nowIso,
            tipo: isSalida ? 'AJUSTE_SALIDA' : 'AJUSTE_ENTRADA',
            documento: id,
            bodega,
            productId: p.id,
            codigo: p.codigo,
            producto: p.descripcion,
            cantidad: delta,
            costoUnitario: Number(line.costoUnitario) || Number(p.costoActual) || 0,
            costoTotal: Math.abs(delta) * (Number(line.costoUnitario) || Number(p.costoActual) || 0),
            saldoResultante: bodega === 'Sucursal' ? nextSuc : nextBod,
            usuario: ajustePayload.usuario || 'Inventario',
            comentario: ajustePayload.comentario || '',
          });

          return { ...p, stockSucursal: nextSuc, stockBodega: nextBod };
        });

        const appliedRecord = { ...ajustePayload, id, estado: 'Aplicado', aplicadoEn: nowIso };
        const exists = (prev.ajustesInventario || []).some((a) => a.id === id);
        const nextAjustes = exists
          ? prev.ajustesInventario.map((a) => (a.id === id ? appliedRecord : a))
          : [appliedRecord, ...(prev.ajustesInventario || [])];

        return {
          ...prev,
          productos: nextProducts,
          ajustesInventario: nextAjustes,
          kardex: nextKardex,
        };
      });

      notify(`Ajuste ${id} (${isSalida ? 'Salida' : 'Entrada'}) aplicado al inventario y Kardex.`, 'success');
      return id;
    },
    [notify]
  );

  // 18. Toma Física: guarda conteo y genera automáticamente ajustes de Entrada (sobrantes) y Salida (faltantes)
  const applyTomaFisica = useCallback(
    ({ bodega = 'Sucursal', categoria = 'Todas', comentario = '', conteos = [] }) => {
      const tomaId = `TF-${Date.now().toString().slice(-5)}`;
      const sobrantes = conteos.filter((c) => c.diferencia > 0);
      const faltantes = conteos.filter((c) => c.diferencia < 0);

      let entradaId = null;
      let salidaId = null;
      if (sobrantes.length > 0) {
        entradaId = applyAjusteInventario({
          tipo: 'ENTRADA',
          bodega,
          fecha: new Date().toISOString().slice(0, 10),
          comentario: `Ajuste automático por Toma Física ${tomaId} (Sobrantes) ${comentario}`,
          lineas: sobrantes.map((s) => ({
            productId: s.productId,
            codigo: s.codigo,
            nombre: s.nombre,
            cantidad: Math.abs(s.diferencia),
            costoUnitario: s.costoUnitario,
          })),
        });
      }
      if (faltantes.length > 0) {
        salidaId = applyAjusteInventario({
          tipo: 'SALIDA',
          bodega,
          fecha: new Date().toISOString().slice(0, 10),
          comentario: `Ajuste automático por Toma Física ${tomaId} (Faltantes) ${comentario}`,
          lineas: faltantes.map((f) => ({
            productId: f.productId,
            codigo: f.codigo,
            nombre: f.nombre,
            cantidad: Math.abs(f.diferencia),
            costoUnitario: f.costoUnitario,
          })),
        });
      }

      const tomaRecord = {
        id: tomaId,
        fecha: new Date().toISOString(),
        bodega,
        categoria,
        comentario,
        totalArticulos: conteos.length,
        totalSobrantes: sobrantes.reduce((a, s) => a + s.diferencia, 0),
        totalFaltantes: faltantes.reduce((a, f) => a + Math.abs(f.diferencia), 0),
        ajusteEntradaId: entradaId,
        ajusteSalidaId: salidaId,
        conteos,
      };
      setData((prev) => ({
        ...prev,
        tomasFisicas: [tomaRecord, ...(prev.tomasFisicas || [])],
      }));
      notify(`Toma Física ${tomaId} aplicada. Ajustes generados: ${[entradaId, salidaId].filter(Boolean).join(', ') || 'Sin diferencias'}.`, 'success');
      return tomaRecord;
    },
    [applyAjusteInventario, notify]
  );

  // 19. Órdenes de Compra Local (LDINV): Guardar, Eliminar, Anular, Aplicar
  const saveOrdenCompraLocal = useCallback(
    (orden) => {
      const id = orden.id || `OCL-${Date.now().toString().slice(-5)}`;
      const record = {
        ...orden,
        id,
        estado: orden.estado === 'NUEVO' ? 'GUARDADA' : orden.estado || 'GUARDADA',
        updatedAt: new Date().toISOString(),
      };
      setData((prev) => {
        const list = prev.ordenesCompraLocales || [];
        const exists = list.some((o) => o.id === id);
        return {
          ...prev,
          ordenesCompraLocales: exists ? list.map((o) => (o.id === id ? record : o)) : [record, ...list],
        };
      });
      notify(`Orden de Compra ${id} guardada correctamente.`, 'success');
      return record;
    },
    [notify]
  );

  const deleteOrdenCompraLocal = useCallback(
    (ordenId) => {
      setData((prev) => ({
        ...prev,
        ordenesCompraLocales: (prev.ordenesCompraLocales || []).filter((o) => o.id !== ordenId),
      }));
      notify(`Orden de Compra ${ordenId} eliminada.`, 'info');
    },
    [notify]
  );

  const anularOrdenCompraLocal = useCallback(
    (ordenId) => {
      setData((prev) => ({
        ...prev,
        ordenesCompraLocales: (prev.ordenesCompraLocales || []).map((o) =>
          o.id === ordenId ? { ...o, estado: 'ANULADA' } : o
        ),
      }));
      notify(`Orden de Compra ${ordenId} marcada como ANULADA.`, 'warning');
    },
    [notify]
  );

  const applyOrdenCompraLocal = useCallback(
    (orden) => {
      if (!orden?.lineas?.length) {
        notify('La orden no tiene líneas para aplicar.', 'warning');
        return null;
      }
      const bodegaDestino = orden.agencia === 'Sucursal Principal' ? 'Sucursal' : 'Bodega';
      applyPurchaseAndUpdateCatalog({
        proveedorNombre: orden.proveedorNombre || 'Proveedor Local',
        proveedorCedula: orden.proveedorCodigo || '',
        consecutivo: orden.id,
        fechaEmision: orden.fechaOrden || new Date().toISOString(),
        bodegaDestino,
        origen: 'Orden de Compra Local',
        lineas: orden.lineas.map((l) => ({
          matchedProductId: l.productId,
          codigo: l.codigo,
          descripcion: l.nombre,
          categoria: l.categoria || 'General',
          cantidad: (Number(l.cantidad) || 0) * (Number(l.factor) || 1) + (Number(l.bonificacion) || 0),
          costoUnitario: Number(l.costoNeto) || Number(l.costoBruto) || 0,
          precioNuevoDetalle: Number(l.precioNuevoDetalle) || 0,
          precioNuevoMayorista: Number(l.precioNuevoMayorista) || 0,
          precioNuevoEspecial: Number(l.precioNuevoEspecial) || 0,
        })),
      });

      const appliedRecord = { ...orden, estado: 'APLICADA', aplicadaEn: new Date().toISOString() };
      setData((prev) => {
        const list = prev.ordenesCompraLocales || [];
        const exists = list.some((o) => o.id === orden.id);
        return {
          ...prev,
          ordenesCompraLocales: exists
            ? list.map((o) => (o.id === orden.id ? appliedRecord : o))
            : [appliedRecord, ...list],
        };
      });
      return appliedRecord;
    },
    [applyPurchaseAndUpdateCatalog, notify]
  );

  const value = {
    data,
    isOfflineMode,
    setIsOfflineMode,
    offlineQueue,
    toast,
    notify,
    resetAllToZero,
    clearProductsCatalog,
    deleteProduct,
    resetProductsKeepNamesOnlyWithBackup,
    resetPreciosYStockCeroWithBackup,
    restoreProductsBackup,
    hasProductsBackup,
    restoreDemoData,
    importProductsBulk,
    upsertProduct,
    updateProductPricingAndCost,
    updateProductStockAlert,
    createPreventa,
    updatePreventaStatus,
    emitirComprobante,
    syncOfflineQueue,
    anularConNotaCredito,
    registrarCierreCaja,
    updateReplenishmentParams,
    createPurchaseOrder,
    updateEmisorConfig,
    addSupplierXmlPurchase,
    emitirMensajeReceptor,
    upsertCliente,
    toggleClienteActivo,
    deleteCliente,
    updateListasPrecios,
    addCategoria,
    deleteCategoria,
    applyPurchaseAndUpdateCatalog,
    saveOrdenCompraLocal,
    deleteOrdenCompraLocal,
    anularOrdenCompraLocal,
    applyOrdenCompraLocal,
    saveAjusteInventario,
    deleteAjusteInventario,
    applyAjusteInventario,
    applyTomaFisica,
    buildSignedXmlV44,
    buildHaciendaResponseXml,
  };

  return <PosNuevoContext.Provider value={value}>{children}</PosNuevoContext.Provider>;
}

export function usePosNuevo() {
  const ctx = useContext(PosNuevoContext);
  if (!ctx) throw new Error('usePosNuevo debe usarse dentro de PosNuevoProvider');
  return ctx;
}
