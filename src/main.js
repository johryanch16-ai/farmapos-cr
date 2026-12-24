import {
  PRODUCTOS_DB,
  CLIENTES_DB,
  PROVEEDORES_DB,
  VENTAS_HISTORIAL_DB,
  LIBRO_PSICOTROPICOS_DB,
  PROVINCIAS_CR,
  CODIGOS_CABYS_COMUNES,
  TIPO_CAMBIO_BCCR,
  SUCURSAL_INFO
} from './data.js';

import {
  getSupabaseConfig,
  setSupabaseConfig,
  clearSupabaseConfig,
  testConnection,
  dbService
} from './supabase.js';

// ----------------- Persistencia Local (LocalStorage v4.4) -----------------
const STORAGE_KEYS = {
  PRODUCTOS: 'farmapos_cr_productos_v44',
  CLIENTES: 'farmapos_cr_clientes_v44',
  PROVEEDORES: 'farmapos_cr_proveedores_v44',
  VENTAS: 'farmapos_cr_ventas_v44',
  PSICO: 'farmapos_cr_psico_v44',
  CONSECUTIVO: 'farmapos_cr_consecutivo_v44'
};

function loadFromStorage(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return structuredClone(fallback);
    return JSON.parse(raw);
  } catch {
    return structuredClone(fallback);
  }
}

function saveToStorage(key, data) {
  try {
    localStorage.setItem(key, JSON.stringify(data));
  } catch (e) {
    console.error('Error guardando en localStorage:', e);
  }
}

// Estado global de la aplicación POS
const state = {
  currentView: 'pos-nuevo', // 'pos-nuevo' (por defecto) | 'pos' | 'proveeduria' | 'clientes' | 'analisis'
  productos: loadFromStorage(STORAGE_KEYS.PRODUCTOS, PRODUCTOS_DB),
  clientes: loadFromStorage(STORAGE_KEYS.CLIENTES, CLIENTES_DB),
  proveedores: loadFromStorage(STORAGE_KEYS.PROVEEDORES, PROVEEDORES_DB),
  ventas: loadFromStorage(STORAGE_KEYS.VENTAS, VENTAS_HISTORIAL_DB),
  libroPsico: loadFromStorage(STORAGE_KEYS.PSICO, LIBRO_PSICOTROPICOS_DB),
  cart: [],
  heldTickets: [], // Ventas puestas en espera en mostrador
  extraDiscountPct: 0,
  selectedCustomer: null, // null = Genérico de contado
  tipoDocumento: '04', // 04: Tiquete Electrónico, 01: Factura Electrónica
  isOnline: true,
  consecutivoActual: Number(localStorage.getItem(STORAGE_KEYS.CONSECUTIVO)) || 105,
  activeFilter: 'TODOS',
  selectedPaymentMethod: '01'
};

// ----------------- Utilidades & Formato Fiscal -----------------
function formatColones(amount) {
  return new Intl.NumberFormat('es-CR', {
    style: 'currency',
    currency: 'CRC',
    minimumFractionDigits: 2
  }).format(Number(amount) || 0);
}

function formatUSD(amount) {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2
  }).format(Number(amount) || 0);
}

function calcularDiasYSemaforo(fechaVencimientoStr) {
  const hoy = new Date();
  const vence = new Date(fechaVencimientoStr + 'T00:00:00');
  const diffTime = vence - hoy;
  const dias = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
  let semaforo = 'VERDE';
  if (dias <= 30) {
    semaforo = 'ROJO';
  } else if (dias <= 90) {
    semaforo = 'AMARILLO';
  }
  return { dias_para_vencer: Math.max(0, dias), semaforo };
}

function getStockTotalProducto(prod) {
  if (!prod.lotes || prod.lotes.length === 0) return 0;
  return prod.lotes.reduce((acc, l) => acc + (Number(l.stock) || 0), 0);
}

function getProductosFaltantes() {
  return state.productos.filter(p => {
    const stock = getStockTotalProducto(p);
    const min = Number(p.punto_reorden) || 10;
    return stock <= min;
  });
}

function updateGlobalShortageBadges() {
  const faltantes = getProductosFaltantes();
  const navBadge = document.getElementById('nav-badge-faltantes');
  if (navBadge) {
    navBadge.textContent = faltantes.length;
    navBadge.style.display = faltantes.length > 0 ? 'inline-block' : 'none';
  }
  const chipBajo = document.getElementById('chip-bajo-stock');
  if (chipBajo) {
    chipBajo.textContent = `⚠️ Bajo Límite Stock (${faltantes.length})`;
  }
}

function getTipoIdLabel(tipoId) {
  const map = {
    '01': 'Cédula Física (01)',
    '02': 'Cédula Jurídica (02)',
    '03': 'DIMEX (03)',
    '04': 'NITE (04)',
    '05': 'Extranjero (05)'
  };
  return map[tipoId] || 'Cédula Física (01)';
}

function getCondicionVentaLabel(cod) {
  const map = {
    '01': 'Contado (01)',
    '02': 'Crédito (02)',
    '03': 'Consignación (03)',
    '04': 'Apartado (04)'
  };
  return map[cod] || 'Contado (01)';
}

function getMetodoPagoLabel(cod) {
  const map = {
    '01': 'Efectivo',
    '02': 'Tarjeta',
    '04': 'SINPE Móvil',
    '05': 'Crédito/Fianza'
  };
  return map[cod] || 'Efectivo';
}

function getCodigoTarifaIvaDGT(tarifa) {
  const t = Number(tarifa);
  if (t === 0) return '01';
  if (t === 1) return '02';
  if (t === 2) return '03';
  if (t === 4) return '04';
  return '08';
}

// Generador oficial de la Clave Numérica de 50 dígitos Hacienda v4.3
function generarClaveHacienda(tipoDoc) {
  const now = new Date();
  const codPais = "506";
  const dia = String(now.getDate()).padStart(2, '0');
  const mes = String(now.getMonth() + 1).padStart(2, '0');
  const ano = String(now.getFullYear()).slice(-2);

  const cedulaLimpia = SUCURSAL_INFO.cedula_juridica.replace(/-/g, '').padStart(12, '0');

  state.consecutivoActual++;
  localStorage.setItem(STORAGE_KEYS.CONSECUTIVO, String(state.consecutivoActual));
  const consecutivo = `00100001${tipoDoc}${String(state.consecutivoActual).padStart(10, '0')}`;

  const codSeguridad = String(Math.floor(10000000 + Math.random() * 90000000));
  const sit = state.isOnline ? '1' : '2';

  const clave50 = `${codPais}${dia}${mes}${ano}${cedulaLimpia}${consecutivo}${sit}${codSeguridad}`;
  return { clave: clave50, consecutivo };
}

// ----------------- Navegación entre Vistas -----------------
function switchView(viewName) {
  state.currentView = viewName;

  document.querySelectorAll('.view-section').forEach(sec => sec.classList.remove('active'));
  const targetSection = document.getElementById(`view-${viewName}`);
  if (targetSection) targetSection.classList.add('active');

  document.querySelectorAll('.nav-module-tab').forEach(btn => {
    const targetView = btn.getAttribute('data-view');
    const isActive =
      targetView === viewName ||
      (targetView === 'pos' && ['proveeduria', 'clientes', 'analisis'].includes(viewName));
    btn.classList.toggle('active', isActive);
  });

  // Mostrar pestañas secundarias clásicas únicamente al usar el POS Clásico
  const isClassicMode = viewName !== 'pos-nuevo';
  document.querySelectorAll('.classic-only-tab').forEach(btn => {
    btn.style.display = isClassicMode ? 'inline-flex' : 'none';
  });

  updateGlobalShortageBadges();

  if (viewName === 'pos') {
    renderProducts(fuzzySearch(document.getElementById('search-input')?.value || ''));
    renderCart();
    setTimeout(() => document.getElementById('search-input')?.focus(), 80);
  } else if (viewName === 'proveeduria') {
    renderProveeduriaView();
  } else if (viewName === 'clientes') {
    renderClientesView();
  } else if (viewName === 'analisis') {
    renderAnalisisView();
  } else if (viewName === 'pos-nuevo') {
    import('./pos-nuevo/mountPosNuevo.jsx').then(({ mountPosNuevo }) => {
      mountPosNuevo();
    });
  }
}

// ----------------- Búsqueda Difusa (Fuzzy Search en memoria) -----------------
function fuzzySearch(query) {
  const cleanQ = (query || '').toLowerCase().trim();
  if (!cleanQ) return state.productos;

  return state.productos.filter(p => {
    const nombre = (p.nombre_comercial || '').toLowerCase();
    const mol = (p.principio_activo || '').toLowerCase();
    const matchName = nombre.includes(cleanQ);
    const matchMol = mol.includes(cleanQ);
    const matchBarra = (p.codigo_barras || '').includes(cleanQ);
    const matchCabys = (p.codigo_cabys || '').includes(cleanQ);
    const matchLab = (p.laboratorio || '').toLowerCase().includes(cleanQ);
    const matchSku = (p.codigo_interno || '').toLowerCase().includes(cleanQ);

    const words = cleanQ.split(' ');
    const matchWords = words.every(w =>
      nombre.includes(w) ||
      mol.includes(w)
    );

    return matchName || matchMol || matchBarra || matchCabys || matchLab || matchSku || matchWords;
  });
}

// ----------------- Renderizado del Catálogo de Productos (Mostrador POS) -----------------
function renderProducts(productsToRender) {
  const container = document.getElementById('products-list');
  if (!container) return;

  updateGlobalShortageBadges();

  let filtered = productsToRender;
  if (state.activeFilter === 'ANALGESICOS') {
    filtered = filtered.filter(p => {
      const mol = (p.principio_activo || '').toLowerCase();
      return (
        mol.includes('ibuprofeno') ||
        mol.includes('paracetamol') ||
        mol.includes('dexketoprofeno') ||
        mol.includes('diclofenaco') ||
        (p.codigo_cabys || '').startsWith('3526003')
      );
    });
  } else if (state.activeFilter === 'ANTIBIOTICOS') {
    filtered = filtered.filter(p => {
      const mol = (p.principio_activo || '').toLowerCase();
      return (
        mol.includes('amoxicilina') ||
        mol.includes('azitromicina') ||
        mol.includes('cefalexina') ||
        (p.codigo_cabys || '').startsWith('3526001')
      );
    });
  } else if (state.activeFilter === 'CONTROLADOS') {
    filtered = filtered.filter(p => (p.categoria_control || '').includes('PSICOTROPICO') || p.requiere_receta);
  } else if (state.activeFilter === 'DERMO') {
    filtered = filtered.filter(p => Number(p.tarifa_iva) === 13);
  } else if (state.activeFilter === 'BAJO_STOCK') {
    filtered = filtered.filter(p => getStockTotalProducto(p) <= (Number(p.punto_reorden) || 10));
  }

  if (filtered.length === 0) {
    container.innerHTML = `
      <div style="text-align: center; padding: 40px 20px; color: var(--text-muted); background: #fff; border-radius: 12px; border: 1px solid var(--border-subtle);">
        <p style="font-size: 24px; margin-bottom: 8px;">🔍</p>
        <p style="font-size: 14px; font-weight: 600; color: var(--text-primary);">No se encontraron medicamentos ni productos coincidentes.</p>
        <p style="font-size: 12px; margin-top: 4px;">Verifique el filtro seleccionado o agregue el producto en <b>Proveeduría [F5]</b>.</p>
      </div>
    `;
    return;
  }

  container.innerHTML = filtered.map((prod, index) => {
    const sortedLotes = [...(prod.lotes || [])].sort((a, b) => new Date(a.fecha_vencimiento) - new Date(b.fecha_vencimiento));
    const loteFefo = sortedLotes[0] || { numero_lote: 'S/L', fecha_vencimiento: 'N/A', stock: 0, dias_para_vencer: 0, semaforo: 'ROJO' };
    const totalStock = getStockTotalProducto(prod);
    const minStock = Number(prod.punto_reorden) || 10;
    const maxStock = Number(prod.stock_maximo) || (minStock * 3);
    const isLowStock = totalStock <= minStock;

    let badgeControl = `<span class="badge badge-libre">Libre Venta</span>`;
    if (prod.categoria_control === 'PSICOTROPICO_LISTA_2') {
      badgeControl = `<span class="badge badge-psico">Psicotrópico Controlado</span>`;
    } else if (prod.requiere_receta) {
      badgeControl = `<span class="badge badge-receta">Receta Médica</span>`;
    }

    const semaforoClass = loteFefo.semaforo ? `fefo-${loteFefo.semaforo.toLowerCase()}` : 'fefo-verde';
    const diasVence = loteFefo.dias_para_vencer ?? 'N/A';

    return `
      <div class="product-card ${index === 0 ? 'focused' : ''} ${isLowStock ? 'low-stock-card' : ''}" data-id="${prod.id}">
        <div class="product-main-info">
          <div class="product-title-row">
            <span class="product-name">${prod.nombre_comercial}</span>
            <span class="badge badge-iva">IVA ${prod.tarifa_iva}%</span>
            ${badgeControl}
            ${isLowStock
              ? `<span class="badge badge-psico" title="Pasó el límite mínimo (${minStock})">⚠️ Stock Bajo: ${totalStock} (Mín: ${minStock})</span>`
              : `<span class="cabys-tag">Stock: <b>${totalStock}</b> <small style="color:var(--text-muted);">[${minStock}-${maxStock}]</small></span>`
            }
          </div>
          <div class="product-molecule">
            ${prod.principio_activo} • ${prod.concentracion} (${prod.forma_farmaceutica})
          </div>
          <div class="product-meta-row">
            <span class="cabys-tag">CABYS: ${prod.codigo_cabys}</span>
            <span class="location-tag">📍 ${prod.ubicacion_anaquel}</span>
            <span class="fefo-pill ${semaforoClass}">
              ⏳ Lote: ${loteFefo.numero_lote} (Vence: ${loteFefo.fecha_vencimiento} • ${diasVence}d)
            </span>
          </div>
        </div>

        <div class="product-action-section">
          <div class="product-price">${formatColones(prod.precio_venta)}</div>
          <div style="display: flex; gap: 6px;">
            ${(prod.sustitutos_ids && prod.sustitutos_ids.length > 0) ? `
              <button class="btn-bioeq" data-bioeq="${prod.id}" title="Ver genéricos equivalentes">
                🔄 Genéricos
              </button>
            ` : ''}
            <button class="btn-add-item" data-add="${prod.id}">
              ➕ Agregar [Enter]
            </button>
          </div>
        </div>
      </div>
    `;
  }).join('');

  container.querySelectorAll('[data-add]').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      addToCart(btn.getAttribute('data-add'));
    });
  });

  container.querySelectorAll('[data-bioeq]').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      openBioeqModal(btn.getAttribute('data-bioeq'));
    });
  });

  container.querySelectorAll('.product-card').forEach(card => {
    card.addEventListener('click', () => {
      addToCart(card.getAttribute('data-id'));
    });
  });
}

