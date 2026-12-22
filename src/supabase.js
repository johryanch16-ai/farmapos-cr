import { createClient } from '@supabase/supabase-js';

// Claves de almacenamiento local para configuración dinámica en el navegador
const SUPABASE_STORAGE_URL_KEY = 'farmapos_supabase_url';
const SUPABASE_STORAGE_ANON_KEY = 'farmapos_supabase_key';

function sanitizeSupabaseUrl(rawUrl) {
  if (!rawUrl) return '';
  let url = rawUrl.trim();
  url = url.replace(/\/rest\/v1\/?$/i, '');
  url = url.replace(/\/+$/, '');
  return url;
}

/**
 * Obtiene la configuración actual de Supabase (desde variables de entorno Vite o localStorage)
 */
export function getSupabaseConfig() {
  const envUrl = import.meta.env.VITE_SUPABASE_URL;
  const envKey = import.meta.env.VITE_SUPABASE_ANON_KEY;
  const localUrl = localStorage.getItem(SUPABASE_STORAGE_URL_KEY);
  const localKey = localStorage.getItem(SUPABASE_STORAGE_ANON_KEY);

  const url = sanitizeSupabaseUrl(localUrl || envUrl || '');
  const key = (localKey || envKey || '').trim();

  return {
    url,
    key,
    isConfigured: Boolean(url && key && url.startsWith('http'))
  };
}

/**
 * Guarda las credenciales de Supabase en localStorage
 */
export function setSupabaseConfig(url, key) {
  const cleanUrl = sanitizeSupabaseUrl(url);
  if (cleanUrl) {
    localStorage.setItem(SUPABASE_STORAGE_URL_KEY, cleanUrl);
  } else {
    localStorage.removeItem(SUPABASE_STORAGE_URL_KEY);
  }

  if (key) {
    localStorage.setItem(SUPABASE_STORAGE_ANON_KEY, key.trim());
  } else {
    localStorage.removeItem(SUPABASE_STORAGE_ANON_KEY);
  }

  // Reiniciar cliente
  initSupabase();
}

/**
 * Elimina la configuración manual de Supabase
 */
export function clearSupabaseConfig() {
  localStorage.removeItem(SUPABASE_STORAGE_URL_KEY);
  localStorage.removeItem(SUPABASE_STORAGE_ANON_KEY);
  initSupabase();
}

// Instancia única del cliente de Supabase
let supabase = null;

/**
 * Inicializa o reinicializa la conexión con Supabase
 */
export function initSupabase() {
  const config = getSupabaseConfig();
  if (config.isConfigured) {
    try {
      supabase = createClient(config.url, config.key, {
        auth: {
          persistSession: true,
          autoRefreshToken: true
        }
      });
      return supabase;
    } catch (err) {
      console.error('Error inicializando Supabase client:', err);
      supabase = null;
    }
  } else {
    supabase = null;
  }
  return supabase;
}

// Inicializar de inmediato
initSupabase();

export function getClient() {
  if (!supabase) {
    initSupabase();
  }
  return supabase;
}

/**
 * Prueba la conexión con el proyecto Supabase
 */
export async function testConnection() {
  const client = getClient();
  if (!client) {
    return { success: false, error: 'Credenciales de Supabase no configuradas.' };
  }

  try {
    const { data, error } = await client.from('productos').select('id').limit(1);
    if (error) {
      return { success: false, error: error.message };
    }
    return { success: true, count: data ? data.length : 0 };
  } catch (err) {
    return { success: false, error: err.message || 'Error de red al conectar con Supabase.' };
  }
}

// =============================================================================
// SERVICIOS CRUD PARA CADA ENTIDAD DE FARMAPOS CR
// =============================================================================

