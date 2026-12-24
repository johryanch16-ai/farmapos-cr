import { formatCRC, MEDIOS_PAGO_V44, TIPOS_DOCUMENTO_V44 } from '../data/haciendaConstants';

/**
 * Construye el consecutivo oficial de 20 dígitos de Hacienda Costa Rica v4.4:
 * Sucursal (3) + Terminal/Punto de Venta (5) + Tipo Documento (2) + Número Consecutivo (10)
 */
export function buildConsecutivo20(sucursal = '001', terminal = '00001', tipoDoc = '04', numero = 1) {
  const s = String(sucursal || '001').replace(/\D/g, '').padStart(3, '0').slice(-3);
  const t = String(terminal || '00001').replace(/\D/g, '').padStart(5, '0').slice(-5);
  const d = String(tipoDoc || '04').replace(/\D/g, '').padStart(2, '0').slice(-2);
  const n = String(Math.max(1, Number(numero) || 1)).replace(/\D/g, '').padStart(10, '0').slice(-10);
  return `${s}${t}${d}${n}`;
}

/**
 * Construye la Clave Numérica oficial de 50 dígitos de Hacienda Costa Rica v4.4:
 * 506 (3) + DDMMYY (6) + Cédula Emisor (12) + Consecutivo (20) + Situación (1: 1=Normal, 2=Contingencia, 3=Sin Internet) + Código Seguridad (8)
 */
export function buildClave50({ cedula, consecutivo20, situacion = '1', fecha = new Date() }) {
  const dt = fecha instanceof Date ? fecha : new Date(fecha);
  const dd = String(dt.getDate()).padStart(2, '0');
  const mm = String(dt.getMonth() + 1).padStart(2, '0');
  const yy = String(dt.getFullYear()).slice(-2);
  const id12 = String(cedula || '3101000000').replace(/\D/g, '').padStart(12, '0').slice(-12);
  const cons20 = String(consecutivo20).replace(/\D/g, '').padStart(20, '0').slice(-20);
  const sit = ['1', '2', '3'].includes(String(situacion)) ? String(situacion) : '1';
  const seg = String(Math.floor(10000000 + Math.random() * 89999999));
  return `506${dd}${mm}${yy}${id12}${cons20}${sit}${seg}`;
}