// ----------------- Lógica del Carrito, Espera de Tickets y Regla FEFO -----------------
function addToCart(productId, qtyToAdd = 1) {
  const prod = state.productos.find(p => p.id === productId);
  if (!prod) return;

  const sortedLotes = [...(prod.lotes || [])].sort((a, b) => new Date(a.fecha_vencimiento) - new Date(b.fecha_vencimiento));
  const loteFefo = sortedLotes[0] || { id: 'lot-default', numero_lote: 'GENERAL', fecha_vencimiento: '2027-12-31', stock: 99 };

  const existing = state.cart.find(item => item.product.id === productId);
  if (existing) {
    existing.cantidad += qtyToAdd;
  } else {
    state.cart.push({
      product: prod,
      lote: loteFefo,
      cantidad: qtyToAdd
    });
  }

  renderCart();
  document.getElementById('search-input')?.focus();
}

function updateCartQty(productId, delta) {
  const item = state.cart.find(i => i.product.id === productId);
  if (!item) return;

  item.cantidad += delta;
  if (item.cantidad <= 0) {
    state.cart = state.cart.filter(i => i.product.id !== productId);
  }
  renderCart();
}

function removeFromCart(productId) {
  state.cart = state.cart.filter(i => i.product.id !== productId);
  renderCart();
}

function holdCurrentTicket() {
  if (state.cart.length === 0) {
    alert('El ticket actual está vacío.');
    return;
  }
  const label = state.selectedCustomer ? state.selectedCustomer.nombre : `Cliente #${state.heldTickets.length + 1}`;
  state.heldTickets.push({
    id: 'hold-' + Date.now(),
    hora: new Date().toLocaleTimeString('es-CR', { hour: '2-digit', minute: '2-digit' }),
    label,
    cart: structuredClone(state.cart),
    selectedCustomer: structuredClone(state.selectedCustomer),
    tipoDocumento: state.tipoDocumento,
    extraDiscountPct: state.extraDiscountPct
  });
  state.cart = [];
  state.selectedCustomer = null;
  state.extraDiscountPct = 0;
  const discInput = document.getElementById('pos-extra-discount');
  if (discInput) discInput.value = '0';
  renderCart();
  renderHeldTicketsBar();
}

function restoreHeldTicket(holdId) {
  const idx = state.heldTickets.findIndex(h => h.id === holdId);
  if (idx === -1) return;
  const held = state.heldTickets[idx];
  state.heldTickets.splice(idx, 1);

  state.cart = held.cart;
  state.selectedCustomer = held.selectedCustomer;
  state.extraDiscountPct = held.extraDiscountPct || 0;
  setTipoDocumentoUI(held.tipoDocumento || '04');

  const discInput = document.getElementById('pos-extra-discount');
  if (discInput) discInput.value = String(state.extraDiscountPct);

  renderCart();
  renderHeldTicketsBar();
}

function renderHeldTicketsBar() {
  const bar = document.getElementById('held-tickets-bar');
  const countBadge = document.getElementById('held-count-badge');
  if (countBadge) countBadge.textContent = state.heldTickets.length;
  if (!bar) return;

  if (state.heldTickets.length === 0) {
    bar.style.display = 'none';
    return;
  }

  bar.style.display = 'flex';
  bar.innerHTML = `<span style="font-size: 12px; font-weight: 800; color: var(--brand-cyan-dark);">⏸️ Ventas en Espera:</span>` +
    state.heldTickets.map(h => `
      <button type="button" class="held-ticket-pill" data-restore-hold="${h.id}">
        <span>🕒 ${h.hora} • ${h.label} (${h.cart.length} ítem)</span>
        <span>↩️ Recuperar</span>
      </button>
    `).join('');

  bar.querySelectorAll('[data-restore-hold]').forEach(btn => {
    btn.addEventListener('click', () => restoreHeldTicket(btn.getAttribute('data-restore-hold')));
  });
}

function calculateTotals() {
  let subtotal = 0;
  let costoTotal = 0;
  let iva2 = 0;
  let iva13 = 0;
  let totalDescuento = 0;

  const convenioDesc = state.selectedCustomer?.convenio_descuento || 0;
  const extraDesc = Number(state.extraDiscountPct) || 0;
  const combinedDescPct = Math.min(60, convenioDesc + extraDesc);

  state.cart.forEach(item => {
    const itemSubtotal = item.product.precio_venta * item.cantidad;
    const itemCosto = (Number(item.product.precio_costo) || 0) * item.cantidad;
    const discount = itemSubtotal * (combinedDescPct / 100);
    const subtotalConDesc = itemSubtotal - discount;

    subtotal += itemSubtotal;
    costoTotal += itemCosto;
    totalDescuento += discount;

    const tarifa = Number(item.product.tarifa_iva) || 0;
    if (tarifa === 13) {
      iva13 += subtotalConDesc * 0.13;
    } else if (tarifa > 0) {
      iva2 += subtotalConDesc * (tarifa / 100);
    }
  });

  const ventaNeta = subtotal - totalDescuento;
  const gananciaEstimada = ventaNeta - costoTotal;
  const totalCRC = ventaNeta + iva2 + iva13;
  const totalUSD = totalCRC / TIPO_CAMBIO_BCCR.venta;

  return { subtotal, costoTotal, totalDescuento, iva2, iva13, totalCRC, totalUSD, gananciaEstimada };
}

function updateSelectedCustomerBanner() {
  const nameEl = document.getElementById('current-customer-name');
  const detailsEl = document.getElementById('current-customer-details');
  if (!nameEl || !detailsEl) return;

  if (!state.selectedCustomer) {
    nameEl.textContent = 'Cliente de Contado (Genérico)';
    detailsEl.textContent = 'Cédula: No especificada • Sin convenio';
  } else {
    const c = state.selectedCustomer;
    nameEl.textContent = `${c.nombre}`;
    detailsEl.textContent = `ID: ${c.identificacion} • ${c.email} • ${c.convenio || 'Sin convenio'}`;
  }
}

function setTipoDocumentoUI(tipo) {
  state.tipoDocumento = tipo;
  document.querySelectorAll('.type-btn').forEach(b => {
    b.classList.toggle('active', b.getAttribute('data-type') === tipo);
  });
}

function renderCart() {
  const tbody = document.getElementById('cart-items-tbody');
  if (!tbody) return;

  updateSelectedCustomerBanner();

  if (state.cart.length === 0) {
    tbody.innerHTML = `
      <tr>
        <td colspan="5" style="text-align: center; padding: 40px 10px; color: var(--text-muted);">
          El ticket está vacío.<br>
          <span style="font-size: 11px;">Escanee un código de barras o busque productos con <b>[F1]</b></span>
        </td>
      </tr>
    `;
  } else {
    tbody.innerHTML = state.cart.map(item => `
      <tr>
        <td>
          <div class="qty-controls">
            <button class="qty-btn" data-minus="${item.product.id}">-</button>
            <span class="qty-value">${item.cantidad}</span>
            <button class="qty-btn" data-plus="${item.product.id}">+</button>
          </div>
        </td>
        <td>
          <div class="item-name-cell">
            <span class="item-name-title">${item.product.nombre_comercial}</span>
            <span class="item-lote-info">Lote FEFO: ${item.lote.numero_lote} (Exp: ${item.lote.fecha_vencimiento})</span>
          </div>
        </td>
        <td style="text-align: center; font-family: var(--font-mono); font-weight: 700;">${item.product.tarifa_iva}%</td>
        <td class="item-price-cell">${formatColones(item.product.precio_venta * item.cantidad)}</td>
        <td>
          <button class="btn-remove-line" data-del="${item.product.id}">✕</button>
        </td>
      </tr>
    `).join('');

    tbody.querySelectorAll('[data-minus]').forEach(b => {
      b.addEventListener('click', () => updateCartQty(b.getAttribute('data-minus'), -1));
    });
    tbody.querySelectorAll('[data-plus]').forEach(b => {
      b.addEventListener('click', () => updateCartQty(b.getAttribute('data-plus'), 1));
    });
    tbody.querySelectorAll('[data-del]').forEach(b => {
      b.addEventListener('click', () => removeFromCart(b.getAttribute('data-del')));
    });
  }

  const totals = calculateTotals();
  document.getElementById('summary-subtotal').textContent = formatColones(totals.subtotal);
  document.getElementById('summary-iva2').textContent = formatColones(totals.iva2);
  document.getElementById('summary-iva13').textContent = formatColones(totals.iva13);
  document.getElementById('summary-total-crc').textContent = formatColones(totals.totalCRC);
  document.getElementById('summary-total-usd').textContent = `≈ ${formatUSD(totals.totalUSD)} USD`;

  const profitEl = document.getElementById('summary-profit-preview');
  if (profitEl) {
    profitEl.textContent = `${formatColones(totals.gananciaEstimada)}`;
  }

  const discountRow = document.getElementById('discount-row');
  if (totals.totalDescuento > 0) {
    discountRow.style.display = 'flex';
    document.getElementById('summary-discount').textContent = `-${formatColones(totals.totalDescuento)}`;
  } else {
    discountRow.style.display = 'none';
  }
}

// =========================================================================
// MÓDULO 2: PROVEEDURÍA, RANGO DE INVENTARIO Y PRODUCTOS FALTANTES
// =========================================================================

function populateProveeduriaSelects() {
  const provSelect = document.getElementById('prod-proveedor');
  const filterProv = document.getElementById('prov-filter-supplier');
  if (provSelect) {
    provSelect.innerHTML = state.proveedores.map(p =>
      `<option value="${p.id}">${p.nombre_comercial} (${p.cedula_juridica})</option>`
    ).join('');
  }
  if (filterProv) {
    const currentVal = filterProv.value || 'TODOS';
    filterProv.innerHTML = `<option value="TODOS">Todos los Proveedores (${state.proveedores.length})</option>` +
      state.proveedores.map(p => `<option value="${p.id}">${p.nombre_comercial}</option>`).join('');
    filterProv.value = currentVal;
  }

  const cabysPreset = document.getElementById('prod-cabys-preset');
  if (cabysPreset && cabysPreset.options.length <= 1) {
    cabysPreset.innerHTML = `<option value="">-- Seleccionar categoría CABYS sugerida o digitar manualmente abajo --</option>` +
      CODIGOS_CABYS_COMUNES.map(c =>
        `<option value="${c.codigo}|${c.iva}">${c.codigo} — ${c.descripcion}</option>`
      ).join('');
  }

  const skuInput = document.getElementById('prod-codigo-interno');
  const editId = document.getElementById('prod-edit-id')?.value;
  if (skuInput && !skuInput.value && !editId) {
    const nextNum = String(state.productos.length + 1).padStart(3, '0');
    skuInput.value = `MED-${nextNum}`;
  }

  const venceInput = document.getElementById('prod-lote-vence');
  if (venceInput && !venceInput.value) {
    const nextYear = new Date();
    nextYear.setFullYear(nextYear.getFullYear() + 1);
    venceInput.value = nextYear.toISOString().slice(0, 10);
  }
}

function updatePricePreviewFromCostOrMargin(source) {
  const costoInput = document.getElementById('prod-precio-costo');
  const margenInput = document.getElementById('prod-margen');
  const ventaInput = document.getElementById('prod-precio-venta');
  const ivaSelect = document.getElementById('prod-tarifa-iva');
  const previewEl = document.getElementById('prod-precio-final-preview');

  if (!costoInput || !margenInput || !ventaInput || !ivaSelect || !previewEl) return;

  const costo = parseFloat(costoInput.value) || 0;
  let margen = parseFloat(margenInput.value) || 0;
  let venta = parseFloat(ventaInput.value) || 0;
  const iva = parseFloat(ivaSelect.value) || 0;

  if (source === 'costo' || source === 'margen') {
    if (costo > 0) {
      venta = Math.round(costo * (1 + margen / 100));
      ventaInput.value = venta;
    }
  } else if (source === 'venta') {
    if (costo > 0 && venta > 0) {
      margen = ((venta - costo) / costo) * 100;
      margenInput.value = margen.toFixed(1);
    }
  }

  const precioFinalConIva = venta * (1 + iva / 100);
  previewEl.textContent = `${formatColones(precioFinalConIva)} ( Neto: ${formatColones(venta)} + IVA ${iva}% )`;
}

function resetProductForm() {
  const form = document.getElementById('form-proveeduria-producto');
  if (!form) return;
  form.reset();
  document.getElementById('prod-edit-id').value = '';
  document.getElementById('prov-form-title').textContent = '📦 Registro de Producto en Proveeduría';
  document.getElementById('btn-submit-prod').innerHTML = '💾 GUARDAR PRODUCTO Y RANGO DE INVENTARIO';

  const nextNum = String(state.productos.length + 1).padStart(3, '0');
  document.getElementById('prod-codigo-interno').value = `MED-${nextNum}`;

  const nextYear = new Date();
  nextYear.setFullYear(nextYear.getFullYear() + 1);
  document.getElementById('prod-lote-vence').value = nextYear.toISOString().slice(0, 10);
  document.getElementById('prod-margen').value = '40';
  document.getElementById('prod-stock-inicial').value = '25';
  document.getElementById('prod-punto-reorden').value = '12';
  document.getElementById('prod-stock-maximo').value = '60';
  updatePricePreviewFromCostOrMargin('costo');
}

function loadProductIntoForm(prodId) {
  const prod = state.productos.find(p => p.id === prodId);
  if (!prod) return;

  document.getElementById('prod-edit-id').value = prod.id;
  document.getElementById('prov-form-title').textContent = `✏️ Editando: ${prod.nombre_comercial}`;
  document.getElementById('btn-submit-prod').innerHTML = '💾 ACTUALIZAR PRODUCTO Y RANGO';

  document.getElementById('prod-codigo-barras').value = prod.codigo_barras || '';
  document.getElementById('prod-codigo-interno').value = prod.codigo_interno || '';
  document.getElementById('prod-unidad-medida').value = prod.unidad_medida || 'Unid';
  document.getElementById('prod-nombre-comercial').value = prod.nombre_comercial || '';
  document.getElementById('prod-principio-activo').value = prod.principio_activo || '';
  document.getElementById('prod-concentracion').value = prod.concentracion || '';
  document.getElementById('prod-forma').value = prod.forma_farmaceutica || '';
  document.getElementById('prod-registro-sanitario').value = prod.registro_sanitario || '';

  if (prod.proveedor_id) {
    document.getElementById('prod-proveedor').value = prod.proveedor_id;
  }
  document.getElementById('prod-laboratorio').value = prod.laboratorio || '';
  document.getElementById('prod-categoria-control').value = prod.categoria_control || 'LIBRE_VENTA';
  document.getElementById('prod-ubicacion').value = prod.ubicacion_anaquel || '';
  document.getElementById('prod-codigo-cabys').value = prod.codigo_cabys || '';
  document.getElementById('prod-tarifa-iva').value = String(Number(prod.tarifa_iva));

  document.getElementById('prod-precio-costo').value = prod.precio_costo;
  document.getElementById('prod-precio-venta').value = prod.precio_venta;
  updatePricePreviewFromCostOrMargin('venta');

  const firstLote = (prod.lotes && prod.lotes[0]) || { numero_lote: 'L-2026-01', fecha_vencimiento: '2027-12-31', stock: 0 };
  document.getElementById('prod-lote-num').value = firstLote.numero_lote;
  document.getElementById('prod-lote-vence').value = firstLote.fecha_vencimiento;
  document.getElementById('prod-stock-inicial').value = getStockTotalProducto(prod);
  document.getElementById('prod-punto-reorden').value = prod.punto_reorden || 10;
  document.getElementById('prod-stock-maximo').value = prod.stock_maximo || 50;
}

