import { useEffect, useState, useMemo } from 'react';
import { supabase } from '../supabase/supabaseClient';

export default function Reportes() {
  const [ventas, setVentas] = useState([]);
  const [loading, setLoading] = useState(true);
  const [periodo, setPeriodo] = useState('TODOS');
  const [fechaDesde, setFechaDesde] = useState('');
  const [fechaHasta, setFechaHasta] = useState('');

  async function cargarVentas() {
    try {
      setLoading(true);

      // 1. Cargar ventas completadas
      const { data: ventasData, error } = await supabase
        .from('ventas')
        .select('*')
        .eq('estado', 'COMPLETADA')
        .order('fecha_venta', { ascending: false });
      if (error) throw error;

      if (!ventasData || ventasData.length === 0) {
        setVentas([]);
        setLoading(false);
        return;
      }

      // 2. Cargar detalles
      const ventaIds = ventasData.map(v => v.id);
      const { data: detallesData, error: detError } = await supabase
        .from('venta_detalles')
        .select('*')
        .in('venta_id', ventaIds);
      if (detError) throw detError;

      // 3. Cargar nombres de productos
      const productIds = [...new Set((detallesData || []).map(d => d.product_id).filter(Boolean))];
      let prodMap = {};
      if (productIds.length > 0) {
        const { data: prodData } = await supabase
          .from('productos')
          .select('id, nombre')
          .in('id', productIds);
        (prodData || []).forEach(p => { prodMap[p.id] = p.nombre; });
      }

      // 4. Merge
      const merged = [];
      ventasData.forEach(venta => {
        const misDetalles = (detallesData || []).filter(d => d.venta_id === venta.id);
        if (misDetalles.length === 0) {
          merged.push({
            id: venta.id,
            fecha_venta: venta.fecha_venta,
            metodo_pago: venta.metodo_pago || venta.payment_method,
            total_pagado_soles: venta.total || 0,
            ganancia_neta_soles: venta.ganancia_neta_soles || 0,
            producto_nombre: '(sin producto)',
            cantidad: 0,
            precio_costo_soles: 0,
          });
        } else {
          misDetalles.forEach(det => {
            merged.push({
              id: venta.id,
              fecha_venta: venta.fecha_venta,
              metodo_pago: venta.metodo_pago || venta.payment_method,
              total_pagado_soles: venta.total || 0,
              ganancia_neta_soles: venta.ganancia_neta_soles || 0,
              producto_nombre: prodMap[det.product_id] || ('Producto #' + (det.product_id || '?')),
              cantidad: det.cantidad || 0,
              precio_costo_soles: det.precio_costo || 0,
            });
          });
        }
      });

      setVentas(merged);
    } catch (error) {
      console.error('Error cargando reportes:', error.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    cargarVentas();
  }, []);

  const hoy = new Date();
  const inicioHoy = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate());
  const inicioSemana = new Date(hoy);
  inicioSemana.setDate(hoy.getDate() - hoy.getDay());
  inicioSemana.setHours(0, 0, 0, 0);
  const inicioMes = new Date(hoy.getFullYear(), hoy.getMonth(), 1);
  const inicioAnio = new Date(hoy.getFullYear(), 0, 1);

  const ventasFiltradas = useMemo(() => {
    return ventas.filter(v => {
      const fechaVenta = new Date(v.fecha_venta);
      fechaVenta.setHours(0, 0, 0, 0);
      let cumplePeriodo = true;

      if (periodo === 'HOY') cumplePeriodo = fechaVenta >= inicioHoy;
      else if (periodo === 'SEMANA') cumplePeriodo = fechaVenta >= inicioSemana;
      else if (periodo === 'MES') cumplePeriodo = fechaVenta >= inicioMes;
      else if (periodo === 'AÑO') cumplePeriodo = fechaVenta >= inicioAnio;
      else if (periodo === 'PERSONALIZADO') {
        if (fechaDesde) {
          cumplePeriodo = cumplePeriodo && fechaVenta >= new Date(fechaDesde + 'T00:00:00');
        }
        if (fechaHasta) {
          cumplePeriodo = cumplePeriodo && fechaVenta <= new Date(fechaHasta + 'T23:59:59');
        }
        if (!fechaDesde && !fechaHasta) cumplePeriodo = true;
      }

      return cumplePeriodo;
    });
  }, [ventas, periodo, fechaDesde, fechaHasta]);

  const kpis = useMemo(() => {
    const ventasUnicas = new Map();
    ventasFiltradas.forEach(v => {
      if (!ventasUnicas.has(v.id)) ventasUnicas.set(v.id, v);
    });
    const unicas = [...ventasUnicas.values()];

    const totalVentas = unicas.reduce((sum, v) => sum + Number(v.total_pagado_soles || 0), 0);
    const totalGanancias = unicas.reduce((sum, v) => sum + Number(v.ganancia_neta_soles || 0), 0);
    const totalCosto = ventasFiltradas.reduce((sum, v) => sum + (Number(v.precio_costo_soles || 0) * Number(v.cantidad || 0)), 0);
    const cantUnidades = ventasFiltradas.reduce((sum, v) => sum + Number(v.cantidad || 0), 0);
    const margen = totalVentas > 0 ? ((totalGanancias / totalVentas) * 100) : 0;

    return { totalVentas, totalGanancias, totalCosto, cantUnidades, margen, cantidadOperaciones: unicas.length };
  }, [ventasFiltradas]);

  const ventasPorProducto = useMemo(() => {
    const mapa = {};
    ventasFiltradas.forEach(v => {
      const key = v.producto_nombre || 'Producto sin nombre';
      if (!mapa[key]) mapa[key] = { nombre: key, cantidad: 0, total: 0, ganancia: 0 };
      mapa[key].cantidad += Number(v.cantidad || 0);
      mapa[key].total += Number(v.total_pagado_soles || 0);
      mapa[key].ganancia += Number(v.ganancia_neta_soles || 0);
    });
    return Object.values(mapa).sort((a, b) => b.total - a.total).slice(0, 10);
  }, [ventasFiltradas]);

  const ventasPorMetodo = useMemo(() => {
    const ventasUnicas = new Map();
    ventasFiltradas.forEach(v => {
      if (!ventasUnicas.has(v.id)) ventasUnicas.set(v.id, v);
    });
    const unicas = [...ventasUnicas.values()];
    const mapa = {};
    unicas.forEach(v => {
      const key = v.metodo_pago || 'OTRO';
      if (!mapa[key]) mapa[key] = { metodo: key, total: 0, cantidad: 0 };
      mapa[key].total += Number(v.total_pagado_soles || 0);
      mapa[key].cantidad += 1;
    });
    return Object.values(mapa).sort((a, b) => b.total - a.total);
  }, [ventasFiltradas]);

  const ventasPorDia = useMemo(() => {
    const ventasUnicas = new Map();
    ventasFiltradas.forEach(v => {
      if (!ventasUnicas.has(v.id)) ventasUnicas.set(v.id, v);
    });
    const unicas = [...ventasUnicas.values()];
    const mapa = {};
    unicas.forEach(v => {
      const fecha = new Date(v.fecha_venta);
      const key = fecha.toLocaleDateString('es-PE', { day: '2-digit', month: '2-digit' });
      if (!mapa[key]) mapa[key] = { fecha: key, total: 0, ganancia: 0, cantidad: 0 };
      mapa[key].total += Number(v.total_pagado_soles || 0);
      mapa[key].ganancia += Number(v.ganancia_neta_soles || 0);
      mapa[key].cantidad += 1;
    });
    return Object.values(mapa).sort((a, b) => {
      const [da, ma] = a.fecha.split('/');
      const [db, mb] = b.fecha.split('/');
      return new Date(2026, ma - 1, da) - new Date(2026, mb - 1, db);
    });
  }, [ventasFiltradas]);

  const maxTotalDia = useMemo(() => {
    if (ventasPorDia.length === 0) return 1;
    return Math.max(...ventasPorDia.map(d => d.total));
  }, [ventasPorDia]);

  const formatearMetodo = (metodo) => {
    const metodos = {
      'EFECTIVO': '💵 Efectivo',
      'YAPE': '📱 Yape / Plin',
      'TARJETA': '💳 Tarjeta',
      'TRANSFERENCIA': '🏦 Transferencia',
      'CONTADO': '💵 Contado'
    };
    return metodos[metodo] || metodo;
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#F0EAE1] flex justify-center items-center">
        <p className="text-neutral-500 font-serif tracking-widest animate-pulse text-sm">CARGANDO REPORTES...</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F0EAE1] text-[#1A1A1A] font-sans pb-24 md:pb-12">
      <div className="bg-white border-b border-[#DED4C6] px-4 py-4 md:px-8 shadow-sm">
        <h1 className="text-lg md:text-xl font-serif font-bold tracking-wider uppercase flex items-center gap-2">
          <span className="text-2xl">📊</span> Reportes y Ganancias
        </h1>
        <p className="text-xs text-neutral-500 font-light mt-0.5">
          Basado en {ventas.length} líneas de ventas completadas
        </p>
      </div>

      <main className="max-w-7xl mx-auto px-4 pt-4 md:pt-6 md:px-8 space-y-4 md:space-y-6">
        {/* SELECTOR DE PERÍODO */}
        <div className="bg-white p-4 rounded-2xl border border-[#DED4C6] shadow-sm space-y-3">
          <div className="flex flex-wrap gap-2">
            {[
              { key: 'TODOS', label: '📅 Todo' },
              { key: 'HOY', label: '☀️ Hoy' },
              { key: 'SEMANA', label: '📆 Esta Semana' },
              { key: 'MES', label: '🗓️ Este Mes' },
              { key: 'AÑO', label: '📅 Este Año' },
              { key: 'PERSONALIZADO', label: '⚙️ Personalizado' },
            ].map(p => (
              <button
                key={p.key}
                type="button"
                onClick={() => setPeriodo(p.key)}
                className={`px-3 py-1.5 rounded-xl text-[10px] md:text-xs font-bold uppercase tracking-wider whitespace-nowrap transition-all ${
                  periodo === p.key
                    ? 'bg-[#F8B3A8] text-[#1A1A1A] shadow-sm'
                    : 'bg-[#FBF9F6] border border-[#DED4C6] text-neutral-600'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>

          {periodo === 'PERSONALIZADO' && (
            <div className="flex flex-col md:flex-row gap-2 items-center pt-2 border-t border-[#DED4C6]">
              <span className="text-[10px] font-bold text-neutral-500 uppercase">Rango:</span>
              <input
                type="date"
                value={fechaDesde}
                onChange={e => setFechaDesde(e.target.value)}
                className="w-full md:w-auto bg-[#FBF9F6] border border-[#DED4C6] rounded-xl px-3 py-2.5 text-xs"
              />
              <span className="text-xs text-neutral-400">a</span>
              <input
                type="date"
                value={fechaHasta}
                onChange={e => setFechaHasta(e.target.value)}
                className="w-full md:w-auto bg-[#FBF9F6] border border-[#DED4C6] rounded-xl px-3 py-2.5 text-xs"
              />
              {(fechaDesde || fechaHasta) && (
                <button
                  type="button"
                  onClick={() => { setFechaDesde(''); setFechaHasta(''); }}
                  className="text-red-400 text-[10px] font-bold bg-red-50 px-3 py-2.5 rounded-xl"
                >
                  ✕ Limpiar
                </button>
              )}
            </div>
          )}
        </div>

        {/* KPI'S */}
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
          <div className="bg-white p-3 md:p-4 rounded-2xl border border-[#DED4C6] shadow-sm text-center">
            <span className="text-[9px] md:text-[10px] font-bold uppercase text-neutral-500 tracking-wider">Operaciones</span>
            <span className="block text-xl md:text-2xl font-black text-neutral-800 font-mono mt-1">{kpis.cantidadOperaciones}</span>
          </div>
          <div className="bg-white p-3 md:p-4 rounded-2xl border border-[#DED4C6] shadow-sm text-center">
            <span className="text-[9px] md:text-[10px] font-bold uppercase text-neutral-500 tracking-wider">Unidades</span>
            <span className="block text-xl md:text-2xl font-black text-neutral-800 font-mono mt-1">{kpis.cantUnidades}</span>
          </div>
          <div className="bg-white p-3 md:p-4 rounded-2xl border border-[#DED4C6] shadow-sm text-center">
            <span className="text-[9px] md:text-[10px] font-bold uppercase text-neutral-500 tracking-wider">Costo Total</span>
            <span className="block text-lg md:text-xl font-black text-neutral-600 font-mono mt-1">S/ {kpis.totalCosto.toFixed(2)}</span>
          </div>
          <div className="bg-white p-3 md:p-4 rounded-2xl border border-[#DED4C6] shadow-sm text-center">
            <span className="text-[9px] md:text-[10px] font-bold uppercase text-neutral-500 tracking-wider">Ventas Brutas</span>
            <span className="block text-lg md:text-xl font-black text-neutral-900 font-mono mt-1">S/ {kpis.totalVentas.toFixed(2)}</span>
          </div>
          <div className="bg-white p-3 md:p-4 rounded-2xl border border-green-200 shadow-sm text-center bg-green-50/50">
            <span className="text-[9px] md:text-[10px] font-bold uppercase text-green-700 tracking-wider">Ganancia Neta</span>
            <span className="block text-lg md:text-xl font-black text-green-600 font-mono mt-1">S/ {kpis.totalGanancias.toFixed(2)}</span>
          </div>
          <div className="bg-white p-3 md:p-4 rounded-2xl border border-blue-200 shadow-sm text-center bg-blue-50/50">
            <span className="text-[9px] md:text-[10px] font-bold uppercase text-blue-700 tracking-wider">Margen</span>
            <span className="block text-lg md:text-xl font-black text-blue-600 font-mono mt-1">{kpis.margen.toFixed(1)}%</span>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 md:gap-6">
          {/* VENTAS POR DÍA */}
          <div className="bg-white p-4 md:p-6 rounded-2xl border border-[#DED4C6] shadow-sm space-y-3">
            <h3 className="font-serif text-sm font-bold text-neutral-900 uppercase tracking-wide">📈 Ventas por Día (S/)</h3>
            {ventasPorDia.length === 0 ? (
              <p className="text-neutral-400 text-sm text-center py-8">Sin datos para el período seleccionado.</p>
            ) : (
              <div className="flex items-end gap-1 md:gap-2 h-40 md:h-56">
                {ventasPorDia.map((d, i) => {
                  const altura = maxTotalDia > 0 ? (d.total / maxTotalDia) * 100 : 0;
                  return (
                    <div key={i} className="flex-1 flex flex-col items-center justify-end h-full group relative">
                      <span className="text-[8px] md:text-[10px] font-mono font-bold text-neutral-600 mb-1 opacity-0 group-hover:opacity-100 transition-opacity absolute -top-6 md:-top-8 bg-neutral-800 text-white px-1.5 py-0.5 rounded-md whitespace-nowrap">
                        S/ {d.total.toFixed(0)}
                      </span>
                      <div
                        className="w-full bg-gradient-to-t from-[#F8B3A8] to-[#FAD7C9] rounded-t-lg transition-all duration-300 hover:from-[#F7A69A] hover:to-[#F8B3A8] min-h-[2px]"
                        style={{ height: `${Math.max(altura, 2)}%` }}
                      />
                      <span className="text-[7px] md:text-[9px] text-neutral-500 font-bold mt-1.5 rotate-45 md:rotate-0 origin-left md:origin-center">
                        {d.fecha}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* MÉTODOS DE PAGO */}
          <div className="bg-white p-4 md:p-6 rounded-2xl border border-[#DED4C6] shadow-sm space-y-3">
            <h3 className="font-serif text-sm font-bold text-neutral-900 uppercase tracking-wide">💳 Por Método de Pago</h3>
            {ventasPorMetodo.length === 0 ? (
              <p className="text-neutral-400 text-sm text-center py-8">Sin datos.</p>
            ) : (
              <div className="space-y-2">
                {ventasPorMetodo.map(m => {
                  const pct = kpis.totalVentas > 0 ? (m.total / kpis.totalVentas) * 100 : 0;
                  return (
                    <div key={m.metodo} className="space-y-1">
                      <div className="flex justify-between text-xs font-bold">
                        <span className="text-neutral-800">{formatearMetodo(m.metodo)}</span>
                        <span className="font-mono text-neutral-600">S/ {m.total.toFixed(2)} ({pct.toFixed(0)}%)</span>
                      </div>
                      <div className="w-full bg-neutral-100 rounded-full h-2.5 overflow-hidden">
                        <div
                          className="bg-[#F8B3A8] h-full rounded-full transition-all duration-500"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* TOP 10 PRODUCTOS */}
          <div className="bg-white p-4 md:p-6 rounded-2xl border border-[#DED4C6] shadow-sm space-y-3 lg:col-span-2">
            <h3 className="font-serif text-sm font-bold text-neutral-900 uppercase tracking-wide">🏆 Top 10 Productos Más Vendidos</h3>
            {ventasPorProducto.length === 0 ? (
              <p className="text-neutral-400 text-sm text-center py-8">Sin datos.</p>
            ) : (
              <div className="space-y-2">
                {ventasPorProducto.map((p, i) => {
                  const maxTotal = ventasPorProducto[0]?.total || 1;
                  const pctBarra = (p.total / maxTotal) * 100;
                  return (
                    <div key={p.nombre} className="flex items-center gap-3 text-xs">
                      <span className="w-6 h-6 rounded-full bg-[#FBF9F6] border border-[#DED4C6] flex items-center justify-center font-black text-[10px] text-neutral-500 shrink-0">
                        {i + 1}
                      </span>
                      <div className="flex-1 min-w-0 space-y-1">
                        <div className="flex justify-between items-baseline">
                          <span className="font-bold text-neutral-800 truncate">{p.nombre}</span>
                          <span className="font-mono font-black text-neutral-900 shrink-0 ml-2 text-[10px] md:text-xs">S/ {p.total.toFixed(2)}</span>
                        </div>
                        <div className="w-full bg-neutral-100 rounded-full h-2 overflow-hidden">
                          <div
                            className="bg-gradient-to-r from-[#F8B3A8] to-[#F7A69A] h-full rounded-full transition-all duration-500"
                            style={{ width: `${pctBarra}%` }}
                          />
                        </div>
                        <div className="flex justify-between text-[9px] text-neutral-400">
                          <span>{p.cantidad} uds</span>
                          <span>Gan: S/ {p.ganancia.toFixed(2)}</span>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* RESUMEN DETALLADO POR DÍA */}
        {ventasPorDia.length > 0 && (
          <div className="bg-white rounded-2xl border border-[#DED4C6] shadow-sm overflow-hidden">
            <div className="p-4 border-b border-[#DED4C6]">
              <h3 className="font-serif text-sm font-bold text-neutral-900 uppercase tracking-wide">📋 Resumen Detallado por Día</h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-[#FBF9F6] text-neutral-500 text-xs font-semibold uppercase tracking-wider">
                    <th className="p-3 md:p-4">Fecha</th>
                    <th className="p-3 md:p-4 text-center">Operaciones</th>
                    <th className="p-3 md:p-4 text-right">Total Vendido</th>
                    <th className="p-3 md:p-4 text-right text-green-600">Ganancia Neta</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#DED4C6] text-sm">
                  {ventasPorDia.map((d, i) => (
                    <tr key={i} className="hover:bg-neutral-50/50">
                      <td className="p-3 md:p-4 font-bold text-neutral-800">{d.fecha}</td>
                      <td className="p-3 md:p-4 text-center font-mono font-bold">{d.cantidad}</td>
                      <td className="p-3 md:p-4 text-right font-mono font-black text-neutral-900">S/ {d.total.toFixed(2)}</td>
                      <td className="p-3 md:p-4 text-right font-mono font-black text-green-600">S/ {d.ganancia.toFixed(2)}</td>
                    </tr>
                  ))}
                  <tr className="bg-[#FBF9F6] font-black uppercase text-xs">
                    <td className="p-3 md:p-4 text-neutral-600">TOTALES</td>
                    <td className="p-3 md:p-4 text-center font-mono text-neutral-800">{kpis.cantidadOperaciones}</td>
                    <td className="p-3 md:p-4 text-right font-mono text-neutral-900">S/ {kpis.totalVentas.toFixed(2)}</td>
                    <td className="p-3 md:p-4 text-right font-mono text-green-600">S/ {kpis.totalGanancias.toFixed(2)}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}