function escapeXml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export function buildSignedXmlV44(doc, emisor) {
  const rootMap = {
    '01': 'FacturaElectronica',
    '02': 'NotaDebitoElectronica',
    '03': 'NotaCreditoElectronica',
    '04': 'TiqueteElectronico',
    '08': 'FacturaElectronicaCompra',
  };
  const rootTag = rootMap[doc.tipoDocumento] || 'TiqueteElectronico';
  const fechaIso = doc.fecha || new Date().toISOString();
  const medioPago = doc.medioPago || '01';

  const lineasXml = (doc.items || [])
    .map((item, idx) => {
      const exoneracionXml = item.exoneracion?.activa
        ? `
        <Exoneracion>
          <TipoDocumentoEX1>${escapeXml(item.exoneracion.tipoDocumento || '04')}</TipoDocumentoEX1>
          <NumeroDocumento>${escapeXml(item.exoneracion.numeroDocumento || '')}</NumeroDocumento>
          <NombreInstitucion>${escapeXml(item.exoneracion.institucion || '')}</NombreInstitucion>
          <FechaEmisionEX>${escapeXml(item.exoneracion.fecha || fechaIso)}</FechaEmisionEX>
          <TarifaExonerada>${Number(item.exoneracion.porcentaje || 0)}</TarifaExonerada>
          <MontoExoneracion>${Number(item.montoExoneracion || 0).toFixed(2)}</MontoExoneracion>
        </Exoneracion>`
        : '';

      const descuentoXml =
        Number(item.descuentoMonto) > 0
          ? `
      <Descuento>
        <MontoDescuento>${Number(item.descuentoMonto).toFixed(2)}</MontoDescuento>
        <CodigoDescuento>${escapeXml(item.codigoDescuento || '08')}</CodigoDescuento>
        <NaturalezaDescuento>${escapeXml(item.naturalezaDescuento || 'Descuento comercial autorizado')}</NaturalezaDescuento>
      </Descuento>`
          : '';

      return `
    <LineaDetalle>
      <NumeroLinea>${idx + 1}</NumeroLinea>
      <CodigoCABYS>${escapeXml(item.cabys || '3526000010100')}</CodigoCABYS>
      <CodigoComercial>
        <Tipo>01</Tipo>
        <Codigo>${escapeXml(item.codigo || item.id)}</Codigo>
      </CodigoComercial>
      <Cantidad>${Number(item.cantidad).toFixed(3)}</Cantidad>
      <UnidadMedida>${escapeXml(item.unidad || 'Unid')}</UnidadMedida>
      <Detalle>${escapeXml(item.descripcion)}</Detalle>
      <PrecioUnitario>${Number(item.precioUnitario).toFixed(2)}</PrecioUnitario>
      <MontoTotal>${Number(item.subtotalBruto).toFixed(2)}</MontoTotal>${descuentoXml}
      <SubTotal>${Number(item.subtotalNeto).toFixed(2)}</SubTotal>
      <Impuesto>
        <Codigo>${escapeXml(item.impuestoCodigo || '01')}</Codigo>
        <CodigoTarifaIVA>${escapeXml(item.tarifaIvaCodigo || '03')}</CodigoTarifaIVA>
        <Tarifa>${Number(item.tarifaIva || 0).toFixed(2)}</Tarifa>
        <Monto>${Number(item.impuestoMonto || 0).toFixed(2)}</Monto>${exoneracionXml}
      </Impuesto>
      <MontoTotalLinea>${Number(item.totalLinea).toFixed(2)}</MontoTotalLinea>
    </LineaDetalle>`;
    })
    .join('');

  const receptorXml =
    doc.tipoDocumento === '01' && doc.receptor
      ? `
  <Receptor>
    <Nombre>${escapeXml(doc.receptor.nombre)}</Nombre>
    <Identificacion>
      <Tipo>${escapeXml(doc.receptor.tipoId || '01')}</Tipo>
      <Numero>${escapeXml(doc.receptor.numeroId || '')}</Numero>
    </Identificacion>
    <CodigoActividadReceptor>${escapeXml(doc.receptor.actividadEconomica || '477201')}</CodigoActividadReceptor>
    <CorreoElectronico>${escapeXml(doc.receptor.correo || '')}</CorreoElectronico>
  </Receptor>`
      : '';

  const referenciaXml = doc.referencia
    ? `
  <InformacionReferencia>
    <TipoDocIR>${escapeXml(doc.referencia.tipoDoc)}</TipoDocIR>
    <Numero>${escapeXml(doc.referencia.clave)}</Numero>
    <FechaEmisionIR>${escapeXml(doc.referencia.fecha)}</FechaEmisionIR>
    <Codigo>${escapeXml(doc.referencia.codigo || '01')}</Codigo>
    <Razon>${escapeXml(doc.referencia.razon || 'Anulación de documento electrónico')}</Razon>
  </InformacionReferencia>`
    : '';

  return `<?xml version="1.0" encoding="utf-8"?>
<${rootTag} xmlns="https://cdn.comprobanteselectronicos.go.cr/xml-schemas/v4.4/${rootTag.charAt(0).toLowerCase() + rootTag.slice(1)}">
  <Clave>${escapeXml(doc.clave)}</Clave>
  <ProveedorSistemas>${escapeXml(emisor.identificacion || '3101884521')}</ProveedorSistemas>
  <CodigoActividadEmisor>${escapeXml((emisor.actividadesEconomicas && emisor.actividadesEconomicas[0]) || '477201')}</CodigoActividadEmisor>
  <NumeroConsecutivo>${escapeXml(doc.consecutivo)}</NumeroConsecutivo>
  <FechaEmision>${escapeXml(fechaIso)}</FechaEmision>
  <Emisor>
    <Nombre>${escapeXml(emisor.razonSocial)}</Nombre>
    <Identificacion>
      <Tipo>${escapeXml(emisor.tipoId)}</Tipo>
      <Numero>${escapeXml(emisor.identificacion)}</Numero>
    </Identificacion>
    <NombreComercial>${escapeXml(emisor.nombreComercial)}</NombreComercial>
    <CorreoElectronico>${escapeXml(emisor.correoNotificaciones)}</CorreoElectronico>
  </Emisor>${receptorXml}
  <CondicionVenta>01</CondicionVenta>
  <MedioPago>
    <TipoMedioPago>${escapeXml(medioPago)}</TipoMedioPago>
  </MedioPago>
  <DetalleServicio>${lineasXml}
  </DetalleServicio>
  <ResumenFactura>
    <CodigoTipoMoneda>
      <CodigoMoneda>CRC</CodigoMoneda>
      <TipoCambio>1.00</TipoCambio>
    </CodigoTipoMoneda>
    <TotalVenta>${Number(doc.subtotalBruto || 0).toFixed(2)}</TotalVenta>
    <TotalDescuentos>${Number(doc.totalDescuentos || 0).toFixed(2)}</TotalDescuentos>
    <TotalVentaNeta>${Number(doc.subtotalNeto || 0).toFixed(2)}</TotalVentaNeta>
    <TotalImpuesto>${Number(doc.totalImpuesto || 0).toFixed(2)}</TotalImpuesto>
    <TotalComprobante>${Number(doc.total || 0).toFixed(2)}</TotalComprobante>
  </ResumenFactura>${referenciaXml}
  <ds:Signature xmlns:ds="http://www.w3.org/2000/09/xmldsig#">
    <!-- Firma XAdES-EPES simulada en entorno ${escapeXml(emisor.entorno)} (Certificado: ${escapeXml(emisor.certificadoNombre || 'pendiente.p12')}) -->
  </ds:Signature>
</${rootTag}>`;
}