function renderShortageAlertPanel() {
  const panel = document.getElementById('prov-shortage-panel');
  const grid = document.getElementById('prov-shortage-grid');
  if (!panel || !grid) return;

  const faltantes = getProductosFaltantes();
  if (faltantes.length === 0) {
    panel.style.display = 'none';
    return;
  }

  panel.style.display = 'flex';
  grid.innerHTML = faltantes.map(prod => {
    const tenemos = getStockTotalProducto(prod);
    const min = Number(prod.punto_reorden) || 10;
    const max = Number(prod.stock_maximo) || (min * 3);
    const pedirSugerido = Math.max(1, max - tenemos);
    const costoReposicion = pedirSugerido * (Number(prod.precio_costo) || 0);

    return `
      <div class="shortage-item-card">
        <div class="shortage-item-top">
          <div>
            <div class="shortage-prod-title">${prod.nombre_comercial} <span style="font-size: 11px; color: var(--brand-cyan);">(${prod.concentracion})</span></div>
            <div class="shortage-prod-sup">🏢 ${prod.proveedor_nombre || 'CEFA Central'} • 📍 ${prod.ubicacion_anaquel}</div>
          </div>
          <span class="badge badge-psico">${tenemos === 0 ? 'AGOTADO' : 'BAJO LÍMITE'}</span>
        </div>

        <div class="shortage-metrics-bar">
          <div class="shortage-metric-box">
            <span>Tenemos</span>
            <strong style="color: var(--brand-rose);">${tenemos}</strong>
          </div>
          <div class="shortage-metric-box">
            <span>Límite Mín / Máx</span>
            <strong style="color: var(--text-primary);">${min} / ${max}</strong>
          </div>
          <div class="shortage-metric-box">
            <span>Faltan (A Pedir)</span>
            <strong style="color: var(--brand-cyan);">+${pedirSugerido}</strong>
          </div>
        </div>

        <div style="display: flex; justify-content: space-between; align-items: center; font-size: 11.5px;">
          <span style="color: var(--text-secondary);">Costo reposición: <b class="font-mono">${formatColones(costoReposicion)}</b></span>
          <button type="button" class="btn-table-action assign" data-quick-restock="${prod.id}" data-qty="${pedirSugerido}">
            📥 Abastecer +${pedirSugerido}
          </button>
        </div>
      </div>
    `;
  }).join('');

  grid.querySelectorAll('[data-quick-restock]').forEach(btn => {
    btn.addEventListener('click', () => {
      const prodId = btn.getAttribute('data-quick-restock');
      const qty = Number(btn.getAttribute('data-qty')) || 20;
      openIngresoLoteModal(prodId, qty);
    });
  });
}

function renderProveeduriaView() {
  populateProveeduriaSelects();
  updateGlobalShortageBadges();
  renderShortageAlertPanel();

  const totalProds = state.productos.length;
  let totalUnits = 0;
  let totalCostoInventario = 0;
  const faltantes = getProductosFaltantes();

  state.productos.forEach(p => {
    const stockProd = getStockTotalProducto(p);
    totalUnits += stockProd;
    totalCostoInventario += stockProd * (Number(p.precio_costo) || 0);
  });

  document.getElementById('kpi-prov-total-prods').textContent = totalProds;
  document.getElementById('kpi-prov-total-units').textContent = totalUnits;
  document.getElementById('kpi-prov-valor-costo').textContent = `Costo inventario: ${formatColones(totalCostoInventario)}`;
  document.getElementById('kpi-prov-alertas').textContent = faltantes.length;
  document.getElementById('kpi-prov-suplidores').textContent = state.proveedores.length;

  const query = (document.getElementById('prov-search-input')?.value || '').toLowerCase().trim();
  const supFilter = document.getElementById('prov-filter-supplier')?.value || 'TODOS';
  const stockStatusFilter = document.getElementById('prov-filter-stock-status')?.value || 'TODOS';

  const list = state.productos.filter(p => {
    const matchSup = supFilter === 'TODOS' || p.proveedor_id === supFilter;
    if (!matchSup) return false;

    const totalStock = getStockTotalProducto(p);
    const min = Number(p.punto_reorden) || 10;
    if (stockStatusFilter === 'FALTANTES' && totalStock > min) return false;
    if (stockStatusFilter === 'OPTIMO' && totalStock <= min) return false;

    if (!query) return true;
    return (
      p.nombre_comercial.toLowerCase().includes(query) ||
      p.principio_activo.toLowerCase().includes(query) ||
      (p.codigo_barras || '').includes(query) ||
      (p.codigo_interno || '').toLowerCase().includes(query) ||
      (p.codigo_cabys || '').includes(query) ||
      (p.laboratorio || '').toLowerCase().includes(query) ||
      (p.proveedor_nombre || '').toLowerCase().includes(query)
    );
  });

  const tbody = document.getElementById('prov-inventory-tbody');
  if (!tbody) return;

  tbody.innerHTML = list.map(prod => {
    const sortedLotes = [...(prod.lotes || [])].sort((a, b) => new Date(a.fecha_vencimiento) - new Date(b.fecha_vencimiento));
    const loteFefo = sortedLotes[0] || { numero_lote: 'S/L', fecha_vencimiento: 'N/A', stock: 0, dias_para_vencer: 0, semaforo: 'ROJO' };
    const totalStock = getStockTotalProducto(prod);
    const minLimit = Number(prod.punto_reorden) || 10;
    const maxLimit = Number(prod.stock_maximo) || (minLimit * 3);
    const bajoReorden = totalStock <= minLimit;
    const faltanUnidades = Math.max(0, maxLimit - totalStock);
    const pctBarra = Math.min(100, Math.round((totalStock / maxLimit) * 100));
    const semaforoClass = loteFefo.semaforo ? `fefo-${loteFefo.semaforo.toLowerCase()}` : 'fefo-verde';
    const margen = prod.precio_costo > 0
      ? (((prod.precio_venta - prod.precio_costo) / prod.precio_costo) * 100).toFixed(1)
      : '0.0';

    return `
      <tr style="${bajoReorden ? 'background: #fffafb;' : ''}">
        <td style="font-family: var(--font-mono); font-size: 11px;">
          <b style="color: var(--text-primary);">${prod.codigo_interno || 'S/C'}</b><br>
          <span style="color: var(--text-muted);">EAN: ${prod.codigo_barras}</span><br>
          <span style="color: var(--brand-cyan);">CABYS: ${prod.codigo_cabys}</span>
        </td>
        <td>
          <div style="font-weight: 800; color: var(--text-primary); font-size: 13px;">${prod.nombre_comercial}</div>
          <div style="font-size: 11.5px; color: var(--brand-cyan); font-weight: 600;">${prod.principio_activo} • ${prod.concentracion}</div>
          <div style="font-size: 11px; color: var(--text-muted);">${prod.forma_farmaceutica} • 📍 ${prod.ubicacion_anaquel}</div>
        </td>
        <td>
          <div style="font-weight: 700; color: var(--text-primary);">${prod.proveedor_nombre || 'CEFA Central Farmacéutica'}</div>
          <div style="font-size: 11px; color: var(--text-secondary);">Lab: ${prod.laboratorio} ${prod.registro_sanitario ? `• Reg: ${prod.registro_sanitario}` : ''}</div>
        </td>
        <td>
          <span class="fefo-pill ${semaforoClass}">
            ${loteFefo.numero_lote} • ${loteFefo.fecha_vencimiento}
          </span>
          <div style="font-size: 10.5px; color: var(--text-muted); margin-top: 3px;">
            ${prod.lotes?.length || 1} lote(s) • Vence en ${loteFefo.dias_para_vencer} días
          </div>
        </td>
        <td style="text-align: center; font-family: var(--font-mono);">
          <div style="font-size: 15px; font-weight: 800; color: ${bajoReorden ? 'var(--brand-rose)' : 'var(--brand-emerald)'};">
            Tenemos: ${totalStock}
          </div>
          <div style="font-size: 10.5px; color: var(--text-secondary);">
            Rango: <b>Mín ${minLimit}</b> / <b>Máx ${maxLimit}</b>
          </div>
          <div class="stock-range-bar">
            <div class="stock-range-fill" style="width: ${pctBarra}%; background: ${bajoReorden ? 'var(--brand-rose)' : 'var(--brand-cyan)'};"></div>
          </div>
          ${bajoReorden ? `<div style="font-size: 10px; font-weight: 800; color: var(--brand-rose); margin-top: 2px;">🚨 Faltan ${faltanUnidades} p/ óptimo</div>` : ''}
        </td>
        <td style="text-align: right; font-family: var(--font-mono);">
          <div style="font-weight: 800; color: var(--text-primary); font-size: 13px;">Venta: ${formatColones(prod.precio_venta)}</div>
          <div style="font-size: 11px; color: var(--text-secondary);">Costo: ${formatColones(prod.precio_costo)}</div>
          <span class="badge badge-libre" style="font-size: 9.5px;">Utilidad +${margen}% • IVA ${prod.tarifa_iva}%</span>
        </td>
        <td style="text-align: center;">
          <div class="action-btn-group">
            ${bajoReorden ? `<button class="btn-table-action assign" data-prov-abastecer="${prod.id}" data-qty="${faltanUnidades}" title="Abastecer faltante">📥 +${faltanUnidades}</button>` : ''}
            <button class="btn-table-action assign" data-prov-to-pos="${prod.id}" title="Enviar al Mostrador POS">+ POS</button>
            <button class="btn-table-action" data-prov-edit="${prod.id}" title="Editar producto y rango">✏️</button>
            <button class="btn-table-action danger" data-prov-del="${prod.id}" title="Eliminar producto">🗑️</button>
          </div>
        </td>
      </tr>
    `;
  }).join('');

  tbody.querySelectorAll('[data-prov-abastecer]').forEach(btn => {
    btn.addEventListener('click', () => {
      openIngresoLoteModal(btn.getAttribute('data-prov-abastecer'), Number(btn.getAttribute('data-qty')) || 20);
    });
  });

  tbody.querySelectorAll('[data-prov-to-pos]').forEach(btn => {
    btn.addEventListener('click', () => {
      addToCart(btn.getAttribute('data-prov-to-pos'));
      switchView('pos');
    });
  });

  tbody.querySelectorAll('[data-prov-edit]').forEach(btn => {
    btn.addEventListener('click', () => {
      loadProductIntoForm(btn.getAttribute('data-prov-edit'));
    });
  });

  tbody.querySelectorAll('[data-prov-del]').forEach(btn => {
    btn.addEventListener('click', () => {
      const id = btn.getAttribute('data-prov-del');
      const prod = state.productos.find(p => p.id === id);
      if (prod && confirm(`¿Desea eliminar "${prod.nombre_comercial}" del catálogo de proveeduría?`)) {
        state.productos = state.productos.filter(p => p.id !== id);
        saveToStorage(STORAGE_KEYS.PRODUCTOS, state.productos);
        dbService.deleteProducto(id);
        renderProveeduriaView();
      }
    });
  });
}

// =========================================================================
// MÓDULO 3: CLIENTES Y RECEPTORES FACTURACIÓN ELECTRÓNICA CR (HACIENDA v4.3)
// =========================================================================

function populateProvinciasCantonesDistritos(selectedProv = '1', selectedCanton = '02', selectedDistrito = 'San Rafael') {
  const provSel = document.getElementById('cli-provincia');
  const cantonSel = document.getElementById('cli-canton');
  const distSel = document.getElementById('cli-distrito');
  if (!provSel || !cantonSel || !distSel) return;

  provSel.innerHTML = Object.entries(PROVINCIAS_CR).map(([cod, data]) =>
    `<option value="${cod}">${cod} - ${data.nombre}</option>`
  ).join('');
  provSel.value = selectedProv;

  const provData = PROVINCIAS_CR[selectedProv] || PROVINCIAS_CR['1'];
  cantonSel.innerHTML = Object.entries(provData.cantones).map(([cCod, cData]) =>
    `<option value="${cCod}">${cCod} - ${cData.nombre}</option>`
  ).join('');

  const validCanton = provData.cantones[selectedCanton] ? selectedCanton : Object.keys(provData.cantones)[0];
  cantonSel.value = validCanton;

  const distritosList = provData.cantones[validCanton]?.distritos || ['Centro'];
  distSel.innerHTML = distritosList.map(d => `<option value="${d}">${d}</option>`).join('');
  if (distritosList.includes(selectedDistrito)) {
    distSel.value = selectedDistrito;
  }
}

let cliRegistradoHacienda = false;

function setClienteRegistradoHacienda(isRegistered, codigoActividad = '') {
  cliRegistradoHacienda = Boolean(isRegistered);
  const btn = document.getElementById('btn-toggle-cli-hacienda');
  const label = document.getElementById('cli-hacienda-toggle-label');
  const wrap = document.getElementById('cli-hacienda-actividad-wrap');
  const inputCod = document.getElementById('cli-actividad-cod');
  const presetSel = document.getElementById('cli-actividad-preset');

  if (btn) {
    btn.classList.toggle('active', cliRegistradoHacienda);
    btn.setAttribute('aria-pressed', String(cliRegistradoHacienda));
  }
  if (label) {
    label.textContent = cliRegistradoHacienda
      ? '✓ Sí, registrado en Hacienda'
      : 'No registrado en Hacienda';
  }
  if (wrap) {
    wrap.style.display = cliRegistradoHacienda ? 'grid' : 'none';
  }
  if (inputCod) {
    inputCod.required = cliRegistradoHacienda;
    if (cliRegistradoHacienda) {
      inputCod.value = codigoActividad || inputCod.value || '477201';
      if (presetSel) {
        const matchOpt = Array.from(presetSel.options).find(opt => opt.value.startsWith(inputCod.value + '|'));
        if (matchOpt) presetSel.value = matchOpt.value;
      }
    } else {
      inputCod.value = '';
    }
  }
}

function resetClientForm() {
  const form = document.getElementById('form-cliente-fe');
  if (!form) return;
  form.reset();
  document.getElementById('cli-edit-id').value = '';
  document.getElementById('cli-form-title').textContent = '👥 Registro de Cliente (Receptor Factura Electrónica CR)';
  document.getElementById('btn-submit-cli').innerHTML = '💾 REGISTRAR CLIENTE PARA FACTURACIÓN ELECTRÓNICA';
  setClienteRegistradoHacienda(false);
  populateProvinciasCantonesDistritos('1', '02', 'San Rafael');
}

