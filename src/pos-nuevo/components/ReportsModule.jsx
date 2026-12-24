import React, { useMemo, useState } from 'react';
import * as XLSX from 'xlsx';
import {
  FileBarChart2,
  ChevronRight,
  Search,
  FileSpreadsheet,
  Printer,
  Package,
  Receipt,
} from 'lucide-react';
import { usePosNuevo } from '../store/PosNuevoContext';
import { formatCRC, MEDIOS_PAGO_V44 } from '../data/haciendaConstants';

const REPORT_TREE = [
  {
    category: 'Inventario',
    icon: Package,
    subcategories: [
      {
        name: 'Existencias',
        reports: [
          'Con Costo',
          'Con Costo en Dólares',
          'Negativas con Costo',
          'Localización',
          'Por Departamento',
          'Por Categoría',
          'Por Subcategoría',
          'Equivalencias Unidades de Medida',
          'Por Marca',
          'Por Casa',
          'Por Bodega con Precio',
          'Costo Existencias',
          'Vale Pendiente por Cliente',
          'Por Bodega por Proveedor',
          'Vale Pendiente por Artículo',
        ],
      },
      {
        name: 'Movimientos',
        reports: [
          'Kardex',
          'Movimientos Generales',
          'Mov Interbodega por Estado',
          'Traslados',
          'Movimientos por Estado',
          'Artículos Comprometidos',
          'Mov con Comprometido',
          'Mov con Tránsito',
          'Movimientos Inventario por tipo',
          'Contable',
          'Comentarios por Movimientos',
          'Ajustes por Toma Física',
          'Artículos en Tránsito',
          'Artículos Comprometidos por Módulo',
          'Bonificaciones del CEDI',
        ],
      },
    ],
  },
  {
    category: 'Ventas',
    icon: Receipt,
    subcategories: [
      {
        name: 'Cierres',
        reports: [
          'Por Sucursal',
          'Por Caja',
          'Por Cajero',
          'Retiros por Sucursal',
          'Retiros por Caja',
          'Retiros por Cajero',
          'Detalle con Ventas',
          'Detalle con Formas Pago',
          'Resumen',
          'Diario por Caja',
          'Cierres Pendientes',
          'Faltantes Sobrantes de Caja',
          'Retiros por Cajero Detallado',
          'Retiro Diversificado',
          'Transacciones por Cierre de Autorizador',
        ],
      },
      {
        name: 'Ventas Cerradas',
        reports: [
          'Ventas por Caja',
          'Ventas por Cajero (Resumido y Detallado)',
          'Por Hora',
          'Por Vendedor por Tipo Documento',
          'Por Zona',
          'Por Tipo Cliente',
          'Por Cliente Artículo Cantidad y Monto',
          'Ventas por Sucursal Dólar (Gráfico)',
          'Tickets con Descuento',
          'Descuentos por Cliente',
          'Prom. Ventas de Artículos',
          'Cobro de Tarjetas',
          'Números de Serie',
          'Por Artículo con Cupón Automático',
          'Ventas y Saldos Inventario',
          'Equivalencias Unidades de Medida',
          'Ventas por Tipo de Impuesto',
          'Ventas por Vendedor por Departamento',
          'Ventas por Categoría y Vendedor',
          'Ventas por Categoría',
          'Ventas por Categoría y Artículo',
          'Ventas por Categoría a Domicilio',
          'Pagos con Tarjeta por Autorizador',
          'Ventas con Descuentos de Laboratorios',
        ],
      },
      {
        name: 'Ventas Generales',
        reports: [
          'Por Cajero',
          'Por Cliente',
          'Por Vendedor',
          'De Tickets por Cajero',
          'Devoluciones por Cajero',
          'Devoluciones por Cierre',
          'Con Tarjeta por Caja',
          'Con Tarjeta por Cajero',
          'Ventas por Sucursal Detallado',
          'Ventas de Servicio',
          'Ventas por Tipo Servicio',
          'Ventas por Proveedor',
          'Prefacturas Cedi por Usuario',
          'Utilidad por Ruta',
          'Devoluciones con Saldos',
          'Artículos sin Movimientos',
          'Metas por Sucursal',
          'Ventas por Sucursal por Tipo de Venta',
          'Bitácora de Transacciones',
          'Bitácora de Resoluciones',
          'Estado de Consecutivos',
          'Ventas Mensuales Detallado',
        ],
      },
    ],
  },
];