export function buildHaciendaResponseXml(doc, estado = 'aceptado', detalle = 'Comprobante electrónico v4.4 aceptado por Ministerio de Hacienda (Simulación Sandbox)') {
  const ind = estado === 'aceptado' ? '1' : '3';
  return `<?xml version="1.0" encoding="utf-8"?>
<MensajeHacienda xmlns="https://cdn.comprobanteselectronicos.go.cr/xml-schemas/v4.4/mensajeHacienda">
  <Clave>${escapeXml(doc.clave)}</Clave>
  <NombreEmisor>${escapeXml(doc.emisorNombre || '')}</NombreEmisor>
  <Mensaje>${ind}</Mensaje>
  <DetalleMensaje>${escapeXml(detalle)}</DetalleMensaje>
  <MontoTotalImpuesto>${Number(doc.totalImpuesto || 0).toFixed(2)}</MontoTotalImpuesto>
  <TotalFactura>${Number(doc.total || 0).toFixed(2)}</TotalFactura>
</MensajeHacienda>`;
}

export function buildMensajeReceptorXml(compra, tipoMensaje, consecutivo20, emisor) {
  const mensajeNum = tipoMensaje === '05' ? '1' : tipoMensaje === '06' ? '2' : '3';
  const detalleMap = {
    '05': 'Aceptación total del comprobante electrónico de compra',
    '06': 'Aceptación parcial del comprobante electrónico de compra',
    '07': 'Rechazo del comprobante electrónico de compra',
  };
  return `<?xml version="1.0" encoding="utf-8"?>
<MensajeReceptor xmlns="https://cdn.comprobanteselectronicos.go.cr/xml-schemas/v4.4/mensajeReceptor">
  <Clave>${escapeXml(compra.claveProveedor)}</Clave>
  <NumeroCedulaEmisor>${escapeXml(compra.proveedorCedula)}</NumeroCedulaEmisor>
  <FechaEmisionDoc>${escapeXml(new Date().toISOString())}</FechaEmisionDoc>
  <Mensaje>${mensajeNum}</Mensaje>
  <DetalleMensaje>${escapeXml(compra.motivo || detalleMap[tipoMensaje] || 'Confirmación v4.4')}</DetalleMensaje>
  <MontoTotalImpuesto>${Number(compra.totalImpuesto || 0).toFixed(2)}</MontoTotalImpuesto>
  <CodigoActividad>${escapeXml((emisor.actividadesEconomicas && emisor.actividadesEconomicas[0]) || '477201')}</CodigoActividad>
  <CondicionImpuesto>01</CondicionImpuesto>
  <TotalFactura>${Number(compra.totalFactura || 0).toFixed(2)}</TotalFactura>
  <NumeroCedulaReceptor>${escapeXml(emisor.identificacion)}</NumeroCedulaReceptor>
  <NumeroConsecutivoReceptor>${escapeXml(consecutivo20)}</NumeroConsecutivoReceptor>
</MensajeReceptor>`;
}