function loadClientIntoForm(cliId) {
  const cli = state.clientes.find(c => c.id === cliId);
  if (!cli) return;

  document.getElementById('cli-edit-id').value = cli.id;
  document.getElementById('cli-form-title').textContent = `✏️ Editando Receptor: ${cli.nombre}`;
  document.getElementById('btn-submit-cli').innerHTML = '💾 ACTUALIZAR RECEPTOR DE FACTURA ELECTRÓNICA';

  document.getElementById('cli-tipo-id').value = cli.tipo_id || '01';
  document.getElementById('cli-identificacion').value = cli.identificacion || '';
  document.getElementById('cli-nombre').value = cli.nombre || '';
  document.getElementById('cli-nombre-comercial').value = cli.nombre_comercial || '';
  const hasActividad = Boolean(cli.actividad_economica && cli.actividad_economica !== '000000');
  setClienteRegistradoHacienda(hasActividad, cli.actividad_economica || '');
  document.getElementById('cli-email').value = cli.email || '';
  document.getElementById('cli-email-copia').value = cli.email_copia || '';
  document.getElementById('cli-telefono').value = cli.telefono || '';

  populateProvinciasCantonesDistritos(
    cli.provincia_cod || '1',
    cli.canton_cod || '01',
    cli.distrito || 'San Rafael'
  );
  document.getElementById('cli-barrio').value = cli.barrio || '';
  document.getElementById('cli-otras-senas').value = cli.otras_senas || '';
  document.getElementById('cli-condicion-venta').value = cli.condicion_venta || '01';
  document.getElementById('cli-plazo-credito').value = cli.plazo_credito_dias || 0;
  document.getElementById('cli-diagnostico').value = cli.diagnostico_cronico || '';
}

function assignClientToPOS(cli) {
  state.selectedCustomer = cli;
  setTipoDocumentoUI('01');
  updateSelectedCustomerBanner();
  renderCart();
  switchView('pos');
}

function renderClientesView() {
  const totalCli = state.clientes.length;
  const fisicas = state.clientes.filter(c => c.tipo_id === '01').length;
  const juridicas = state.clientes.filter(c => c.tipo_id === '02').length;
  const conConvenio = state.clientes.filter(c => (c.convenio_descuento || 0) > 0).length;
  const cronicos = state.clientes.filter(c => c.es_cronico).length;

  document.getElementById('kpi-cli-total').textContent = totalCli;
  document.getElementById('kpi-cli-tipos').textContent = `${fisicas} Fís. / ${juridicas} Jur.`;
  document.getElementById('kpi-cli-convenios').textContent = conConvenio;
  document.getElementById('kpi-cli-cronicos').textContent = cronicos;

  const query = (document.getElementById('cli-search-input')?.value || '').toLowerCase().trim();
  const tipoFilter = document.getElementById('cli-filter-tipo')?.value || 'TODOS';

  const filtered = state.clientes.filter(c => {
    if (tipoFilter !== 'TODOS' && c.tipo_id !== tipoFilter) return false;
    if (!query) return true;
    return (
      (c.nombre || '').toLowerCase().includes(query) ||
      (c.nombre_comercial || '').toLowerCase().includes(query) ||
      (c.identificacion || '').toLowerCase().includes(query) ||
      (c.email || '').toLowerCase().includes(query) ||
      (c.telefono || '').toLowerCase().includes(query)
    );
  });

  const tbody = document.getElementById('cli-directory-tbody');
  if (!tbody) return;

  tbody.innerHTML = filtered.map(c => `
    <tr>
      <td style="font-family: var(--font-mono);">
        <div style="font-weight: 800; color: var(--text-primary); font-size: 13px;">${c.identificacion}</div>
        <span class="badge badge-iva" style="font-size: 10px;">${getTipoIdLabel(c.tipo_id)}</span>
      </td>
      <td>
        <div style="font-weight: 800; color: var(--text-primary); font-size: 13.5px;">${c.nombre}</div>
        ${c.nombre_comercial ? `<div style="font-size: 11.5px; color: var(--brand-cyan); font-weight: 600;">Comercial: ${c.nombre_comercial}</div>` : ''}
        <div style="font-size: 11px; color: var(--text-muted); font-family: var(--font-mono);">
          ${c.actividad_economica && c.actividad_economica !== '000000' ? `CIIU Hacienda: ${c.actividad_economica}` : 'Particular (No registrado en Hacienda)'}
        </div>
      </td>
      <td>
        <div style="font-weight: 600; color: var(--text-primary);">📧 ${c.email}</div>
        ${c.email_copia ? `<div style="font-size: 11px; color: var(--text-muted);">CC: ${c.email_copia}</div>` : ''}
        <div style="font-size: 11.5px; color: var(--brand-cyan); font-family: var(--font-mono); font-weight: 600;">📞 +506 ${c.telefono}</div>
      </td>
      <td>
        <div style="font-weight: 700; color: var(--text-primary);">${c.provincia || 'San José'}, ${c.canton || 'Escazú'}, ${c.distrito || 'San Rafael'}</div>
        <div style="font-size: 11px; color: var(--text-secondary); max-width: 240px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;" title="${c.otras_senas || ''}">
          📍 ${c.otras_senas || 'Dirección registrada'}
        </div>
      </td>
      <td>
        <span class="badge badge-libre">${c.convenio || 'Sin Convenio'}</span>
        <div style="font-size: 11px; color: var(--text-secondary); margin-top: 4px;">
          ${getCondicionVentaLabel(c.condicion_venta)} ${c.plazo_credito_dias > 0 ? `(${c.plazo_credito_dias} días)` : ''}
        </div>
      </td>
      <td style="text-align: center;">
        <div class="action-btn-group">
          <button class="btn-table-action assign" data-cli-facturar="${c.id}" title="Seleccionar para Factura Electrónica en POS">⚡ Facturar POS</button>
          <button class="btn-table-action" data-cli-edit="${c.id}" title="Editar datos fiscales del cliente">✏️</button>
          <button class="btn-table-action danger" data-cli-del="${c.id}" title="Eliminar cliente">🗑️</button>
        </div>
      </td>
    </tr>
  `).join('');

  tbody.querySelectorAll('[data-cli-facturar]').forEach(btn => {
    btn.addEventListener('click', () => {
      const cli = state.clientes.find(c => c.id === btn.getAttribute('data-cli-facturar'));
      if (cli) assignClientToPOS(cli);
    });
  });

  tbody.querySelectorAll('[data-cli-edit]').forEach(btn => {
    btn.addEventListener('click', () => {
      loadClientIntoForm(btn.getAttribute('data-cli-edit'));
    });
  });

  tbody.querySelectorAll('[data-cli-del]').forEach(btn => {
    btn.addEventListener('click', () => {
      const id = btn.getAttribute('data-cli-del');
      const cli = state.clientes.find(c => c.id === id);
      if (cli && confirm(`¿Desea eliminar al cliente "${cli.nombre}" del padrón?`)) {
        state.clientes = state.clientes.filter(c => c.id !== id);
        if (state.selectedCustomer?.id === id) state.selectedCustomer = null;
        saveToStorage(STORAGE_KEYS.CLIENTES, state.clientes);
        dbService.deleteCliente(id);
        renderClientesView();
      }
    });
  });
}

// =========================================================================
// MÓDULO 4: ANÁLISIS DE PRODUCTOS VENDIDOS, GANANCIAS Y FALTANTES (F11)
// =========================================================================

function renderAnalisisView() {
  updateGlobalShortageBadges();

  const ventasActivas = state.ventas.filter(v => v.estado !== 'ANULADA_NC03');
  let totalFacturado = 0;
  let totalCostos = 0;
  let totalGanancia = 0;
  let totalIva = 0;

  const prodStatsMap = {};

  ventasActivas.forEach(v => {
    totalFacturado += Number(v.total_cobrado) || 0;
    totalCostos += Number(v.costo_total) || 0;
    totalGanancia += Number(v.ganancia_neta) || 0;
    totalIva += Number(v.iva_total) || 0;

    (v.items || []).forEach(it => {
      if (!prodStatsMap[it.prod_id]) {
        prodStatsMap[it.prod_id] = {
          prod_id: it.prod_id,
          nombre: it.nombre,
          unidades: 0,
          ingreso_neto: 0,
          costo_total: 0,
          ganancia: 0
        };
      }
      const st = prodStatsMap[it.prod_id];
      const ing = (Number(it.precio_unit) || 0) * (Number(it.cantidad) || 0);
      const cos = (Number(it.costo_unit) || 0) * (Number(it.cantidad) || 0);
      st.unidades += Number(it.cantidad) || 0;
      st.ingreso_neto += ing;
      st.costo_total += cos;
      st.ganancia += (ing - cos);
    });
  });

  const margenPromedio = totalCostos > 0 ? ((totalGanancia / totalCostos) * 100).toFixed(1) : '0.0';
  const faltantes = getProductosFaltantes();
  let costoReposicionTotal = 0;
  faltantes.forEach(p => {
    const tenemos = getStockTotalProducto(p);
    const max = Number(p.stock_maximo) || ((Number(p.punto_reorden) || 10) * 3);
    const pedir = Math.max(1, max - tenemos);
    costoReposicionTotal += pedir * (Number(p.precio_costo) || 0);
  });

  document.getElementById('kpi-ana-ventas').textContent = formatColones(totalFacturado);
  document.getElementById('kpi-ana-tickets-count').textContent = `${ventasActivas.length} comprobantes activos emitidos`;
  document.getElementById('kpi-ana-costos').textContent = formatColones(totalCostos);
  document.getElementById('kpi-ana-iva-total').textContent = `IVA recaudado Hacienda: ${formatColones(totalIva)}`;
  document.getElementById('kpi-ana-ganancia').textContent = formatColones(totalGanancia);
  document.getElementById('kpi-ana-margen-prom').textContent = `Rentabilidad s/ costo: +${margenPromedio}%`;
  document.getElementById('kpi-ana-faltantes-count').textContent = `${faltantes.length} productos`;
  document.getElementById('kpi-ana-costo-reposicion').textContent = `Inversión reposición: ${formatColones(costoReposicionTotal)}`;

  // 1. Tabla de Productos Faltantes y Ajuste de Rango en Línea
  const shortagesTbody = document.getElementById('ana-shortages-tbody');
  if (shortagesTbody) {
    if (faltantes.length === 0) {
      shortagesTbody.innerHTML = `
        <tr>
          <td colspan="8" style="text-align: center; padding: 28px; color: var(--brand-emerald); font-weight: 700;">
            ✅ ¡Excelente! Todos los productos del inventario están por encima de su límite mínimo configurado.
          </td>
        </tr>
      `;
    } else {
      shortagesTbody.innerHTML = faltantes.map(p => {
        const tenemos = getStockTotalProducto(p);
        const min = Number(p.punto_reorden) || 10;
        const max = Number(p.stock_maximo) || (min * 3);
        const faltan = Math.max(1, max - tenemos);
        const bajoElMinimoPor = min - tenemos;
        const costoRep = faltan * (Number(p.precio_costo) || 0);

        return `
          <tr style="background: #fffafb;">
            <td>
              <div style="font-weight: 800; color: var(--text-primary);">${p.nombre_comercial}</div>
              <div style="font-size: 11px; color: var(--brand-cyan); font-family: var(--font-mono);">${p.codigo_interno} • ${p.concentracion}</div>
            </td>
            <td>
              <div style="font-weight: 700;">${p.proveedor_nombre || 'CEFA Central'}</div>
              <div style="font-size: 11px; color: var(--text-muted);">Lab: ${p.laboratorio}</div>
            </td>
            <td style="text-align: center; font-family: var(--font-mono);">
              <span style="font-size: 16px; font-weight: 800; color: var(--brand-rose);">${tenemos}</span> ${p.unidad_medida || 'Unid'}
            </td>
            <td style="text-align: center;">
              <div style="display: inline-flex; align-items: center; gap: 4px;">
                <span style="font-size: 11px; color: var(--text-muted);">Mín:</span>
                <input type="number" class="inline-range-input" data-range-min="${p.id}" value="${min}" min="1">
                <span style="font-size: 11px; color: var(--text-muted);">Máx:</span>
                <input type="number" class="inline-range-input" data-range-max="${p.id}" value="${max}" min="2">
              </div>
            </td>
            <td style="text-align: center;">
              <span class="badge badge-psico">
                ${tenemos === 0 ? 'AGOTADO (0)' : `Pasó límite (-${bajoElMinimoPor} del mín)`}
              </span>
            </td>
            <td style="text-align: center; font-family: var(--font-mono); font-weight: 800; color: var(--brand-cyan-dark); font-size: 14px;">
              Faltan +${faltan} unid.
            </td>
            <td style="text-align: right; font-family: var(--font-mono); font-weight: 700;">
              ${formatColones(costoRep)}
            </td>
            <td style="text-align: center;">
              <button type="button" class="btn-table-action assign" data-ana-restock="${p.id}" data-qty="${faltan}">
                📥 Abastecer +${faltan}
              </button>
            </td>
          </tr>
        `;
      }).join('');

      shortagesTbody.querySelectorAll('[data-ana-restock]').forEach(btn => {
        btn.addEventListener('click', () => {
          openIngresoLoteModal(btn.getAttribute('data-ana-restock'), Number(btn.getAttribute('data-qty')) || 20);
        });
      });

      shortagesTbody.querySelectorAll('[data-range-min]').forEach(input => {
        input.addEventListener('change', (e) => {
          const prod = state.productos.find(p => p.id === input.getAttribute('data-range-min'));
          if (prod) {
            prod.punto_reorden = Math.max(1, parseInt(e.target.value, 10) || 10);
            saveToStorage(STORAGE_KEYS.PRODUCTOS, state.productos);
            dbService.upsertProducto(prod);
            renderAnalisisView();
          }
        });
      });

      shortagesTbody.querySelectorAll('[data-range-max]').forEach(input => {
        input.addEventListener('change', (e) => {
          const prod = state.productos.find(p => p.id === input.getAttribute('data-range-max'));
          if (prod) {
            prod.stock_maximo = Math.max(2, parseInt(e.target.value, 10) || 40);
            saveToStorage(STORAGE_KEYS.PRODUCTOS, state.productos);
            dbService.upsertProducto(prod);
            renderAnalisisView();
          }
        });
      });
    }
  }

  // 2. Tabla de Productos Vendidos y Ganancias
  const soldTbody = document.getElementById('ana-products-sold-tbody');
  if (soldTbody) {
    const soldArray = Object.values(prodStatsMap).sort((a, b) => b.ganancia - a.ganancia);
    if (soldArray.length === 0) {
      soldTbody.innerHTML = `<tr><td colspan="6" style="text-align:center; padding: 24px; color: var(--text-muted);">Aún no hay productos vendidos registrados.</td></tr>`;
    } else {
      soldTbody.innerHTML = soldArray.map(item => {
        const pctUtil = item.costo_total > 0 ? (((item.ganancia) / item.costo_total) * 100).toFixed(1) : '0.0';
        return `
          <tr>
            <td><b>${item.nombre}</b></td>
            <td style="text-align: center; font-family: var(--font-mono); font-weight: 800;">${item.unidades}</td>
            <td style="text-align: right; font-family: var(--font-mono);">${formatColones(item.ingreso_neto)}</td>
            <td style="text-align: right; font-family: var(--font-mono); color: var(--text-secondary);">${formatColones(item.costo_total)}</td>
            <td style="text-align: right; font-family: var(--font-mono); font-weight: 800; color: var(--brand-emerald);">${formatColones(item.ganancia)}</td>
            <td style="text-align: center;"><span class="badge badge-libre">+${pctUtil}%</span></td>
          </tr>
        `;
      }).join('');
    }
  }

  // 3. Tabla de Historial de Facturas Emitidas
  const invTbody = document.getElementById('ana-invoices-tbody');
  if (invTbody) {
    invTbody.innerHTML = state.ventas.map(v => {
      const isAnulada = v.estado === 'ANULADA_NC03';
      return `
        <tr style="${isAnulada ? 'opacity: 0.55; background: #fff1f2;' : ''}">
          <td style="font-family: var(--font-mono); font-size: 11px;">
            <b>${v.consecutivo}</b><br>
            <span style="color: var(--text-muted);">${v.fecha} • ${v.tipo_doc === '01' ? 'Factura (01)' : 'Tiquete (04)'}</span>
          </td>
          <td>
            <div style="font-weight: 700;">${v.cliente_nombre}</div>
            <div style="font-size: 11px; color: var(--text-secondary);">${getMetodoPagoLabel(v.metodo_pago)}</div>
          </td>
          <td style="text-align: right; font-family: var(--font-mono); font-weight: 800;">
            ${formatColones(v.total_cobrado)}
          </td>
          <td style="text-align: right; font-family: var(--font-mono); font-weight: 800; color: var(--brand-emerald);">
            +${formatColones(v.ganancia_neta)}
          </td>
          <td style="text-align: center;">
            ${isAnulada
              ? `<span class="badge badge-psico">ANULADA NC-03</span>`
              : `<div class="action-btn-group">
                   <button class="btn-table-action danger" data-anular-venta="${v.id}" title="Emitir Nota de Crédito Electrónica (03) y devolver stock">🚫 NC (03)</button>
                 </div>`
            }
          </td>
        </tr>
      `;
    }).join('');

    invTbody.querySelectorAll('[data-anular-venta]').forEach(btn => {
      btn.addEventListener('click', () => {
        const vId = btn.getAttribute('data-anular-venta');
        const venta = state.ventas.find(x => x.id === vId);
        if (venta && confirm(`¿Emitir Nota de Crédito Electrónica (03) para anular el comprobante ${venta.consecutivo} y reintegrar las unidades al inventario?`)) {
          venta.estado = 'ANULADA_NC03';
          (venta.items || []).forEach(it => {
            const p = state.productos.find(prod => prod.id === it.prod_id);
            if (p && p.lotes && p.lotes.length > 0) {
              p.lotes[0].stock += Number(it.cantidad) || 0;
            }
          });
          saveToStorage(STORAGE_KEYS.VENTAS, state.ventas);
          saveToStorage(STORAGE_KEYS.PRODUCTOS, state.productos);
          dbService.updateVentaEstado(vId, 'ANULADA_NC03');
          dbService.upsertProductosBatch(state.productos);
          renderAnalisisView();
        }
      });
    });
  }
}