export const dbService = {
  // ----------------- PRODUCTOS -----------------
  async getProductos() {
    const client = getClient();
    if (!client) return null;
    try {
      const { data, error } = await client.from('productos').select('*').order('nombre_comercial', { ascending: true });
      if (error) throw error;
      return data;
    } catch (err) {
      console.warn('Supabase getProductos error:', err);
      return null;
    }
  },

  async upsertProducto(prod) {
    const client = getClient();
    if (!client) return null;
    try {
      const payload = {
        id: prod.id,
        codigo_barras: prod.codigo_barras || '',
        codigo_interno: prod.codigo_interno || '',
        nombre_comercial: prod.nombre_comercial,
        principio_activo: prod.principio_activo || '',
        concentracion: prod.concentracion || '',
        forma_farmaceutica: prod.forma_farmaceutica || '',
        unidad_medida: prod.unidad_medida || 'Unid',
        unidades_por_caja: Number(prod.unidades_por_caja) || 1,
        registro_sanitario: prod.registro_sanitario || '',
        laboratorio: prod.laboratorio || '',
        proveedor_id: prod.proveedor_id || '',
        proveedor_nombre: prod.proveedor_nombre || '',
        codigo_cabys: prod.codigo_cabys || '',
        categoria_control: prod.categoria_control || 'LIBRE_VENTA',
        ubicacion_anaquel: prod.ubicacion_anaquel || '',
        requiere_receta: Boolean(prod.requiere_receta),
        tarifa_iva: Number(prod.tarifa_iva) || 2,
        codigo_tarifa_iva: prod.codigo_tarifa_iva || '03',
        es_medicamento_oficial: Boolean(prod.es_medicamento_oficial),
        precio_costo: Number(prod.precio_costo) || 0,
        margen_utilidad: Number(prod.margen_utilidad) || 0,
        precio_venta: Number(prod.precio_venta) || 0,
        punto_reorden: Number(prod.punto_reorden) || 10,
        stock_maximo: Number(prod.stock_maximo) || 50,
        lotes: prod.lotes || [],
        sustitutos_ids: prod.sustitutos_ids || [],
        updated_at: new Date().toISOString()
      };
      const { data, error } = await client.from('productos').upsert(payload);
      if (error) throw error;
      return data;
    } catch (err) {
      console.warn('Supabase upsertProducto error:', err);
      return null;
    }
  },

  async upsertProductosBatch(productosList) {
    const client = getClient();
    if (!client || !productosList || productosList.length === 0) return null;
    try {
      const payloads = productosList.map(prod => ({
        id: prod.id,
        codigo_barras: prod.codigo_barras || '',
        codigo_interno: prod.codigo_interno || '',
        nombre_comercial: prod.nombre_comercial,
        principio_activo: prod.principio_activo || '',
        concentracion: prod.concentracion || '',
        forma_farmaceutica: prod.forma_farmaceutica || '',
        unidad_medida: prod.unidad_medida || 'Unid',
        unidades_por_caja: Number(prod.unidades_por_caja) || 1,
        registro_sanitario: prod.registro_sanitario || '',
        laboratorio: prod.laboratorio || '',
        proveedor_id: prod.proveedor_id || '',
        proveedor_nombre: prod.proveedor_nombre || '',
        codigo_cabys: prod.codigo_cabys || '',
        categoria_control: prod.categoria_control || 'LIBRE_VENTA',
        ubicacion_anaquel: prod.ubicacion_anaquel || '',
        requiere_receta: Boolean(prod.requiere_receta),
        tarifa_iva: Number(prod.tarifa_iva) || 2,
        codigo_tarifa_iva: prod.codigo_tarifa_iva || '03',
        es_medicamento_oficial: Boolean(prod.es_medicamento_oficial),
        precio_costo: Number(prod.precio_costo) || 0,
        margen_utilidad: Number(prod.margen_utilidad) || 0,
        precio_venta: Number(prod.precio_venta) || 0,
        punto_reorden: Number(prod.punto_reorden) || 10,
        stock_maximo: Number(prod.stock_maximo) || 50,
        lotes: prod.lotes || [],
        sustitutos_ids: prod.sustitutos_ids || [],
        updated_at: new Date().toISOString()
      }));
      const { data, error } = await client.from('productos').upsert(payloads);
      if (error) throw error;
      return data;
    } catch (err) {
      console.warn('Supabase upsertProductosBatch error:', err);
      return null;
    }
  },

  async deleteProducto(id) {
    const client = getClient();
    if (!client) return null;
    try {
      const { data, error } = await client.from('productos').delete().eq('id', id);
      if (error) throw error;
      return data;
    } catch (err) {
      console.warn('Supabase deleteProducto error:', err);
      return null;
    }
  },

  /**
   * Pone únicamente precios y existencias (stock) en 0 en Supabase conservando id, nombre y metadatos (sin DELETE).
   */
  async resetPreciosYStockProductos(productosActualizados) {
    const client = getClient();
    if (!client) return null;
    try {
      const { data, error } = await client.rpc('reset_precios_y_stock_productos');
      if (!error) return data;
    } catch {
      // Fallback a upsert por lote si la función RPC aún no fue ejecutada en SQL Editor
    }
    return this.upsertProductosBatch(productosActualizados);
  },

  /**
   * Reinicia datos operativos de productos en Supabase conservando solo id y nombre_comercial (sin DELETE).
   */
  async resetProductosOperativos(productosLimpiados) {
    const client = getClient();
    if (!client) return null;
    try {
      const { data, error } = await client.rpc('reset_datos_operativos_productos');
      if (!error) return data;
    } catch {
      // Si la función RPC aún no se ha creado en SQL Editor, usar upsert seguro
    }
    try {
      if (!Array.isArray(productosLimpiados) || productosLimpiados.length === 0) return null;
      const payloads = productosLimpiados.map(prod => ({
        id: prod.id,
        nombre_comercial: prod.nombre_comercial,
        codigo_barras: '',
        codigo_interno: '',
        principio_activo: '',
        concentracion: '',
        forma_farmaceutica: '',
        unidad_medida: '',
        unidades_por_caja: 0,
        registro_sanitario: '',
        laboratorio: '',
        proveedor_id: null,
        proveedor_nombre: '',
        codigo_cabys: '',
        categoria_control: '',
        ubicacion_anaquel: '',
        requiere_receta: false,
        tarifa_iva: 0,
        codigo_tarifa_iva: '',
        es_medicamento_oficial: false,
        precio_costo: 0,
        margen_utilidad: 0,
        precio_venta: 0,
        punto_reorden: 0,
        stock_maximo: 0,
        lotes: [],
        sustitutos_ids: [],
        updated_at: new Date().toISOString()
      }));
      const { data, error } = await client.from('productos').upsert(payloads);
      if (error) throw error;
      return data;
    } catch (err) {
      console.warn('Supabase resetProductosOperativos error:', err);
      return null;
    }
  },

  // ----------------- CLIENTES -----------------
  async getClientes() {
    const client = getClient();
    if (!client) return null;
    try {
      const { data, error } = await client.from('clientes').select('*').order('nombre', { ascending: true });
      if (error) throw error;
      return data;
    } catch (err) {
      console.warn('Supabase getClientes error:', err);
      return null;
    }
  },

  async upsertCliente(cli) {
    const client = getClient();
    if (!client) return null;
    try {
      const payload = {
        id: cli.id,
        tipo_id: cli.tipo_id || '01',
        identificacion: cli.identificacion,
        nombre: cli.nombre,
        nombre_comercial: cli.nombre_comercial || '',
        email: cli.email || '',
        email_copia: cli.email_copia || '',
        codigo_pais_tel: cli.codigo_pais_tel || '506',
        telefono: cli.telefono || '',
        provincia_cod: cli.provincia_cod || '1',
        provincia: cli.provincia || 'San José',
        canton_cod: cli.canton_cod || '01',
        canton: cli.canton || 'San José',
        distrito: cli.distrito || '',
        barrio: cli.barrio || '',
        otras_senas: cli.otras_senas || '',
        actividad_economica: cli.actividad_economica || '',
        actividad_descripcion: cli.actividad_descripcion || '',
        condicion_venta: cli.condicion_venta || '01',
        plazo_credito_dias: Number(cli.plazo_credito_dias) || 0,
        medio_pago_pref: cli.medio_pago_pref || '01',
        requiere_factura_electronica: Boolean(cli.requiere_factura_electronica),
        posee_exoneracion: Boolean(cli.posee_exoneracion),
        es_cronico: Boolean(cli.es_cronico),
        diagnostico_cronico: cli.diagnostico_cronico || '',
        convenio: cli.convenio || '',
        convenio_descuento: Number(cli.convenio_descuento) || 0,
        puntos: Number(cli.puntos) || 0,
        updated_at: new Date().toISOString()
      };
      const { data, error } = await client.from('clientes').upsert(payload);
      if (error) throw error;
      return data;
    } catch (err) {
      console.warn('Supabase upsertCliente error:', err);
      return null;
    }
  },

  async deleteCliente(id) {
    const client = getClient();
    if (!client) return null;
    try {
      const { data, error } = await client.from('clientes').delete().eq('id', id);
      if (error) throw error;
      return data;
    } catch (err) {
      console.warn('Supabase deleteCliente error:', err);
      return null;
    }
  },

  // ----------------- PROVEEDORES -----------------
  async getProveedores() {
    const client = getClient();
    if (!client) return null;
    try {
      const { data, error } = await client.from('proveedores').select('*').order('nombre_comercial', { ascending: true });
      if (error) throw error;
      return data;
    } catch (err) {
      console.warn('Supabase getProveedores error:', err);
      return null;
    }
  },

  async upsertProveedor(prov) {
    const client = getClient();
    if (!client) return null;
    try {
      const payload = {
        id: prov.id,
        cedula_juridica: prov.cedula_juridica || '',
        nombre_comercial: prov.nombre_comercial,
        contacto_agente: prov.contacto_agente || '',
        telefono: prov.telefono || '',
        email: prov.email || '',
        plazo_credito_dias: Number(prov.plazo_credito_dias) || 30,
        categoria: prov.categoria || 'Distribuidor Farmacéutico'
      };
      const { data, error } = await client.from('proveedores').upsert(payload);
      if (error) throw error;
      return data;
    } catch (err) {
      console.warn('Supabase upsertProveedor error:', err);
      return null;
    }
  },

  async deleteProveedor(id) {
    const client = getClient();
    if (!client) return null;
    try {
      const { data, error } = await client.from('proveedores').delete().eq('id', id);
      if (error) throw error;
      return data;
    } catch (err) {
      console.warn('Supabase deleteProveedor error:', err);
      return null;
    }
  },

  // ----------------- VENTAS -----------------
  async getVentas() {
    const client = getClient();
    if (!client) return null;
    try {
      const { data, error } = await client.from('ventas').select('*').order('created_at', { ascending: false }).limit(200);
      if (error) throw error;
      return data;
    } catch (err) {
      console.warn('Supabase getVentas error:', err);
      return null;
    }
  },

  async insertVenta(venta) {
    const client = getClient();
    if (!client) return null;
    try {
      const payload = {
        id: venta.id,
        fecha: venta.fecha,
        consecutivo: String(venta.consecutivo),
        clave: venta.clave || '',
        tipo_doc: venta.tipo_doc || '04',
        cliente_nombre: venta.cliente_nombre || 'Contado',
        cliente_id: venta.cliente_id || 'Contado',
        metodo_pago: venta.metodo_pago || '01',
        estado: venta.estado || 'EMITIDA',
        subtotal: Number(venta.subtotal) || 0,
        descuento: Number(venta.descuento) || 0,
        iva_total: Number(venta.iva_total) || 0,
        total_cobrado: Number(venta.total_cobrado) || 0,
        costo_total: Number(venta.costo_total) || 0,
        ganancia_neta: Number(venta.ganancia_neta) || 0,
        items: venta.items || []
      };
      const { data, error } = await client.from('ventas').insert(payload);
      if (error) throw error;
      return data;
    } catch (err) {
      console.warn('Supabase insertVenta error:', err);
      return null;
    }
  },

  async updateVentaEstado(id, estado) {
    const client = getClient();
    if (!client) return null;
    try {
      const { data, error } = await client.from('ventas').update({ estado }).eq('id', id);
      if (error) throw error;
      return data;
    } catch (err) {
      console.warn('Supabase updateVentaEstado error:', err);
      return null;
    }
  },

  // ----------------- LIBRO PSICOTRÓPICOS -----------------
  async getLibroPsico() {
    const client = getClient();
    if (!client) return null;
    try {
      const { data, error } = await client.from('libro_psicotropicos').select('*').order('created_at', { ascending: false });
      if (error) throw error;
      return data;
    } catch (err) {
      console.warn('Supabase getLibroPsico error:', err);
      return null;
    }
  },

  async insertLibroPsico(entry) {
    const client = getClient();
    if (!client) return null;
    try {
      const payload = {
        id: entry.id,
        fecha: entry.fecha,
        producto: entry.producto,
        lote: entry.lote || '',
        tipo: entry.tipo || 'SALIDA_VENTA',
        receta_no: entry.receta_no || '',
        medico: entry.medico || '',
        paciente: entry.paciente || '',
        cantidad: Number(entry.cantidad) || 0,
        saldo: Number(entry.saldo) || 0,
        comprobante: entry.comprobante || ''
      };
      const { data, error } = await client.from('libro_psicotropicos').insert(payload);
      if (error) throw error;
      return data;
    } catch (err) {
      console.warn('Supabase insertLibroPsico error:', err);
      return null;
    }
  },

  // ----------------- CONSECUTIVO & CONFIGURACIÓN -----------------
  async getConsecutivo() {
    const client = getClient();
    if (!client) return null;
    try {
      const { data, error } = await client.from('configuracion').select('valor').eq('id', 'consecutivo').single();
      if (error || !data) return null;
      return Number(data.valor?.actual) || null;
    } catch {
      return null;
    }
  },

  async updateConsecutivo(num) {
    const client = getClient();
    if (!client) return null;
    try {
      await client.from('configuracion').upsert({
        id: 'consecutivo',
        valor: { actual: Number(num) },
        updated_at: new Date().toISOString()
      });
    } catch (err) {
      console.warn('Supabase updateConsecutivo error:', err);
    }
  },

  // ----------------- SEMBRAR DATOS INICIALES (SEED) -----------------
  async seedInitialData({ productos, clientes, proveedores, ventas, libroPsico, consecutivo }) {
    const client = getClient();
    if (!client) throw new Error('Cliente Supabase no configurado');

    const results = {
      productos: 0,
      clientes: 0,
      proveedores: 0,
      ventas: 0,
      psico: 0
    };

    if (proveedores && proveedores.length) {
      for (const p of proveedores) {
        await this.upsertProveedor(p);
        results.proveedores++;
      }
    }

    if (productos && productos.length) {
      await this.upsertProductosBatch(productos);
      results.productos = productos.length;
    }

    if (clientes && clientes.length) {
      for (const c of clientes) {
        await this.upsertCliente(c);
        results.clientes++;
      }
    }

    if (ventas && ventas.length) {
      for (const v of ventas) {
        await this.insertVenta(v);
        results.ventas++;
      }
    }

    if (libroPsico && libroPsico.length) {
      for (const lp of libroPsico) {
        await this.insertLibroPsico(lp);
        results.psico++;
      }
    }

    if (consecutivo) {
      await this.updateConsecutivo(consecutivo);
    }

    return results;
  }
};