/**
 * Parser XML real para Factura Electrónica de Proveedores de Costa Rica (v4.3 / v4.4)
 */
export function parseSupplierXml(xmlText) {
  const parser = new DOMParser();
  const xml = parser.parseFromString(xmlText, 'application/xml');
  const parseError = xml.querySelector('parsererror');
  if (parseError) {
    throw new Error('El archivo no contiene un XML válido de Hacienda Costa Rica.');
  }

  const getTag = (parent, names) => {
    for (const n of names) {
      const el = parent.getElementsByTagName(n)[0];
      if (el && el.textContent) return el.textContent.trim();
    }
    return '';
  };

  const clave = getTag(xml, ['Clave']) || buildClave50({ cedula: '3101999999', consecutivo20: buildConsecutivo20('001', '00001', '01', 1) });
  const consecutivo = getTag(xml, ['NumeroConsecutivo']) || clave.slice(21, 41);
  const fechaEmision = getTag(xml, ['FechaEmision']) || new Date().toISOString();
  const moneda = getTag(xml, ['CodigoMoneda']) || 'CRC';
  const tipoCambio = parseFloat(getTag(xml, ['TipoCambio'])) || 1;

  const emisorNode = xml.getElementsByTagName('Emisor')[0] || xml;
  const proveedorNombre = getTag(emisorNode, ['Nombre', 'NombreComercial']) || 'Proveedor Sin Nombre';
  const proveedorCedula = getTag(emisorNode, ['Numero']) || '3101000000';

  const lineasNodes = Array.from(xml.getElementsByTagName('LineaDetalle'));
  const items = lineasNodes.map((node, idx) => {
    const cabys = getTag(node, ['CodigoCABYS', 'Codigo']) || '3526000010100';
    const codCom = node.getElementsByTagName('CodigoComercial')[0];
    const codigo = codCom ? getTag(codCom, ['Codigo']) : `XML-${idx + 1}`;
    const descripcion = getTag(node, ['Detalle']) || `Artículo XML #${idx + 1}`;
    const unidad = getTag(node, ['UnidadMedida']) || 'Unid';
    const cantidad = parseFloat(getTag(node, ['Cantidad'])) || 1;
    const precioUnitario = parseFloat(getTag(node, ['PrecioUnitario'])) || 0;
    const descuentoNode = node.getElementsByTagName('Descuento')[0];
    const descuentoMonto = descuentoNode ? parseFloat(getTag(descuentoNode, ['MontoDescuento'])) || 0 : 0;
    const impuestoNode = node.getElementsByTagName('Impuesto')[0];
    const tarifaIva = impuestoNode ? parseFloat(getTag(impuestoNode, ['Tarifa'])) || 0 : 0;
    const tarifaIvaCodigo = impuestoNode ? getTag(impuestoNode, ['CodigoTarifaIVA', 'CodigoTarifa']) || '' : '';
    const impuestoMonto = impuestoNode ? parseFloat(getTag(impuestoNode, ['Monto'])) || 0 : 0;
    const totalLinea = parseFloat(getTag(node, ['MontoTotalLinea'])) || cantidad * precioUnitario - descuentoMonto + impuestoMonto;

    return {
      codigo,
      cabys,
      descripcion,
      unidad,
      cantidad,
      costoUnitario: precioUnitario,
      descuentoMonto,
      tarifaIva,
      tarifaIvaCodigo,
      impuestoMonto,
      totalLinea,
    };
  });

  const totalImpuesto =
    parseFloat(getTag(xml, ['TotalImpuesto'])) || items.reduce((acc, it) => acc + it.impuestoMonto, 0);
  const totalFactura =
    parseFloat(getTag(xml, ['TotalComprobante'])) || items.reduce((acc, it) => acc + it.totalLinea, 0);

  return {
    claveProveedor: clave,
    consecutivoProveedor: consecutivo,
    fechaEmision,
    moneda,
    tipoCambio,
    proveedorNombre,
    proveedorCedula,
    items,
    totalImpuesto,
    totalFactura,
    rawXml: xmlText,
  };
}