function restockAllShortagesToMax() {
  const faltantes = getProductosFaltantes();
  if (faltantes.length === 0) {
    alert('Todos los productos están dentro de su rango óptimo de inventario.');
    return;
  }
  if (!confirm(`Se reabastecerán ${faltantes.length} producto(s) faltantes hasta su Límite Máximo configurado. ¿Confirmar ingreso de mercadería?`)) {
    return;
  }

  faltantes.forEach(p => {
    const tenemos = getStockTotalProducto(p);
    const max = Number(p.stock_maximo) || ((Number(p.punto_reorden) || 10) * 3);
    const agregar = Math.max(1, max - tenemos);
    if (p.lotes && p.lotes.length > 0) {
      p.lotes[0].stock += agregar;
    } else {
      p.lotes = [{
        id: 'lot-' + Date.now(),
        numero_lote: 'L-REP-2026',
        fecha_vencimiento: '2027-12-31',
        stock: max,
        dias_para_vencer: 400,
        semaforo: 'VERDE'
      }];
    }
  });

  saveToStorage(STORAGE_KEYS.PRODUCTOS, state.productos);
  dbService.upsertProductosBatch(state.productos);
  updateGlobalShortageBadges();
  if (state.currentView === 'proveeduria') renderProveeduriaView();
  if (state.currentView === 'analisis') renderAnalisisView();
  renderProducts(state.productos);
}

// ----------------- Modales & Flujos de Teclado -----------------
function openModal(modalId) {
  const modal = document.getElementById(modalId);
  if (modal) modal.classList.add('active');
}

function closeModal(modalId) {
  const modal = document.getElementById(modalId);
  if (modal) modal.classList.remove('active');
  if (state.currentView === 'pos') {
    document.getElementById('search-input')?.focus();
  }
}

function setupModals() {
  document.querySelectorAll('.modal-close-btn, [data-close]').forEach(btn => {
    btn.addEventListener('click', () => {
      const modalId = btn.getAttribute('data-close') || btn.closest('.modal-overlay')?.id;
      if (modalId) closeModal(modalId);
    });
  });

  document.querySelectorAll('.modal-overlay').forEach(overlay => {
    overlay.addEventListener('click', (e) => {
      if (e.target === overlay) closeModal(overlay.id);
    });
  });
}

// Modal Calculadora de Dosis (F6)
function openDoseCalculatorModal() {
  const sel = document.getElementById('calc-prod-select');
  if (sel) {
    sel.innerHTML = state.productos.map(p =>
      `<option value="${p.id}">${p.nombre_comercial} (${p.forma_farmaceutica})</option>`
    ).join('');
  }
  updateDoseCalculation();
  openModal('modal-dose-calc');
}

function updateDoseCalculation() {
  const prodId = document.getElementById('calc-prod-select')?.value;
  const prod = state.productos.find(p => p.id === prodId) || state.productos[0];
  const dosis = parseFloat(document.getElementById('calc-dosis')?.value) || 1;
  const frecHoras = parseFloat(document.getElementById('calc-frecuencia')?.value) || 8;
  const dias = parseInt(document.getElementById('calc-dias')?.value, 10) || 7;

  const tomasPorDia = 24 / frecHoras;
  const totalUnidades = Math.ceil(dosis * tomasPorDia * dias);

  // Extraer unidades por caja si viene en forma_farmaceutica (ej. "Caja x 14")
  let unidPorCaja = Number(prod?.unidades_por_caja) || 1;
  const matchCaja = (prod?.forma_farmaceutica || '').match(/x\s*(\d+)/i);
  if (matchCaja) unidPorCaja = parseInt(matchCaja[1], 10) || unidPorCaja;

  const cajasSugeridas = Math.ceil(totalUnidades / unidPorCaja);

  const unidEl = document.getElementById('calc-total-unid');
  const cajasEl = document.getElementById('calc-cajas-sugeridas');
  if (unidEl) unidEl.textContent = `${totalUnidades} unidades (Tomas/día: ${tomasPorDia})`;
  if (cajasEl) cajasEl.textContent = `${cajasSugeridas} caja(s) / empaque(s) (de ${unidPorCaja} unid. c/u)`;
  return { prodId: prod?.id, cajasSugeridas };
}

// Modal de Cobro (F4)
function openPaymentModal() {
  if (state.cart.length === 0) {
    alert('El ticket está vacío. Agregue productos antes de cobrar.');
    return;
  }

  const totals = calculateTotals();
  document.getElementById('modal-pay-total').textContent = formatColones(totals.totalCRC);

  const cashInput = document.getElementById('cash-received-input');
  cashInput.value = Math.ceil(totals.totalCRC / 100) * 100;
  updateChangeAmount();

  openModal('modal-payment');
  setTimeout(() => cashInput.focus(), 150);
}

function updateChangeAmount() {
  const totals = calculateTotals();
  const received = parseFloat(document.getElementById('cash-received-input').value) || 0;
  const change = Math.max(0, received - totals.totalCRC);
  document.getElementById('change-amount-display').textContent = formatColones(change);
}

// Modal de Bioequivalentes (F2)
function openBioeqModal(productId) {
  let prod = state.productos.find(p => p.id === productId);
  if (!prod && state.cart.length > 0) prod = state.cart[0].product;
  if (!prod) prod = state.productos[0];

  const container = document.getElementById('bioeq-list-container');
  const substitutes = state.productos.filter(p =>
    (prod.sustitutos_ids && prod.sustitutos_ids.includes(p.id)) ||
    (p.id !== prod.id && p.principio_activo.toLowerCase() === prod.principio_activo.toLowerCase())
  );

  if (substitutes.length === 0) {
    container.innerHTML = `
      <div style="padding: 20px; text-align: center; color: var(--text-muted);">
        No hay sustitutos genéricos directos registrados para <b>${prod.nombre_comercial}</b>.
      </div>
    `;
  } else {
    container.innerHTML = substitutes.map(sub => `
      <div class="product-card" style="margin-bottom: 6px;">
        <div class="product-main-info">
          <div class="product-title-row">
            <span class="product-name">${sub.nombre_comercial}</span>
            <span class="badge badge-libre">Bioequivalente</span>
          </div>
          <div class="product-molecule">
            ${sub.principio_activo} • ${sub.concentracion} (${sub.laboratorio})
          </div>
        </div>
        <div class="product-action-section">
          <div class="product-price">${formatColones(sub.precio_venta)}</div>
          <button class="btn-add-item" data-select-bioeq="${sub.id}">
            Agregar al Ticket
          </button>
        </div>
      </div>
    `).join('');

    container.querySelectorAll('[data-select-bioeq]').forEach(btn => {
      btn.addEventListener('click', () => {
        addToCart(btn.getAttribute('data-select-bioeq'));
        closeModal('modal-bioeq');
      });
    });
  }

  openModal('modal-bioeq');
}

// Modal de Expediente Paciente (F3)
function openCustomerModal() {
  const container = document.getElementById('customer-cards-container');
  container.innerHTML = `
    <div class="product-card ${state.selectedCustomer === null ? 'focused' : ''}" data-cust-select="null">
      <div>
        <div class="product-name">Cliente de Contado (Genérico - Tiquete 04)</div>
        <div style="font-size: 12px; color: var(--text-secondary);">Para tiquete electrónico rápido de mostrador sin receptor fiscal</div>
      </div>
      <button class="btn-bioeq">Usar Contado</button>
    </div>
  ` + state.clientes.map(c => `
    <div class="product-card ${state.selectedCustomer?.id === c.id ? 'focused' : ''}" data-cust-select="${c.id}">
      <div>
        <div class="product-name">${c.nombre} <span class="badge badge-libre">${c.convenio || 'Sin Convenio'}</span></div>
        <div style="font-size: 12px; color: var(--brand-cyan); font-family: var(--font-mono); font-weight: 600;">
          ${getTipoIdLabel(c.tipo_id)}: ${c.identificacion} • 📧 ${c.email}
        </div>
        <div style="font-size: 11px; color: var(--text-secondary);">
          📍 ${c.provincia || 'San José'}, ${c.canton || 'Escazú'}, ${c.distrito || 'San Rafael'} • CIIU: ${c.actividad_economica || '477201'}
        </div>
      </div>
      <button class="btn-add-item">Seleccionar FE</button>
    </div>
  `).join('');

  container.querySelectorAll('[data-cust-select]').forEach(card => {
    card.addEventListener('click', () => {
      const val = card.getAttribute('data-cust-select');
      if (val === 'null') {
        state.selectedCustomer = null;
        setTipoDocumentoUI('04');
      } else {
        const cust = state.clientes.find(c => c.id === val);
        state.selectedCustomer = cust;
        setTipoDocumentoUI('01');
      }
      renderCart();
      closeModal('modal-customer');
    });
  });

  openModal('modal-customer');
}

// Modal de Libro de Psicotrópicos (F7)
function openPsicoModal() {
  const tbody = document.getElementById('psico-table-body');
  tbody.innerHTML = state.libroPsico.map(r => `
    <tr>
      <td style="font-family: var(--font-mono); font-size: 11px;">${r.fecha}</td>
      <td><b>${r.producto}</b><br><span style="font-size: 10px; color: var(--text-muted);">Lote: ${r.lote}</span></td>
      <td><span class="badge ${r.tipo === 'SALIDA_VENTA' ? 'badge-receta' : 'badge-libre'}">${r.tipo}</span></td>
      <td style="font-size: 11px;">${r.receta_no}<br><span style="color: var(--brand-cyan); font-weight: 600;">${r.medico}</span></td>
      <td style="font-size: 11px;">${r.paciente}</td>
      <td style="font-weight: 800; color: ${r.tipo === 'SALIDA_VENTA' ? 'var(--brand-rose)' : 'var(--brand-emerald)'}; text-align: center;">
        ${r.tipo === 'SALIDA_VENTA' ? '-' : '+'}${r.cantidad}
      </td>
      <td style="font-family: var(--font-mono); font-weight: 800; text-align: center;">${r.saldo}</td>
    </tr>
  `).join('');

  openModal('modal-psico');
}

// Modal de Ingreso de Lote / Compra de Proveeduría
function openIngresoLoteModal(preselectedProdId = null, suggestedQty = 30) {
  const sel = document.getElementById('lote-prod-select');
  if (sel) {
    sel.innerHTML = state.productos.map(p =>
      `<option value="${p.id}">${p.codigo_interno} — ${p.nombre_comercial} (Stock actual: ${getStockTotalProducto(p)})</option>`
    ).join('');
    if (preselectedProdId) sel.value = preselectedProdId;
  }
  const nextYear = new Date();
  nextYear.setFullYear(nextYear.getFullYear() + 1);
  document.getElementById('lote-vence-input').value = nextYear.toISOString().slice(0, 10);
  document.getElementById('lote-cant-input').value = suggestedQty;
  document.getElementById('lote-num-input').value = 'L-2026-' + Math.floor(100 + Math.random() * 900);
  openModal('modal-ingreso-lote');
}

function openProveedoresModal() {
  renderProveedoresModalTable();
  openModal('modal-proveedores');
}

function renderProveedoresModalTable() {
  const tbody = document.getElementById('proveedores-table-body');
  if (!tbody) return;
  tbody.innerHTML = state.proveedores.map(p => `
    <tr>
      <td style="font-family: var(--font-mono); font-weight: 700;">${p.cedula_juridica}</td>
      <td><b>${p.nombre_comercial}</b></td>
      <td>${p.contacto_agente || 'Ejecutivo de Ventas'}</td>
      <td style="font-family: var(--font-mono); font-size: 11px;">📞 ${p.telefono}<br>📧 ${p.email}</td>
      <td style="font-family: var(--font-mono); text-align: center;">${p.plazo_credito_dias} días</td>
    </tr>
  `).join('');
}

function openArqueoModal() {
  openModal('modal-arqueo');
  document.getElementById('arqueo-colones')?.focus();
}