const TIPO_CAMBIO_USD = 518.5;

export default function ReportsModule() {
  const { data, notify } = usePosNuevo();
  const [selectedCategory, setSelectedCategory] = useState('Inventario');
  const [selectedSubcategory, setSelectedSubcategory] = useState('Existencias');
  const [selectedReport, setSelectedReport] = useState('Con Costo');
  const [menuSearch, setMenuSearch] = useState('');

  const filteredTree = useMemo(() => {
    const q = menuSearch.trim().toLowerCase();
    if (!q) return REPORT_TREE;
    return REPORT_TREE.map((cat) => ({
      ...cat,
      subcategories: cat.subcategories
        .map((sub) => ({
          ...sub,
          reports: sub.reports.filter(
            (r) => r.toLowerCase().includes(q) || sub.name.toLowerCase().includes(q)
          ),
        }))
        .filter((sub) => sub.reports.length > 0),
    })).filter((cat) => cat.subcategories.length > 0);
  }, [menuSearch]);

  // Dynamic dataset builder fed by real Sandbox data
  const reportDataset = useMemo(() => {
    const prods = data.productos || [];
    const ventas = data.ventas || [];
    const kardex = data.kardex || [];
    const cierres = data.cierresCaja || [];

    if (selectedCategory === 'Inventario' && selectedSubcategory === 'Existencias') {
      const rows = prods
        .filter((p) =>
          selectedReport === 'Negativas con Costo'
            ? (Number(p.stockSucursal) || 0) + (Number(p.stockBodega) || 0) <= 0
            : true
        )
        .map((p) => {
          const totalStock = (Number(p.stockSucursal) || 0) + (Number(p.stockBodega) || 0);
          const costoTotal = totalStock * (Number(p.costoActual) || 0);
          return {
            Código: p.codigo,
            Producto: p.descripcion,
            Categoría: p.categoria || 'General',
            Unidad: p.unidad || 'Unid',
            'Sucursal': p.stockSucursal,
            'Bodega': p.stockBodega,
            'Total Stock': totalStock,
            'Costo Unit.':
              selectedReport === 'Con Costo en Dólares'
                ? `$${((Number(p.costoActual) || 0) / TIPO_CAMBIO_USD).toFixed(2)}`
                : formatCRC(p.costoActual),
            'Valor Inventario':
              selectedReport === 'Con Costo en Dólares'
                ? `$${(costoTotal / TIPO_CAMBIO_USD).toFixed(2)}`
                : formatCRC(costoTotal),
            'Precio Detalle': formatCRC(p.precios?.detalle || 0),
          };
        });
      return { columns: rows[0] ? Object.keys(rows[0]) : ['Código', 'Producto', 'Total Stock'], rows };
    }

    if (selectedCategory === 'Inventario' && selectedSubcategory === 'Movimientos') {
      if (selectedReport === 'Ajustes por Toma Física') {
        const rows = (data.tomasFisicas || []).map((tf) => ({
          'N° Toma': tf.id,
          Fecha: new Date(tf.fecha).toLocaleString('es-CR'),
          Bodega: tf.bodega,
          Categoría: tf.categoria,
          Sobrantes: `+${tf.totalSobrantes}`,
          Faltantes: `-${tf.totalFaltantes}`,
          'Ajuste Entrada': tf.ajusteEntradaId || '-',
          'Ajuste Salida': tf.ajusteSalidaId || '-',
        }));
        return {
          columns: rows[0] ? Object.keys(rows[0]) : ['N° Toma', 'Fecha', 'Bodega', 'Sobrantes', 'Faltantes'],
          rows,
        };
      }
      const rows = kardex.map((k) => ({
        Fecha: new Date(k.fecha).toLocaleString('es-CR'),
        Tipo: k.tipo,
        Documento: k.documento,
        Bodega: k.bodega,
        Código: k.codigo,
        Producto: k.producto,
        Cantidad: k.cantidad,
        'Costo Total': formatCRC(k.costoTotal),
        Saldo: k.saldoResultante,
        Usuario: k.usuario,
      }));
      return {
        columns: rows[0] ? Object.keys(rows[0]) : ['Fecha', 'Tipo', 'Documento', 'Producto', 'Cantidad'],
        rows,
      };
    }

    if (selectedCategory === 'Ventas' && selectedSubcategory === 'Cierres') {
      const rows = cierres.map((c) => ({
        'N° Cierre': c.id,
        Fecha: new Date(c.fecha).toLocaleString('es-CR'),
        'Caja / Cajero': c.cajero,
        'Esperado': formatCRC(c.totalEsperado),
        'Reportado': formatCRC(c.totalReportado),
        'Diferencia': formatCRC(c.diferenciaTotal),
        Observaciones: c.notas || '-',
      }));
      return {
        columns: rows[0] ? Object.keys(rows[0]) : ['N° Cierre', 'Fecha', 'Caja / Cajero', 'Esperado', 'Reportado', 'Diferencia'],
        rows,
      };
    }

    // Ventas Cerradas / Ventas Generales
    if (selectedReport === 'Estado de Consecutivos') {
      const cons = data.emisor?.consecutivos || {};
      const rows = Object.entries(cons).map(([code, num]) => ({
        'Tipo Doc': code,
        Sucursal: data.emisor.sucursal,
        Terminal: data.emisor.terminal,
        'Último Consecutivo': num,
        Entorno: data.emisor.entorno,
      }));
      return { columns: Object.keys(rows[0] || {}), rows };
    }

    const filteredVentas = ventas.filter((v) => {
      if (selectedReport === 'Ventas por Categoría a Domicilio') return Boolean(v.esExpress);
      if (selectedReport.includes('Devoluciones')) return v.tipoDocumento === '03' || Boolean(v.anuladoPorNC);
      if (selectedReport.includes('Tarjeta')) return v.medioPago === '02';
      if (selectedReport.includes('Descuento')) return Number(v.totalDescuentos || 0) > 0;
      return true;
    });

    const rows = filteredVentas.map((v) => {
      const mp = MEDIOS_PAGO_V44.find((m) => m.code === v.medioPago)?.short || v.medioPago;
      return {
        Fecha: new Date(v.fecha).toLocaleString('es-CR'),
        Tipo: v.tipoDocumento,
        Consecutivo: v.consecutivo,
        Cliente: v.receptor?.nombre || 'Consumidor Final',
        Vendedor: v.vendedor || 'Cajero Principal',
        Express: v.esExpress ? `Sí (${v.mensajero || 'Sin mensajero'})` : 'No',
        'Medio Pago': mp,
        Descuento: formatCRC(v.totalDescuentos || 0),
        IVA: formatCRC(v.totalImpuesto || 0),
        Total: formatCRC(v.total || 0),
      };
    });
    return {
      columns: rows[0] ? Object.keys(rows[0]) : ['Fecha', 'Consecutivo', 'Cliente', 'Vendedor', 'Total'],
      rows,
    };
  }, [selectedCategory, selectedSubcategory, selectedReport, data]);

  const handleExport = () => {
    const ws = XLSX.utils.json_to_sheet(reportDataset.rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Reporte');
    XLSX.writeFile(wb, `Reporte_${selectedSubcategory}_${selectedReport.replace(/[^a-zA-Z0-9]/g, '_')}.xlsx`);
    notify(`Reporte "${selectedReport}" exportado a Excel.`, 'success');
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
      {/* Left 2-Level Logical Data Navigation Menu */}
      <aside className="lg:col-span-4 xl:col-span-3 pn-card p-3.5 space-y-3">
        <div className="flex items-center gap-2 border-b border-slate-100 pb-2.5">
          <FileBarChart2 className="h-5 w-5 text-emerald-600" />
          <div>
            <h2 className="text-sm font-extrabold text-slate-900">Centro de Reportes</h2>
            <p className="text-[11px] text-slate-500">Estructura Inventario &amp; Ventas</p>
          </div>
        </div>

        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={menuSearch}
            onChange={(e) => setMenuSearch(e.target.value)}
            placeholder="Buscar reporte..."
            className="w-full rounded-xl border border-slate-200 bg-slate-50 py-1.5 pl-8 pr-3 text-xs focus:bg-white"
          />
        </div>

        <div className="max-h-[600px] overflow-y-auto space-y-3 pr-1">
          {filteredTree.map((cat) => {
            const CatIcon = cat.icon;
            return (
              <div key={cat.category} className="space-y-1.5">
                <div className="flex items-center gap-1.5 px-2 text-xs font-extrabold uppercase tracking-wide text-emerald-800">
                  <CatIcon className="h-3.5 w-3.5" /> {cat.category}
                </div>
                {cat.subcategories.map((sub) => (
                  <div key={sub.name} className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-2 space-y-1">
                    <div className="px-1.5 text-[11px] font-extrabold text-slate-700 flex items-center justify-between">
                      <span>{sub.name}</span>
                      <span className="rounded-full bg-white px-1.5 py-0.5 text-[10px] font-mono text-slate-400">
                        {sub.reports.length}
                      </span>
                    </div>
                    <div className="space-y-0.5">
                      {sub.reports.map((rep) => {
                        const active =
                          selectedCategory === cat.category &&
                          selectedSubcategory === sub.name &&
                          selectedReport === rep;
                        return (
                          <button
                            key={rep}
                            type="button"
                            onClick={() => {
                              setSelectedCategory(cat.category);
                              setSelectedSubcategory(sub.name);
                              setSelectedReport(rep);
                            }}
                            className={`flex w-full items-center justify-between rounded-lg px-2 py-1.5 text-left text-[11px] font-semibold transition ${
                              active
                                ? 'bg-gradient-to-r from-emerald-600 to-teal-600 text-white shadow-sm'
                                : 'text-slate-600 hover:bg-white hover:text-slate-900'
                            }`}
                          >
                            <span className="truncate">{rep}</span>
                            {active && <ChevronRight className="h-3.5 w-3.5 shrink-0" />}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            );
          })}
        </div>
      </aside>

      {/* Right Report Viewer */}
      <section className="lg:col-span-8 xl:col-span-9 pn-card p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
          <div>
            <div className="flex items-center gap-1.5 text-[11px] font-bold text-emerald-700">
              <span>{selectedCategory}</span>
              <ChevronRight className="h-3 w-3" />
              <span>{selectedSubcategory}</span>
            </div>
            <h3 className="text-base font-extrabold text-slate-900">{selectedReport}</h3>
            <p className="text-xs text-slate-500">
              {reportDataset.rows.length} registro(s) • Generado en tiempo real desde el Sandbox
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => window.print()}
              className="pn-btn-outline inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold"
            >
              <Printer className="h-3.5 w-3.5" /> Imprimir
            </button>
            <button
              onClick={handleExport}
              className="pn-btn-primary inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-extrabold"
            >
              <FileSpreadsheet className="h-4 w-4" /> Exportar Excel
            </button>
          </div>
        </div>

        <div className="overflow-x-auto rounded-xl border border-slate-200">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200">
              <tr>
                {reportDataset.columns.map((col) => (
                  <th key={col} className="px-3 py-2.5 font-bold whitespace-nowrap">
                    {col}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {reportDataset.rows.length === 0 ? (
                <tr>
                  <td colSpan={Math.max(1, reportDataset.columns.length)} className="px-4 py-12 text-center text-slate-400">
                    No hay registros para este reporte con los datos actuales del Sandbox.
                  </td>
                </tr>
              ) : (
                reportDataset.rows.map((row, idx) => (
                  <tr key={idx} className="hover:bg-slate-50/70">
                    {reportDataset.columns.map((col) => (
                      <td key={col} className="px-3 py-2.5 text-slate-700 whitespace-nowrap">
                        {String(row[col] ?? '-')}
                      </td>
                    ))}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