export function generateTicket80mmHtml(doc, emisor) {
  const tipoObj = TIPOS_DOCUMENTO_V44.find((t) => t.code === doc.tipoDocumento);
  const pagoObj = MEDIOS_PAGO_V44.find((m) => m.code === doc.medioPago);
  const rows = (doc.items || [])
    .map(
      (i) => `
      <tr>
        <td style="padding:4px 0; border-bottom:1px dashed #cbd5e1;">
          <div style="font-weight:600;">${i.descripcion}</div>
          <div style="font-size:10px; color:#475569;">${i.cantidad} x ${formatCRC(i.precioUnitario)} • CAByS: ${i.cabys || '-'} • IVA ${i.tarifaIva}%</div>
        </td>
        <td style="text-align:right; vertical-align:top; padding:4px 0; border-bottom:1px dashed #cbd5e1; font-weight:600;">
          ${formatCRC(i.totalLinea)}
        </td>
      </tr>`
    )
    .join('');

  return `<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8" />
  <title>${tipoObj?.name || 'Comprobante'} ${doc.consecutivo}</title>
  <style>
    body { font-family: 'Courier New', monospace; width: 80mm; margin: 0 auto; padding: 12px; color: #0f172a; font-size: 12px; }
    .center { text-align: center; }
    .mono { font-family: monospace; word-break: break-all; font-size: 10px; }
    table { width: 100%; border-collapse: collapse; margin: 8px 0; }
    .tot { display: flex; justify-content: space-between; margin: 3px 0; }
    .grand { font-size: 15px; font-weight: 800; border-top: 2px solid #0f172a; padding-top: 6px; margin-top: 6px; }
    .box { border: 1px solid #cbd5e1; padding: 6px; border-radius: 4px; margin: 8px 0; background: #f8fafc; }
  </style>
</head>
<body>
  <div class="center">
    <div style="font-size:15px; font-weight:800;">${emisor.nombreComercial || emisor.razonSocial}</div>
    <div>${emisor.razonSocial}</div>
    <div>Cédula: ${emisor.identificacion} • Act. Ec.: ${(emisor.actividadesEconomicas || []).join(', ')}</div>
    <div>${emisor.correoNotificaciones}</div>
    <hr style="border:none; border-top:1px dashed #0f172a; margin:8px 0;" />
    <div style="font-weight:800; text-transform:uppercase;">${tipoObj?.name || 'Comprobante Electrónico'} (v4.4)</div>
    <div>Fecha: ${new Date(doc.fecha).toLocaleString('es-CR')}</div>
  </div>

  <div class="box">
    <div><strong>Consecutivo (20 dígitos):</strong></div>
    <div class="mono">${doc.consecutivo}</div>
    <div style="margin-top:4px;"><strong>Clave Numérica (50 dígitos):</strong></div>
    <div class="mono">${doc.clave}</div>
  </div>

  ${
    doc.receptor?.nombre
      ? `<div style="margin:6px 0; font-size:11px;">
          <strong>Receptor:</strong> ${doc.receptor.nombre}<br/>
          <strong>ID:</strong> ${doc.receptor.numeroId || 'N/A'} • <strong>Act. Ec.:</strong> ${doc.receptor.actividadEconomica || 'N/A'}<br/>
          <strong>Correo:</strong> ${doc.receptor.correo || 'N/A'}
         </div>`
      : '<div style="margin:6px 0; font-size:11px;"><strong>Cliente:</strong> Consumidor Final (Tiquete)</div>'
  }

  <table>
    <thead>
      <tr style="border-bottom:1px solid #0f172a;">
        <th style="text-align:left;">Detalle</th>
        <th style="text-align:right;">Total</th>
      </tr>
    </thead>
    <tbody>${rows}</tbody>
  </table>

  <div class="tot"><span>Subtotal Neto:</span><span>${formatCRC(doc.subtotalNeto)}</span></div>
  ${doc.totalDescuentos > 0 ? `<div class="tot"><span>Descuentos:</span><span>-${formatCRC(doc.totalDescuentos)}</span></div>` : ''}
  <div class="tot"><span>IVA Total:</span><span>${formatCRC(doc.totalImpuesto)}</span></div>
  <div class="tot grand"><span>TOTAL:</span><span>${formatCRC(doc.total)}</span></div>
  <div class="tot" style="margin-top:6px;"><span>Medio de Pago:</span><span>${pagoObj?.label || doc.medioPago}</span></div>

  <hr style="border:none; border-top:1px dashed #0f172a; margin:10px 0;" />
  <div class="center" style="font-size:10px; line-height:1.4;">
    Autorizado mediante resolución de Facturación Electrónica v4.4 (MH-DGT-RES-0027-2024 / TRIBU-CR) de la Dirección General de Tributación, Ministerio de Hacienda de Costa Rica.<br/>
    Entorno: ${emisor.entorno === 'produccion' ? 'PRODUCCIÓN' : 'PRUEBAS / SANDBOX'}
  </div>
</body>
</html>`;
}