// ----------------- Emisión y Facturación Fiscal (F12) -----------------
function emitirComprobanteFiscal() {
  if (state.cart.length === 0) {
    alert('El ticket está vacío.');
    return;
  }

  if (state.tipoDocumento === '01' && !state.selectedCustomer) {
    const proceed = confirm(
      'Ha seleccionado Factura Electrónica (01) pero no ha asignado un Cliente Receptor.\n\n' +
      '¿Desea abrir el selector de Clientes FE ahora? (Cancelar emitirá como Tiquete Electrónico 04)'
    );
    if (proceed) {
      closeModal('modal-payment');
      openCustomerModal();
      return;
    } else {
      setTipoDocumentoUI('04');
    }
  }

  const totals = calculateTotals();
  const { clave, consecutivo } = generarClaveHacienda(state.tipoDocumento);

  // Descontar del stock FEFO y registrar psicotrópicos si aplica
  const itemsVendidosRegistro = [];

  state.cart.forEach(item => {
    const prodInDb = state.productos.find(p => p.id === item.product.id);
    if (prodInDb && prodInDb.lotes && prodInDb.lotes.length > 0) {
      const targetLote = prodInDb.lotes.find(l => l.numero_lote === item.lote.numero_lote) || prodInDb.lotes[0];
      targetLote.stock = Math.max(0, (Number(targetLote.stock) || 0) - item.cantidad);
    }

    itemsVendidosRegistro.push({
      prod_id: item.product.id,
      nombre: `${item.product.nombre_comercial} ${item.product.concentracion}`,
      cantidad: item.cantidad,
      precio_unit: item.product.precio_venta,
      costo_unit: item.product.precio_costo,
      iva_pct: item.product.tarifa_iva
    });

    if (item.product.categoria_control.includes('PSICOTROPICO')) {
      state.libroPsico.unshift({
        id: 'psico-' + Date.now(),
        fecha: new Date().toISOString().replace('T', ' ').slice(0, 16),
        producto: `${item.product.nombre_comercial} ${item.product.concentracion}`,
        lote: item.lote.numero_lote,
        tipo: 'SALIDA_VENTA',
        receta_no: 'REC-2026-' + Math.floor(1000 + Math.random() * 9000),
        medico: 'Dr. Prescriptor Colegiado CMC',
        paciente: state.selectedCustomer
          ? `${state.selectedCustomer.nombre} (${state.selectedCustomer.identificacion})`
          : 'Mostrador General',
        cantidad: item.cantidad,
        saldo: getStockTotalProducto(prodInDb || item.product),
        comprobante: consecutivo
      });
    }
  });

  // Guardar la venta en el historial para Análisis de Ganancias
  const fechaStr = new Date().toLocaleString('es-CR');
  const c = state.selectedCustomer;

  state.ventas.unshift({
    id: 'vta-' + Date.now(),
    fecha: new Date().toISOString().replace('T', ' ').slice(0, 16),
    consecutivo,
    clave,
    tipo_doc: state.tipoDocumento,
    cliente_nombre: c ? c.nombre : 'Cliente de Contado',
    cliente_id: c ? c.identificacion : 'Contado',
    metodo_pago: state.selectedPaymentMethod,
    estado: 'EMITIDA',
    subtotal: totals.subtotal,
    descuento: totals.totalDescuento,
    iva_total: totals.iva2 + totals.iva13,
    total_cobrado: totals.totalCRC,
    costo_total: totals.costoTotal,
    ganancia_neta: totals.gananciaEstimada,
    items: itemsVendidosRegistro
  });

  saveToStorage(STORAGE_KEYS.PRODUCTOS, state.productos);
  saveToStorage(STORAGE_KEYS.PSICO, state.libroPsico);
  saveToStorage(STORAGE_KEYS.VENTAS, state.ventas);
  updateGlobalShortageBadges();

  // Sincronización asíncrona en la nube (Supabase)
  dbService.insertVenta(state.ventas[0]);
  dbService.updateConsecutivo(state.consecutivoActual);
  dbService.upsertProductosBatch(state.productos);
  if (itemsVendidosRegistro.some(it => it.controlado && it.controlado !== 'LIBRE_VENTA') && state.libroPsico.length > 0) {
    dbService.insertLibroPsico(state.libroPsico[0]);
  }

  const receptorBlockHTML = c ? `
    <div><b>RECEPTOR:</b> ${c.nombre}</div>
    <div><b>ID (${getTipoIdLabel(c.tipo_id)}):</b> ${c.identificacion}</div>
    <div><b>ACTIVIDAD CIIU:</b> ${c.actividad_economica || '477201'}</div>
    <div><b>CORREO XML:</b> ${c.email}</div>
    <div><b>DOMICILIO:</b> ${c.provincia || 'San José'}, ${c.canton || 'Escazú'}, ${c.distrito || 'San Rafael'}</div>
    <div><b>CONDICIÓN VENTA:</b> ${getCondicionVentaLabel(c.condicion_venta)}</div>
  ` : `
    <div><b>CLIENTE:</b> CLIENTE DE CONTADO (GENÉRICO)</div>
    <div><b>CONDICIÓN VENTA:</b> Contado (01)</div>
  `;

  const receiptHTML = `
    <div class="receipt-center">
      <h3 style="font-size: 15px; margin-bottom: 2px;">${SUCURSAL_INFO.nombre}</h3>
      <div>${SUCURSAL_INFO.sucursal}</div>
      <div>Cédula Jurídica: ${SUCURSAL_INFO.cedula_juridica} • CIIU: ${SUCURSAL_INFO.actividad_economica}</div>
      <div>Tel: ${SUCURSAL_INFO.telefono}</div>
      <div style="font-size: 10px; color: #555;">Regente: ${SUCURSAL_INFO.regente_sanitario}</div>
    </div>

    <div class="receipt-divider"></div>

    <div><b>DOCUMENTO:</b> ${state.tipoDocumento === '04' ? 'TIQUETE ELECTRÓNICO (04)' : 'FACTURA ELECTRÓNICA (01)'}</div>
    <div><b>CONSECUTIVO:</b> ${consecutivo}</div>
    <div><b>FECHA EMISIÓN:</b> ${fechaStr}</div>
    <div><b>TERMINAL:</b> ${SUCURSAL_INFO.terminal_caja} • PAGO: ${getMetodoPagoLabel(state.selectedPaymentMethod)}</div>
    ${receptorBlockHTML}

    <div class="receipt-divider"></div>

    <table style="width: 100%; font-size: 11px; border-collapse: collapse;">
      <thead>
        <tr style="border-bottom: 1px dashed #444;">
          <th style="text-align: left;">CANT</th>
          <th style="text-align: left;">DESCRIPCIÓN / CABYS</th>
          <th style="text-align: right;">TOTAL</th>
        </tr>
      </thead>
      <tbody>
        ${state.cart.map(item => `
          <tr>
            <td style="vertical-align: top;">${item.cantidad} ${item.product.unidad_medida || 'Unid'}</td>
            <td>
              <b>${item.product.nombre_comercial}</b><br>
              <span style="font-size: 9px; color: #555;">CABYS: ${item.product.codigo_cabys} • Lote: ${item.lote.numero_lote} [IVA ${item.product.tarifa_iva}%]</span>
            </td>
            <td style="text-align: right; vertical-align: top;">${formatColones(item.product.precio_venta * item.cantidad)}</td>
          </tr>
        `).join('')}
      </tbody>
    </table>

    <div class="receipt-divider"></div>

    <div style="display: flex; justify-content: space-between;">
      <span>Subtotal Neto:</span>
      <span>${formatColones(totals.subtotal)}</span>
    </div>
    ${totals.totalDescuento > 0 ? `
      <div style="display: flex; justify-content: space-between; color: #059669;">
        <span>Descuento Aplicado:</span>
        <span>-${formatColones(totals.totalDescuento)}</span>
      </div>
    ` : ''}
    <div style="display: flex; justify-content: space-between;">
      <span>IVA Reducido Salud/Med (1-4%):</span>
      <span>${formatColones(totals.iva2)}</span>
    </div>
    <div style="display: flex; justify-content: space-between;">
      <span>IVA Tarifa General (13%):</span>
      <span>${formatColones(totals.iva13)}</span>
    </div>
    <div style="display: flex; justify-content: space-between; font-weight: 800; font-size: 14px; margin-top: 4px;">
      <span>TOTAL COMPROBANTE:</span>
      <span>${formatColones(totals.totalCRC)}</span>
    </div>

    <div class="receipt-divider"></div>

    <div class="receipt-center">
      <div style="font-weight: 700; margin-bottom: 2px;">
        ${state.isOnline ? '🟢 ENVIADO Y AUTORIZADO HACIENDA ATV' : '⚡ EMITIDO EN CONTINGENCIA (OFFLINE)'}
      </div>
      <div style="font-size: 10px;">CLAVE NUMÉRICA HACIENDA (50 DÍGITOS):</div>
      <div class="receipt-clave">${clave}</div>
      <div class="receipt-qr-sim">[ QR DGT v4.3 ]</div>
      <div style="font-size: 9px; color: #555;">
        Autorizado mediante resolución DGT-R-033-2019<br>
        ¡Gracias por confiar su salud en FarmaVida CR!
      </div>
    </div>
  `;

  document.getElementById('receipt-content').innerHTML = receiptHTML;

  state.cart = [];
  state.extraDiscountPct = 0;
  const discInput = document.getElementById('pos-extra-discount');
  if (discInput) discInput.value = '0';

  renderCart();
  renderProducts(fuzzySearch(document.getElementById('search-input')?.value || ''));
  closeModal('modal-payment');
  openModal('modal-receipt');
}

// ----------------- Listeners de Teclado Globales (F1 - F12) -----------------
function setupKeyboardShortcuts() {
  window.addEventListener('keydown', (e) => {
    if (state.currentView === 'pos-nuevo') return;
    if (e.key === 'F1') {
      e.preventDefault();
      switchView('pos');
      document.getElementById('search-input')?.focus();
      document.getElementById('search-input')?.select();
    } else if (e.key === 'F2') {
      e.preventDefault();
      openBioeqModal();
    } else if (e.key === 'F3') {
      e.preventDefault();
      openCustomerModal();
    } else if (e.key === 'F4') {
      e.preventDefault();
      openPaymentModal();
    } else if (e.key === 'F5') {
      e.preventDefault();
      switchView('proveeduria');
    } else if (e.key === 'F6') {
      e.preventDefault();
      openDoseCalculatorModal();
    } else if (e.key === 'F7') {
      e.preventDefault();
      openPsicoModal();
    } else if (e.key === 'F8') {
      e.preventDefault();
      switchView('clientes');
    } else if (e.key === 'F10') {
      e.preventDefault();
      openArqueoModal();
    } else if (e.key === 'F11') {
      e.preventDefault();
      switchView('analisis');
    } else if (e.key === 'F12') {
      e.preventDefault();
      emitirComprobanteFiscal();
    } else if (e.key === 'Escape') {
      document.querySelectorAll('.modal-overlay.active').forEach(m => closeModal(m.id));
    } else if (e.key === 'Enter' && document.activeElement?.id === 'search-input') {
      const firstCard = document.querySelector('#products-list .product-card');
      if (firstCard) {
        addToCart(firstCard.getAttribute('data-id'));
        document.getElementById('search-input').value = '';
        renderProducts(state.productos);
      }
    }
  });
}

// =============================================================================
// INTEGRACIÓN SUPABASE (Cloud Database) & SINCRONIZACIÓN EN TIEMPO REAL
// =============================================================================

async function syncFromSupabase() {
  const cfg = getSupabaseConfig();
  const pill = document.getElementById('btn-supabase-pill');
  const text = document.getElementById('supabase-status-text');

  if (!cfg.isConfigured) {
    if (pill) {
      pill.className = 'status-pill status-pill-clickable status-warning';
    }
    if (text) text.textContent = 'Supabase: No conectado';
    return false;
  }

  if (text) text.textContent = 'Supabase: Conectando...';

  const conn = await testConnection();
  if (!conn.success) {
    console.warn('Supabase testConnection fallo:', conn.error);
    if (pill) {
      pill.className = 'status-pill status-pill-clickable status-error';
    }
    if (text) text.textContent = 'Supabase: Error';
    return false;
  }

  if (pill) {
    pill.className = 'status-pill status-pill-clickable status-connected';
  }
  if (text) text.textContent = 'Supabase: Conectado 🟢';

  try {
    const prods = await dbService.getProductos();
    if (prods && prods.length > 0) {
      state.productos = prods;
      saveToStorage(STORAGE_KEYS.PRODUCTOS, state.productos);
    } else if (prods && prods.length === 0) {
      console.log('Base de datos Supabase vacía. Sembrando datos iniciales...');
      await dbService.seedInitialData({
        productos: state.productos,
        clientes: state.clientes,
        proveedores: state.proveedores,
        ventas: state.ventas,
        libroPsico: state.libroPsico,
        consecutivo: state.consecutivoActual
      });
    }

    const clis = await dbService.getClientes();
    if (clis && clis.length > 0) {
      state.clientes = clis;
      saveToStorage(STORAGE_KEYS.CLIENTES, state.clientes);
    }

    const provs = await dbService.getProveedores();
    if (provs && provs.length > 0) {
      state.proveedores = provs;
      saveToStorage(STORAGE_KEYS.PROVEEDORES, state.proveedores);
    }

    const vtas = await dbService.getVentas();
    if (vtas && vtas.length > 0) {
      state.ventas = vtas;
      saveToStorage(STORAGE_KEYS.VENTAS, state.ventas);
    }

    const psico = await dbService.getLibroPsico();
    if (psico && psico.length > 0) {
      state.libroPsico = psico;
      saveToStorage(STORAGE_KEYS.PSICO, state.libroPsico);
    }

    const consec = await dbService.getConsecutivo();
    if (consec) {
      state.consecutivoActual = consec;
      localStorage.setItem(STORAGE_KEYS.CONSECUTIVO, String(consec));
    }

    updateGlobalShortageBadges();
    if (state.currentView === 'pos') renderProducts(state.productos);
    if (state.currentView === 'proveeduria') renderProveeduriaView();
    if (state.currentView === 'clientes') renderClientesView();
    if (state.currentView === 'analisis') renderAnalisisView();

    return true;
  } catch (err) {
    console.error('Error sincronizando datos desde Supabase:', err);
    return false;
  }
}

function setupSupabaseUI() {
  const pillBtn = document.getElementById('btn-supabase-pill');
  const urlInput = document.getElementById('input-supabase-url');
  const keyInput = document.getElementById('input-supabase-key');
  const eyeBtn = document.getElementById('btn-toggle-key-visibility');
  const feedback = document.getElementById('supabase-feedback-box');
  const btnTest = document.getElementById('btn-test-supabase-conn');
  const btnSave = document.getElementById('btn-save-supabase-cfg');
  const btnSeed = document.getElementById('btn-seed-supabase-data');
  const btnClear = document.getElementById('btn-clear-supabase-cfg');

  function showFeedback(msg, type = 'info') {
    if (!feedback) return;
    feedback.className = `supabase-feedback-box ${type}`;
    feedback.textContent = msg;
    feedback.style.display = 'block';
  }

  function hideFeedback() {
    if (!feedback) return;
    feedback.style.display = 'none';
  }

  pillBtn?.addEventListener('click', () => {
    hideFeedback();
    const cfg = getSupabaseConfig();
    if (urlInput) urlInput.value = cfg.url || '';
    if (keyInput) keyInput.value = cfg.key || '';
    openModal('modal-supabase');
  });

  eyeBtn?.addEventListener('click', () => {
    if (!keyInput) return;
    keyInput.type = keyInput.type === 'password' ? 'text' : 'password';
  });

  btnTest?.addEventListener('click', async () => {
    const url = (urlInput?.value || '').trim();
    const key = (keyInput?.value || '').trim();
    if (!url || !key) {
      showFeedback('Por favor ingrese la URL y la Anon Key de Supabase para probar la conexión.', 'error');
      return;
    }
    showFeedback('Probando conexión con Supabase...', 'info');
    setSupabaseConfig(url, key);
    const result = await testConnection();
    if (result.success) {
      showFeedback(`¡Conexión exitosa! Tablas de Supabase accesibles (${result.count} registro(s) encontrado(s)).`, 'success');
    } else {
      showFeedback(`Error de conexión: ${result.error}`, 'error');
    }
  });

  btnSave?.addEventListener('click', async () => {
    const url = (urlInput?.value || '').trim();
    const key = (keyInput?.value || '').trim();
    if (!url || !key) {
      showFeedback('Por favor complete la URL y la Clave Anónima.', 'error');
      return;
    }
    showFeedback('Guardando configuración y sincronizando datos...', 'info');
    setSupabaseConfig(url, key);
    const ok = await syncFromSupabase();
    if (ok) {
      showFeedback('¡Configuración guardada y base de datos sincronizada con éxito!', 'success');
      setTimeout(() => closeModal('modal-supabase'), 1200);
    } else {
      showFeedback('Se guardaron las credenciales pero hubo un fallo al conectar. Verifique que las tablas existan con supabase_setup.sql.', 'error');
    }
  });

  btnSeed?.addEventListener('click', async () => {
    const cfg = getSupabaseConfig();
    if (!cfg.isConfigured) {
      showFeedback('Primero configure y guarde la URL y Anon Key.', 'error');
      return;
    }
    if (!confirm('¿Desea subir todos los productos, clientes y proveedores actuales a su base de datos de Supabase?')) {
      return;
    }
    showFeedback('Subiendo datos a Supabase, por favor espere...', 'info');
    try {
      const res = await dbService.seedInitialData({
        productos: state.productos,
        clientes: state.clientes,
        proveedores: state.proveedores,
        ventas: state.ventas,
        libroPsico: state.libroPsico,
        consecutivo: state.consecutivoActual
      });
      showFeedback(`¡Datos cargados con éxito en Supabase! (${res.productos} productos, ${res.clientes} clientes, ${res.proveedores} proveedores, ${res.ventas} ventas)`, 'success');
    } catch (err) {
      showFeedback(`Fallo al cargar datos: ${err.message}`, 'error');
    }
  });

  btnClear?.addEventListener('click', () => {
    if (confirm('¿Desea desconectar Supabase y volver a trabajar únicamente con almacenamiento local del navegador?')) {
      clearSupabaseConfig();
      if (urlInput) urlInput.value = '';
      if (keyInput) keyInput.value = '';
      showFeedback('Supabase desconectado. El sistema operará en modo local.', 'info');
      syncFromSupabase();
    }
  });
}