export function generateCashCloseHtml(cierre, emisor) {
  return `<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8" />
  <title>Cierre de Caja ${cierre.id}</title>
  <style>
    body { font-family: system-ui, -apple-system, sans-serif; max-width: 720px; margin: 24px auto; padding: 24px; color: #0f172a; border: 1px solid #e2e8f0; border-radius: 12px; }
    h1 { margin: 0 0 4px 0; font-size: 20px; }
    table { width: 100%; border-collapse: collapse; margin-top: 16px; }
    th, td { border-bottom: 1px solid #e2e8f0; padding: 10px 8px; text-align: left; font-size: 13px; }
    th { background: #f8fafc; font-weight: 700; }
    .right { text-align: right; font-family: monospace; }
    .badge { display: inline-block; padding: 4px 10px; border-radius: 999px; font-size: 12px; font-weight: 700; background: #ecfdf5; color: #065f46; }
  </style>
</head>
<body>
  <div style="display:flex; justify-content:space-between; align-items:center;">
    <div>
      <h1>Cierre de Caja Diario — ${emisor.nombreComercial}</h1>
      <div style="color:#64748b; font-size:13px;">Fecha: ${new Date(cierre.fecha).toLocaleString('es-CR')} • Responsable: ${cierre.cajero}</div>
    </div>
    <span class="badge">${cierre.id}</span>
  </div>
  <table>
    <thead>
      <tr>
        <th>Medio de Pago</th>
        <th class="right">Esperado Sistema</th>
        <th class="right">Conteo Físico / Reportado</th>
        <th class="right">Diferencia</th>
      </tr>
    </thead>
    <tbody>
      ${cierre.desglose
        .map(
          (row) => `
      <tr>
        <td>${row.label}</td>
        <td class="right">${formatCRC(row.esperado)}</td>
        <td class="right">${formatCRC(row.reportado)}</td>
        <td class="right" style="color:${row.diferencia === 0 ? '#059669' : '#dc2626'}; font-weight:700;">${formatCRC(row.diferencia)}</td>
      </tr>`
        )
        .join('')}
      <tr style="background:#f8fafc; font-weight:800;">
        <td>TOTAL GENERAL</td>
        <td class="right">${formatCRC(cierre.totalEsperado)}</td>
        <td class="right">${formatCRC(cierre.totalReportado)}</td>
        <td class="right" style="color:${cierre.diferenciaTotal === 0 ? '#059669' : '#dc2626'};">${formatCRC(cierre.diferenciaTotal)}</td>
      </tr>
    </tbody>
  </table>
  <p style="margin-top:16px; font-size:13px;"><strong>Observaciones:</strong> ${cierre.notas || 'Sin observaciones.'}</p>
  <p style="font-size:12px; color:#64748b;">Destinatarios de correo configurados: ${(cierre.destinatarios || []).join(', ')}</p>
</body>
</html>`;
}

export function downloadTextFile(filename, content, mimeType = 'text/plain;charset=utf-8') {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function downloadThreeFilePackage(doc, emisor) {
  const xmlSigned = buildSignedXmlV44(doc, emisor);
  const xmlResp = buildHaciendaResponseXml(doc, doc.estadoHacienda === 'rechazado' ? 'rechazado' : 'aceptado', doc.mensajeHacienda);
  const htmlTicket = generateTicket80mmHtml(doc, emisor);

  downloadTextFile(`FEv44_${doc.consecutivo}_Firmado.xml`, xmlSigned, 'application/xml;charset=utf-8');
  setTimeout(() => {
    downloadTextFile(`MH_Respuesta_${doc.consecutivo}.xml`, xmlResp, 'application/xml;charset=utf-8');
  }, 200);
  setTimeout(() => {
    downloadTextFile(`Representacion_${doc.consecutivo}.html`, htmlTicket, 'text/html;charset=utf-8');
  }, 400);
}