// ----------------- Inicialización de la Aplicación -----------------
document.addEventListener('DOMContentLoaded', () => {
  setupSupabaseUI();
  syncFromSupabase();
  updateGlobalShortageBadges();
  renderProducts(state.productos);
  renderCart();
  setupModals();
  setupKeyboardShortcuts();
  populateProveeduriaSelects();
  populateProvinciasCantonesDistritos('1', '02', 'San Rafael');

  // Abrir por defecto el Punto de Venta Nuevo (v4.4)
  switchView('pos-nuevo');

  setInterval(() => {
    const clock = document.getElementById('live-clock');
    if (clock) clock.textContent = new Date().toLocaleTimeString('es-CR');
  }, 1000);

  // Pestañas de navegación principal superior
  document.querySelectorAll('.nav-module-tab').forEach(tab => {
    tab.addEventListener('click', () => {
      switchView(tab.getAttribute('data-view'));
    });
  });

  // Input de búsqueda en vivo (POS) + Detección automática de escáner de código de barras
  const searchInput = document.getElementById('search-input');
  searchInput?.addEventListener('input', (e) => {
    const val = e.target.value.trim();
    const exactBarcode = state.productos.find(p => p.codigo_barras === val);
    if (exactBarcode && val.length >= 8) {
      addToCart(exactBarcode.id);
      e.target.value = '';
      renderProducts(state.productos);
      return;
    }
    renderProducts(fuzzySearch(val));
  });

  // Filtros rápidos de categorías (POS)
  document.querySelectorAll('.chip').forEach(chip => {
    chip.addEventListener('click', () => {
      document.querySelectorAll('.chip').forEach(c => c.classList.remove('active'));
      chip.classList.add('active');
      state.activeFilter = chip.getAttribute('data-filter');
      renderProducts(fuzzySearch(searchInput?.value || ''));
    });
  });

  // Herramientas rápidas del Ticket POS
  document.getElementById('btn-hold-ticket')?.addEventListener('click', holdCurrentTicket);

  // Backup + Limpieza de datos operativos (conservar solo ID y Nombre) en POS Principal + Supabase
  const LEGACY_BACKUP_KEY = 'farmapos_cr_productos_backup_v44';
  const refreshLegacyBackupBtn = () => {
    const btnRestore = document.getElementById('btn-restore-prods-backup');
    if (btnRestore) {
      btnRestore.style.display = localStorage.getItem(LEGACY_BACKUP_KEY) ? 'inline-flex' : 'none';
    }
  };
  refreshLegacyBackupBtn();

  document.getElementById('btn-reset-prods-precios-stock')?.addEventListener('click', async () => {
    const ok = window.confirm(
      `¿Deseas crear un BACKUP automático y dejar en 0 únicamente los PRECIOS y CANTIDADES (stock) de los ${state.productos.length} productos?\n\n` +
      `• SE CONSERVA: ID, Nombre y todos los datos descriptivos.\n` +
      `• SE PONE EN 0: Costo, Precio de Venta, Margen, Stock de lotes, Límite Mínimo y Máximo.`
    );
    if (!ok) return;

    const snapshot = {
      createdAt: new Date().toISOString(),
      totalProductos: state.productos.length,
      productos: structuredClone(state.productos)
    };
    try {
      localStorage.setItem(LEGACY_BACKUP_KEY, JSON.stringify(snapshot));
      const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 16);
      const blob = new Blob([JSON.stringify(snapshot, null, 2)], { type: 'application/json;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `backup_precios_stock_pos_principal_${stamp}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch (err) {
      console.warn('Error creando backup JSON:', err);
    }

    state.productos = state.productos.map(p => ({
      ...p,
      precio_costo: 0,
      precio_venta: 0,
      margen_utilidad: 0,
      punto_reorden: 0,
      stock_maximo: 0,
      lotes: Array.isArray(p.lotes) ? p.lotes.map(l => ({ ...l, stock: 0 })) : []
    }));

    saveToStorage(STORAGE_KEYS.PRODUCTOS, state.productos);
    await dbService.resetPreciosYStockProductos(state.productos);
    refreshLegacyBackupBtn();
    renderProducts(state.productos);
    renderProveeduriaView();
    alert('Backup descargado y guardado. Precios y existencias reiniciados en 0 conservando todos los productos.');
  });

  document.getElementById('btn-reset-prods-keep-names')?.addEventListener('click', async () => {
    const ok = window.confirm(
      `¿Deseas crear un BACKUP automático y limpiar los datos operativos de los ${state.productos.length} productos?\n\n` +
      `• SE CONSERVA: ID interno y Nombre comercial.\n` +
      `• SE REINICIA: Existencias/lotes (0), precios y costos (0), impuestos (0), códigos, proveedor y datos editables.\n` +
      `• Se descargará un archivo JSON de respaldo y se guardará copia para restaurar.`
    );
    if (!ok) return;

    // 1. Guardar respaldo en localStorage + descargar archivo JSON
    const snapshot = {
      createdAt: new Date().toISOString(),
      totalProductos: state.productos.length,
      productos: structuredClone(state.productos)
    };
    try {
      localStorage.setItem(LEGACY_BACKUP_KEY, JSON.stringify(snapshot));
      const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 16);
      const blob = new Blob([JSON.stringify(snapshot, null, 2)], { type: 'application/json;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `backup_productos_pos_principal_${stamp}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch (err) {
      console.warn('Error creando backup JSON:', err);
    }

    // 2. Actualizar productos conservando únicamente id y nombre_comercial (sin DELETE)
    state.productos = state.productos.map(p => ({
      id: p.id,
      nombre_comercial: p.nombre_comercial,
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
      sustitutos_ids: []
    }));

    saveToStorage(STORAGE_KEYS.PRODUCTOS, state.productos);
    await dbService.resetProductosOperativos(state.productos);
    refreshLegacyBackupBtn();
    renderProducts(state.productos);
    renderProveeduriaView();
    alert('Backup descargado y guardado. Se limpiaron los datos operativos conservando únicamente ID y Nombre.');
  });

  document.getElementById('btn-restore-prods-backup')?.addEventListener('click', async () => {
    const raw = localStorage.getItem(LEGACY_BACKUP_KEY);
    if (!raw) return;
    const ok = window.confirm('¿Deseas restaurar los productos desde el último respaldo guardado?');
    if (!ok) return;
    try {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed?.productos)) {
        state.productos = parsed.productos;
        saveToStorage(STORAGE_KEYS.PRODUCTOS, state.productos);
        await dbService.upsertProductosBatch(state.productos);
        renderProducts(state.productos);
        renderProveeduriaView();
        alert(`Respaldo restaurado correctamente (${state.productos.length} productos).`);
      }
    } catch (err) {
      alert('No se pudo restaurar el respaldo: ' + err.message);
    }
  });
  document.getElementById('btn-clear-cart')?.addEventListener('click', () => {
    if (state.cart.length > 0 && confirm('¿Vaciar todos los productos del ticket actual?')) {
      state.cart = [];
      renderCart();
    }
  });
  document.getElementById('pos-extra-discount')?.addEventListener('input', (e) => {
    state.extraDiscountPct = Math.min(50, Math.max(0, parseFloat(e.target.value) || 0));
    renderCart();
  });

  // Calculadora de Dosis
  document.getElementById('btn-open-dose-calc')?.addEventListener('click', openDoseCalculatorModal);
  ['calc-prod-select', 'calc-dosis', 'calc-frecuencia', 'calc-dias'].forEach(id => {
    document.getElementById(id)?.addEventListener('input', updateDoseCalculation);
    document.getElementById(id)?.addEventListener('change', updateDoseCalculation);
  });
  document.getElementById('btn-add-calc-to-cart')?.addEventListener('click', () => {
    const { prodId, cajasSugeridas } = updateDoseCalculation();
    if (prodId) {
      addToCart(prodId, cajasSugeridas);
      closeModal('modal-dose-calc');
    }
  });

  // Botones de tipo de documento (04 vs 01)
  document.querySelectorAll('.type-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      setTipoDocumentoUI(btn.getAttribute('data-type'));
    });
  });

  // Botón Contingencia / Offline Toggle
  const contingencyBtn = document.getElementById('toggle-contingency-btn');
  const statusPill = document.getElementById('hacienda-status-pill');
  const statusText = document.getElementById('hacienda-status-text');

  contingencyBtn?.addEventListener('click', () => {
    state.isOnline = !state.isOnline;
    if (state.isOnline) {
      statusPill.classList.remove('offline');
      statusText.textContent = 'Hacienda ATV: En Línea';
      contingencyBtn.textContent = '⚡ Modo Contingencia';
    } else {
      statusPill.classList.add('offline');
      statusText.textContent = 'Hacienda: CONTINGENCIA OFFLINE';
      contingencyBtn.textContent = '🟢 Reconectar Hacienda';
    }
  });

  // Botones del Dock Lateral POS
  document.getElementById('btn-tab-pos')?.addEventListener('click', () => {
    switchView('pos');
    searchInput?.focus();
  });
  document.getElementById('btn-tab-sustitutos')?.addEventListener('click', () => openBioeqModal());
  document.getElementById('btn-tab-paciente')?.addEventListener('click', () => openCustomerModal());
  document.getElementById('btn-tab-pago')?.addEventListener('click', () => openPaymentModal());
  document.getElementById('btn-tab-proveeduria')?.addEventListener('click', () => switchView('proveeduria'));
  document.getElementById('btn-tab-receta')?.addEventListener('click', () => openDoseCalculatorModal());
  document.getElementById('btn-tab-psico')?.addEventListener('click', () => openPsicoModal());
  document.getElementById('btn-tab-clientes-fe')?.addEventListener('click', () => switchView('clientes'));
  document.getElementById('btn-tab-arqueo')?.addEventListener('click', () => openArqueoModal());
  document.getElementById('btn-tab-analisis-dock')?.addEventListener('click', () => switchView('analisis'));
  document.getElementById('btn-tab-emitir')?.addEventListener('click', () => emitirComprobanteFiscal());

  document.getElementById('btn-fast-checkout')?.addEventListener('click', () => openPaymentModal());
  document.getElementById('btn-confirm-payment')?.addEventListener('click', () => emitirComprobanteFiscal());
  document.getElementById('btn-open-cust-modal')?.addEventListener('click', () => openCustomerModal());
  document.getElementById('btn-quick-new-cust')?.addEventListener('click', () => {
    switchView('clientes');
    resetClientForm();
    document.getElementById('cli-identificacion')?.focus();
  });
  document.getElementById('btn-modal-goto-new-client')?.addEventListener('click', () => {
    closeModal('modal-customer');
    switchView('clientes');
    resetClientForm();
    document.getElementById('cli-identificacion')?.focus();
  });

  // =====================================================================
  // EVENTOS DEL MÓDULO DE PROVEEDURÍA & RANGO DE INVENTARIO
  // =====================================================================
  document.getElementById('btn-gen-ean')?.addEventListener('click', () => {
    const randomDigits = String(Math.floor(100000 + Math.random() * 900000));
    document.getElementById('prod-codigo-barras').value = `7441001${randomDigits}`;
  });

  document.getElementById('prod-cabys-preset')?.addEventListener('change', (e) => {
    const val = e.target.value;
    if (!val) return;
    const [codigo, iva] = val.split('|');
    document.getElementById('prod-codigo-cabys').value = codigo;
    document.getElementById('prod-tarifa-iva').value = String(Number(iva));
    updatePricePreviewFromCostOrMargin('costo');
  });

  document.getElementById('prod-precio-costo')?.addEventListener('input', () => updatePricePreviewFromCostOrMargin('costo'));
  document.getElementById('prod-margen')?.addEventListener('input', () => updatePricePreviewFromCostOrMargin('margen'));
  document.getElementById('prod-precio-venta')?.addEventListener('input', () => updatePricePreviewFromCostOrMargin('venta'));
  document.getElementById('prod-tarifa-iva')?.addEventListener('change', () => updatePricePreviewFromCostOrMargin('venta'));

  document.getElementById('btn-reset-prod-form')?.addEventListener('click', resetProductForm);
  document.getElementById('prov-search-input')?.addEventListener('input', renderProveeduriaView);
  document.getElementById('prov-filter-supplier')?.addEventListener('change', renderProveeduriaView);
  document.getElementById('prov-filter-stock-status')?.addEventListener('change', renderProveeduriaView);

  document.getElementById('btn-open-lote-modal')?.addEventListener('click', () => openIngresoLoteModal());
  document.getElementById('btn-open-prov-list-modal')?.addEventListener('click', openProveedoresModal);
  document.getElementById('btn-open-new-prov')?.addEventListener('click', openProveedoresModal);
  document.getElementById('btn-restock-all-shortages')?.addEventListener('click', restockAllShortagesToMax);
  document.getElementById('btn-ana-restock-all')?.addEventListener('click', restockAllShortagesToMax);

  // Guardar Producto en Proveeduría
  document.getElementById('form-proveeduria-producto')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const editId = document.getElementById('prod-edit-id').value;
    const provId = document.getElementById('prod-proveedor').value;
    const provObj = state.proveedores.find(p => p.id === provId);
    const catControl = document.getElementById('prod-categoria-control').value;
    const tarifaIva = parseFloat(document.getElementById('prod-tarifa-iva').value) || 2.00;
    const loteNum = document.getElementById('prod-lote-num').value.trim();
    const loteVence = document.getElementById('prod-lote-vence').value;
    const stockIni = parseInt(document.getElementById('prod-stock-inicial').value, 10) || 0;
    const minReorden = parseInt(document.getElementById('prod-punto-reorden').value, 10) || 10;
    const maxOptimo = parseInt(document.getElementById('prod-stock-maximo').value, 10) || 50;
    const { dias_para_vencer, semaforo } = calcularDiasYSemaforo(loteVence);

    const productData = {
      id: editId || ('prod-' + Date.now()),
      codigo_barras: document.getElementById('prod-codigo-barras').value.trim(),
      codigo_interno: document.getElementById('prod-codigo-interno').value.trim(),
      unidad_medida: document.getElementById('prod-unidad-medida').value,
      nombre_comercial: document.getElementById('prod-nombre-comercial').value.trim(),
      principio_activo: document.getElementById('prod-principio-activo').value.trim(),
      concentracion: document.getElementById('prod-concentracion').value.trim(),
      forma_farmaceutica: document.getElementById('prod-forma').value.trim(),
      registro_sanitario: document.getElementById('prod-registro-sanitario').value.trim(),
      proveedor_id: provId,
      proveedor_nombre: provObj ? provObj.nombre_comercial : 'CEFA Central Farmacéutica S.A.',
      laboratorio: document.getElementById('prod-laboratorio').value.trim(),
      categoria_control: catControl,
      requiere_receta: catControl !== 'LIBRE_VENTA',
      ubicacion_anaquel: document.getElementById('prod-ubicacion').value.trim(),
      codigo_cabys: document.getElementById('prod-codigo-cabys').value.trim(),
      tarifa_iva: tarifaIva,
      codigo_tarifa_iva: getCodigoTarifaIvaDGT(tarifaIva),
      es_medicamento_oficial: tarifaIva === 2,
      precio_costo: parseFloat(document.getElementById('prod-precio-costo').value) || 0,
      margen_utilidad: parseFloat(document.getElementById('prod-margen').value) || 0,
      precio_venta: parseFloat(document.getElementById('prod-precio-venta').value) || 0,
      punto_reorden: minReorden,
      stock_maximo: Math.max(minReorden + 1, maxOptimo),
      lotes: [
        {
          id: 'lot-' + Date.now(),
          numero_lote: loteNum,
          fecha_vencimiento: loteVence,
          stock: stockIni,
          dias_para_vencer,
          semaforo
        }
      ],
      sustitutos_ids: []
    };

    if (editId) {
      const idx = state.productos.findIndex(p => p.id === editId);
      if (idx !== -1) {
        productData.sustitutos_ids = state.productos[idx].sustitutos_ids || [];
        state.productos[idx] = productData;
      }
    } else {
      state.productos.unshift(productData);
    }

    saveToStorage(STORAGE_KEYS.PRODUCTOS, state.productos);
    dbService.upsertProducto(productData);
    resetProductForm();
    renderProveeduriaView();
    renderProducts(state.productos);
  });

  // Formulario de recepción de nuevo lote FEFO
  document.getElementById('form-ingreso-lote')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const prodId = document.getElementById('lote-prod-select').value;
    const numLote = document.getElementById('lote-num-input').value.trim();
    const vence = document.getElementById('lote-vence-input').value;
    const cant = parseInt(document.getElementById('lote-cant-input').value, 10) || 1;
    const facProv = document.getElementById('lote-factura-input').value.trim() || 'FAC-PROV-S/N';

    const prod = state.productos.find(p => p.id === prodId);
    if (!prod) return;

    const { dias_para_vencer, semaforo } = calcularDiasYSemaforo(vence);
    if (!prod.lotes) prod.lotes = [];

    const existingLote = prod.lotes.find(l => l.numero_lote.toLowerCase() === numLote.toLowerCase());
    if (existingLote) {
      existingLote.stock += cant;
      existingLote.fecha_vencimiento = vence;
      existingLote.dias_para_vencer = dias_para_vencer;
      existingLote.semaforo = semaforo;
    } else {
      prod.lotes.push({
        id: 'lot-' + Date.now(),
        numero_lote: numLote,
        fecha_vencimiento: vence,
        stock: cant,
        dias_para_vencer,
        semaforo
      });
    }

    if (prod.categoria_control.includes('PSICOTROPICO')) {
      state.libroPsico.unshift({
        id: 'psico-' + Date.now(),
        fecha: new Date().toISOString().replace('T', ' ').slice(0, 16),
        producto: `${prod.nombre_comercial} ${prod.concentracion}`,
        lote: numLote,
        tipo: 'ENTRADA_COMPRA',
        receta_no: facProv,
        medico: prod.proveedor_nombre || 'Droguería Autorizada',
        paciente: 'Ingreso Bodega Proveeduría',
        cantidad: cant,
        saldo: getStockTotalProducto(prod),
        comprobante: facProv
      });
      saveToStorage(STORAGE_KEYS.PSICO, state.libroPsico);
    }

    saveToStorage(STORAGE_KEYS.PRODUCTOS, state.productos);
    dbService.upsertProducto(prod);
    if (prod.categoria_control.includes('PSICOTROPICO') && state.libroPsico.length > 0) {
      dbService.insertLibroPsico(state.libroPsico[0]);
    }
    document.getElementById('form-ingreso-lote').reset();
    closeModal('modal-ingreso-lote');
    if (state.currentView === 'proveeduria') renderProveeduriaView();
    if (state.currentView === 'analisis') renderAnalisisView();
    renderProducts(state.productos);
  });

  // Formulario nuevo proveedor
  document.getElementById('form-nuevo-proveedor')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const nuevoProv = {
      id: 'prov-' + Date.now(),
      cedula_juridica: document.getElementById('prov-new-cedula').value.trim(),
      nombre_comercial: document.getElementById('prov-new-nombre').value.trim(),
      contacto_agente: document.getElementById('prov-new-agente').value.trim() || 'Ejecutivo Comercial',
      telefono: document.getElementById('prov-new-tel').value.trim(),
      email: document.getElementById('prov-new-email').value.trim(),
      plazo_credito_dias: parseInt(document.getElementById('prov-new-plazo').value, 10) || 30,
      categoria: 'Droguería / Suplidor'
    };

    state.proveedores.push(nuevoProv);
    saveToStorage(STORAGE_KEYS.PROVEEDORES, state.proveedores);
    dbService.upsertProveedor(nuevoProv);
    document.getElementById('form-nuevo-proveedor').reset();
    renderProveedoresModalTable();
    populateProveeduriaSelects();
    document.getElementById('prod-proveedor').value = nuevoProv.id;
  });

  // =====================================================================
  // EVENTOS DEL MÓDULO DE CLIENTES & FACTURACIÓN ELECTRÓNICA CR
  // =====================================================================
  document.getElementById('cli-tipo-id')?.addEventListener('change', (e) => {
    const tipo = e.target.value;
    const hint = document.getElementById('cli-id-hint');
    const input = document.getElementById('cli-identificacion');
    if (!hint || !input) return;

    if (tipo === '01') {
      hint.textContent = 'Formato Cédula Física: 9 dígitos (Ej. 1-1452-0899)';
      input.placeholder = '1-1452-0899';
    } else if (tipo === '02') {
      hint.textContent = 'Formato Cédula Jurídica: 10 dígitos (Ej. 3-101-554433)';
      input.placeholder = '3-101-554433';
    } else if (tipo === '03') {
      hint.textContent = 'Formato DIMEX: 11 o 12 dígitos numéricos';
      input.placeholder = '155812345678';
    } else if (tipo === '04') {
      hint.textContent = 'Formato NITE: 10 dígitos numéricos';
      input.placeholder = '1012345678';
    } else {
      hint.textContent = 'Identificación extranjero / pasaporte (hasta 20 caracteres)';
      input.placeholder = 'PAS-9928172';
    }
  });

  document.getElementById('btn-toggle-cli-hacienda')?.addEventListener('click', () => {
    setClienteRegistradoHacienda(!cliRegistradoHacienda);
    if (cliRegistradoHacienda) {
      document.getElementById('cli-actividad-cod')?.focus();
    }
  });

  document.getElementById('cli-actividad-preset')?.addEventListener('change', (e) => {
    const [cod] = (e.target.value || '').split('|');
    if (cod) document.getElementById('cli-actividad-cod').value = cod;
  });

  document.getElementById('cli-provincia')?.addEventListener('change', (e) => {
    const provCod = e.target.value;
    const provData = PROVINCIAS_CR[provCod];
    if (!provData) return;
    const firstCanton = Object.keys(provData.cantones)[0];
    const firstDist = provData.cantones[firstCanton].distritos[0];
    populateProvinciasCantonesDistritos(provCod, firstCanton, firstDist);
  });

  document.getElementById('cli-canton')?.addEventListener('change', (e) => {
    const provCod = document.getElementById('cli-provincia').value;
    const cantonCod = e.target.value;
    const provData = PROVINCIAS_CR[provCod];
    const distritosList = provData?.cantones[cantonCod]?.distritos || ['Centro'];
    const distSel = document.getElementById('cli-distrito');
    distSel.innerHTML = distritosList.map(d => `<option value="${d}">${d}</option>`).join('');
  });

  document.getElementById('btn-reset-cli-form')?.addEventListener('click', resetClientForm);
  document.getElementById('cli-search-input')?.addEventListener('input', renderClientesView);
  document.getElementById('cli-filter-tipo')?.addEventListener('change', renderClientesView);

  document.getElementById('form-cliente-fe')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const editId = document.getElementById('cli-edit-id').value;
    const provCod = document.getElementById('cli-provincia').value;
    const cantonCod = document.getElementById('cli-canton').value;
    const provObj = PROVINCIAS_CR[provCod] || PROVINCIAS_CR['1'];
    const cantonObj = provObj.cantones[cantonCod] || Object.values(provObj.cantones)[0];

    const [convNombre, convPct] = (document.getElementById('cli-convenio-select').value || 'Ninguno|0').split('|');
    const diag = document.getElementById('cli-diagnostico').value.trim();

    const clientData = {
      id: editId || ('cli-' + Date.now()),
      tipo_id: document.getElementById('cli-tipo-id').value,
      identificacion: document.getElementById('cli-identificacion').value.trim(),
      nombre: document.getElementById('cli-nombre').value.trim(),
      nombre_comercial: document.getElementById('cli-nombre-comercial').value.trim(),
      actividad_economica: cliRegistradoHacienda
        ? (document.getElementById('cli-actividad-cod').value.trim() || '477201')
        : '',
      email: document.getElementById('cli-email').value.trim(),
      email_copia: document.getElementById('cli-email-copia').value.trim(),
      codigo_pais_tel: '506',
      telefono: document.getElementById('cli-telefono').value.trim(),
      provincia_cod: provCod,
      provincia: provObj.nombre,
      canton_cod: cantonCod,
      canton: cantonObj.nombre,
      distrito: document.getElementById('cli-distrito').value,
      barrio: document.getElementById('cli-barrio').value.trim(),
      otras_senas: document.getElementById('cli-otras-senas').value.trim(),
      condicion_venta: document.getElementById('cli-condicion-venta').value,
      plazo_credito_dias: parseInt(document.getElementById('cli-plazo-credito').value, 10) || 0,
      requiere_factura_electronica: true,
      convenio: convNombre,
      convenio_descuento: parseFloat(convPct) || 0,
      es_cronico: Boolean(diag),
      diagnostico_cronico: diag || null,
      puntos: 100
    };

    if (editId) {
      const idx = state.clientes.findIndex(c => c.id === editId);
      if (idx !== -1) state.clientes[idx] = clientData;
    } else {
      state.clientes.unshift(clientData);
    }

    saveToStorage(STORAGE_KEYS.CLIENTES, state.clientes);
    dbService.upsertCliente(clientData);
    const assignNow = document.getElementById('cli-assign-after-save')?.checked;
    resetClientForm();
    renderClientesView();

    if (assignNow) assignClientToPOS(clientData);
  });

  // =====================================================================
  // MÉTODOS DE PAGO EN MODAL COBRO
  // =====================================================================
  document.getElementById('cash-received-input')?.addEventListener('input', updateChangeAmount);
  document.querySelectorAll('.quick-cash-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const val = btn.getAttribute('data-val');
      const totals = calculateTotals();
      if (val === 'exacto') {
        document.getElementById('cash-received-input').value = Math.ceil(totals.totalCRC);
      } else {
        document.getElementById('cash-received-input').value = parseFloat(val);
      }
      updateChangeAmount();
    });
  });

  document.querySelectorAll('.method-choice-card').forEach(card => {
    card.addEventListener('click', () => {
      document.querySelectorAll('.method-choice-card').forEach(c => c.classList.remove('active'));
      card.classList.add('active');
      const method = card.getAttribute('data-method');
      state.selectedPaymentMethod = method;

      const cashSec = document.getElementById('cash-payment-section');
      const sinpeSec = document.getElementById('sinpe-payment-section');

      if (method === '01') {
        cashSec.style.display = 'flex';
        sinpeSec.style.display = 'none';
      } else if (method === '04') {
        cashSec.style.display = 'none';
        sinpeSec.style.display = 'flex';
      } else {
        cashSec.style.display = 'none';
        sinpeSec.style.display = 'none';
      }
    });
  });

  document.getElementById('btn-save-arqueo')?.addEventListener('click', () => {
    const col = document.getElementById('arqueo-colones').value;
    alert(`Arqueo registrado exitosamente:\nEfectivo Colones: ₡${col || '0.00'}\nCierre de turno Z generado y firmado localmente.`);
    closeModal('modal-arqueo');
  });
});
