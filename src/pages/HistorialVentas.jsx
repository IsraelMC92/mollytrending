import { useEffect, useState, useMemo } from 'react';
import { supabase } from '../supabase/supabaseClient';

export default function HistorialVentas() {
  const [ventas, setVentas] = useState([]);
  const [loading, setLoading] = useState(true);

  // Filtros
  const [searchTerm, setSearchTerm] = useState('');
  const [filtroEstado, setFiltroEstado] = useState('TODAS');
  const [filtroMetodo, setFiltroMetodo] = useState('TODOS');
  const [fechaDesde, setFechaDesde] = useState('');
  const [fechaHasta, setFechaHasta] = useState('');

  // Modal de anulación
  const [modalAnular, setModalAnular] = useState({ open: false, venta: null });
  const [anulando, setAnulando] = useState(false);

  // Modal de detalles de venta
  const [modalDetalles, setModalDetalles] = useState({ open: false, venta: null });

  // Modal de resultado
  const [modalResultado, setModalResultado] = useState({ open: false, mensaje: '', tipo: '' });

  async function cargarVentas() {
    try {
      setLoading(true);

      // 1. Cargar ventas (cabeceras)
      const { data: ventasData, error } = await supabase
        .from('ventas')
        .select('*')
        .order('fecha_venta', { ascending: false });
      if (error) throw error;

      if (!ventasData || ventasData.length === 0) {
        setVentas([]);
        setLoading(false);
        return;
      }

      // 2. Cargar todos los detalles de esas ventas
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
        const { data: productosData } = await supabase
          .from('productos')
          .select('id, nombre')
          .in('id', productIds);
        (productosData || []).forEach(p => { prodMap[p.id] = p.nombre; });
      }

      // 4. Merge: un registro plano por cada venta_detalle
      const detallesPorVenta = {};
      (detallesData || []).forEach(d => {
        if (!detallesPorVenta[d.venta_id]) detallesPorVenta[d.venta_id] = [];
        detallesPorVenta[d.venta_id].push(d);
      });

      const merged = [];
      ventasData.forEach(venta => {
        const detalles = detallesPorVenta[venta.id] || [];
        if (detalles.length === 0) {
          // Venta sin detalles (legado o error) — mostrar igual
          merged.push({
            id: venta.id,
            fecha_venta: venta.fecha_venta,
            client_name: venta.client_name,
            client_doc: venta.client_doc,
            client_phone: venta.client_phone,
            client_referencia: venta.client_referencia,
            tipo_entrega: venta.tipo_entrega || 'PERSONAL',
            entrega_direccion: venta.entrega_direccion,
            entrega_notas: venta.entrega_notas,
            agencia_nombre: venta.agencia_nombre,
            agencia_oficina: venta.agencia_oficina,
            agencia_recibe: venta.agencia_recibe,
            agencia_fecha: venta.agencia_fecha,
            metodo_pago: venta.metodo_pago || venta.payment_method,
            total_pagado_soles: venta.total,
            ganancia_neta_soles: venta.ganancia_neta_soles,
            estado: venta.estado,
            producto_id: null,
            producto_nombre: '(sin producto)',
            talla_vendida: '-',
            color_vendido: '-',
            cantidad: 0,
            precio_venta_soles: 0,
            precio_costo_soles: 0,
          });
        } else {
          detalles.forEach(det => {
            merged.push({
              id: venta.id,
              fecha_venta: venta.fecha_venta,
              client_name: venta.client_name,
              client_doc: venta.client_doc,
              client_phone: venta.client_phone,
              client_referencia: venta.client_referencia,
            tipo_entrega: venta.tipo_entrega || 'PERSONAL',
            entrega_direccion: venta.entrega_direccion,
            entrega_notas: venta.entrega_notas,
            agencia_nombre: venta.agencia_nombre,
            agencia_oficina: venta.agencia_oficina,
            agencia_recibe: venta.agencia_recibe,
            agencia_fecha: venta.agencia_fecha,
              metodo_pago: venta.metodo_pago || venta.payment_method,
              total_pagado_soles: venta.total,
              ganancia_neta_soles: venta.ganancia_neta_soles,
              estado: venta.estado,
              producto_id: det.product_id,
              producto_nombre: prodMap[det.product_id] || ('Producto #' + (det.product_id || '?')),
              talla_vendida: det.talla || '-',
              color_vendido: det.color || '-',
              cantidad: det.cantidad,
              precio_venta_soles: det.precio_unitario,
              precio_costo_soles: det.precio_costo || 0,
            });
          });
        }
      });

      setVentas(merged);
    } catch (error) {
      console.error('Error cargando historial:', error.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    cargarVentas();
  }, []);

  // Decodificar string de colores para restaurar stock
  const decodificarInventario = (stringColores) => {
    const inventario = {};
    if (!stringColores) return inventario;

    const bloquesTallas = stringColores.split(' | ');
    bloquesTallas.forEach(bloque => {
      const partes = bloque.split(']: ');
      if (partes.length === 2) {
        const talla = partes[0].replace('[TALLA ', '');
        inventario[talla] = {};

        const detalles = partes[1].split(', ');
        detalles.forEach(detalle => {
          const match = detalle.match(/(.*?)\s+\((\d+)\)/);
          if (match) {
            const colorNombre = match[1];
            const cant = parseInt(match[2], 10);
            inventario[talla][colorNombre] = cant;
          }
        });
      }
    });
    return inventario;
  };

  // Restaurar stock al anular una venta
  const restaurarStock = async (productoId, talla, color, cantidad) => {
    const { data: producto, error: errorProd } = await supabase
      .from('productos')
      .select('*')
      .eq('id', productoId)
      .single();

    if (errorProd || !producto) {
      throw new Error('No se pudo encontrar el producto para restaurar el stock.');
    }

    const inventario = decodificarInventario(producto.colores);

    if (!inventario[talla]) {
      inventario[talla] = {};
    }
    if (!inventario[talla][color]) {
      inventario[talla][color] = 0;
    }
    inventario[talla][color] += cantidad;

    const nuevoStringTallas = Object.keys(inventario).join(', ');
    const nuevoStringDesglose = Object.entries(inventario)
      .map(([t, coloresObj]) => {
        const detallesColores = Object.entries(coloresObj)
          .map(([col, cant]) => `${col} (${cant})`)
          .join(', ');
        return `[TALLA ${t}]: ${detallesColores}`;
      })
      .join(' | ');

    const nuevoStockTotal = Object.values(inventario).reduce((accTalla, coloresObj) => {
      return accTalla + Object.values(coloresObj).reduce((accColor, cant) => accColor + cant, 0);
    }, 0);

    const { error: errorUpdate } = await supabase
      .from('productos')
      .update({
        stock: nuevoStockTotal,
        talla: nuevoStringTallas,
        colores: nuevoStringDesglose
      })
      .eq('id', productoId);

    if (errorUpdate) throw errorUpdate;
  };

  const confirmarAnular = (venta) => {
    setModalAnular({ open: true, venta });
  };

  const ejecutarAnulacion = async () => {
    if (!modalAnular.venta) return;
    setAnulando(true);

    try {
      const venta = modalAnular.venta;

      // 1. Actualizar estado a ANULADA en ventas
      const { error: errorAnular } = await supabase
        .from('ventas')
        .update({ estado: 'ANULADA' })
        .eq('id', venta.id);

      if (errorAnular) throw errorAnular;

      // 2. Restaurar stock del producto
      if (venta.producto_id && venta.talla_vendida && venta.color_vendido && venta.cantidad > 0) {
        await restaurarStock(
          venta.producto_id,
          venta.talla_vendida,
          venta.color_vendido,
          venta.cantidad
        );
      }

      // 3. Recargar historial
      await cargarVentas();
      setModalAnular({ open: false, venta: null });
      setModalResultado({
        open: true,
        mensaje: `Venta #${venta.id} anulada exitosamente. Stock restaurado: +${venta.cantidad} ud(s) de ${venta.producto_nombre}.`,
        tipo: 'exito'
      });
    } catch (error) {
      setModalResultado({
        open: true,
        mensaje: 'Error al anular la venta: ' + error.message,
        tipo: 'error'
      });
    } finally {
      setAnulando(false);
    }
  };

  // Filtrar ventas
  const ventasFiltradas = useMemo(() => {
    return ventas.filter(v => {
      const busqueda = searchTerm.toLowerCase();
      const cumpleBusqueda = !busqueda ||
        (v.producto_nombre || '').toLowerCase().includes(busqueda) ||
        (v.client_name || '').toLowerCase().includes(busqueda) ||
        (v.id || '').toString().includes(busqueda);

      const cumpleEstado = filtroEstado === 'TODAS' || v.estado === filtroEstado;
      const cumpleMetodo = filtroMetodo === 'TODOS' || v.metodo_pago === filtroMetodo;

      let cumpleFecha = true;
      if (fechaDesde || fechaHasta) {
        const fechaVenta = new Date(v.fecha_venta);
        fechaVenta.setHours(0, 0, 0, 0);

        if (fechaDesde) {
          const desde = new Date(fechaDesde + 'T00:00:00');
          if (fechaVenta < desde) cumpleFecha = false;
        }
        if (fechaHasta) {
          const hasta = new Date(fechaHasta + 'T23:59:59');
          if (fechaVenta > hasta) cumpleFecha = false;
        }
      }

      return cumpleBusqueda && cumpleEstado && cumpleMetodo && cumpleFecha;
    });
  }, [ventas, searchTerm, filtroEstado, filtroMetodo, fechaDesde, fechaHasta]);

  // Totales para el resumen (usar ventas únicas, no merged duplicados)
  const totales = useMemo(() => {
    const ventasUnicas = new Map();
    ventasFiltradas.forEach(v => {
      if (!ventasUnicas.has(v.id)) {
        ventasUnicas.set(v.id, v);
      }
    });
    const unicas = [...ventasUnicas.values()];
    const completadas = unicas.filter(v => v.estado === 'COMPLETADA' || v.estado === null);
    const anuladas = unicas.filter(v => v.estado === 'ANULADA');

    return {
      cantidadCompletadas: completadas.length,
      cantidadAnuladas: anuladas.length,
      totalVentas: completadas.reduce((sum, v) => sum + Number(v.total_pagado_soles || 0), 0),
      totalGanancias: completadas.reduce((sum, v) => sum + Number(v.ganancia_neta_soles || 0), 0),
    };
  }, [ventasFiltradas]);

  const formatearFecha = (fecha) => {
    if (!fecha) return '—';
    const d = new Date(fecha);
    return d.toLocaleDateString('es-PE', {
      day: '2-digit', month: '2-digit', year: 'numeric',
      hour: '2-digit', minute: '2-digit'
    });
  };

  const formatearMetodoPago = (metodo) => {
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
        <p className="text-neutral-500 font-serif tracking-widest animate-pulse text-sm">CARGANDO HISTORIAL DE VENTAS...</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F0EAE1] text-[#1A1A1A] font-sans pb-24 md:pb-12">
      {/* HEADER */}
      <div className="bg-white border-b border-[#DED4C6] px-4 py-4 md:px-8 shadow-sm">
        <h1 className="text-lg md:text-xl font-serif font-bold tracking-wider uppercase flex items-center gap-2">
          <span className="text-2xl">📋</span> Historial de Ventas
        </h1>
        <p className="text-xs text-neutral-500 font-light mt-0.5">{ventas.length} líneas de detalle registradas</p>
      </div>

      <main className="max-w-7xl mx-auto px-4 pt-4 md:pt-6 md:px-8 space-y-4 md:space-y-6">
        {/* RESUMEN RÁPIDO */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <div className="bg-white p-4 rounded-2xl border border-[#DED4C6] shadow-sm text-center">
            <span className="text-[10px] font-bold uppercase text-neutral-500 tracking-wider">Ventas Activas</span>
            <span className="block text-xl font-black text-green-700 font-mono mt-1">{totales.cantidadCompletadas}</span>
          </div>
          <div className="bg-white p-4 rounded-2xl border border-[#DED4C6] shadow-sm text-center">
            <span className="text-[10px] font-bold uppercase text-neutral-500 tracking-wider">Total Cobrado</span>
            <span className="block text-xl font-black text-neutral-900 font-mono mt-1">S/ {totales.totalVentas.toFixed(2)}</span>
          </div>
          <div className="bg-white p-4 rounded-2xl border border-[#DED4C6] shadow-sm text-center">
            <span className="text-[10px] font-bold uppercase text-neutral-500 tracking-wider">Ganancia Neta</span>
            <span className="block text-xl font-black text-green-600 font-mono mt-1">S/ {totales.totalGanancias.toFixed(2)}</span>
          </div>
          <div className="bg-white p-4 rounded-2xl border border-[#DED4C6] shadow-sm text-center">
            <span className="text-[10px] font-bold uppercase text-neutral-500 tracking-wider">Anuladas</span>
            <span className="block text-xl font-black text-red-500 font-mono mt-1">{totales.cantidadAnuladas}</span>
          </div>
        </div>

        {/* FILTROS */}
        <div className="bg-white p-4 rounded-2xl border border-[#DED4C6] shadow-sm space-y-3">
          <div className="flex flex-col md:flex-row gap-3">
            <div className="flex-1">
              <input
                type="text"
                placeholder="Buscar por producto, cliente o # venta..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full bg-[#FBF9F6] border border-[#DED4C6] rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:border-[#F8B3A8]"
              />
            </div>

            <select
              value={filtroEstado}
              onChange={(e) => setFiltroEstado(e.target.value)}
              className="bg-[#FBF9F6] border border-[#DED4C6] rounded-xl px-3 py-2.5 text-xs font-bold uppercase focus:outline-none focus:border-[#F8B3A8]"
            >
              <option value="TODAS">📊 Todos los Estados</option>
              <option value="COMPLETADA">✅ Completadas</option>
              <option value="ANULADA">❌ Anuladas</option>
            </select>

            <select
              value={filtroMetodo}
              onChange={(e) => setFiltroMetodo(e.target.value)}
              className="bg-[#FBF9F6] border border-[#DED4C6] rounded-xl px-3 py-2.5 text-xs font-bold uppercase focus:outline-none focus:border-[#F8B3A8]"
            >
              <option value="TODOS">💳 Todos los Métodos</option>
              <option value="EFECTIVO">💵 Efectivo</option>
              <option value="YAPE">📱 Yape / Plin</option>
              <option value="TARJETA">💳 Tarjeta</option>
              <option value="TRANSFERENCIA">🏦 Transferencia</option>
            </select>
          </div>

          <div className="flex flex-col md:flex-row gap-3 items-center">
            <span className="text-[10px] font-bold uppercase text-neutral-500 tracking-wider whitespace-nowrap">Rango de Fechas:</span>
            <div className="flex items-center gap-2 w-full md:w-auto">
              <input
                type="date"
                value={fechaDesde}
                onChange={(e) => setFechaDesde(e.target.value)}
                className="bg-[#FBF9F6] border border-[#DED4C6] rounded-xl px-3 py-2.5 text-xs focus:outline-none focus:border-[#F8B3A8] w-full md:w-auto"
              />
              <span className="text-neutral-400 text-xs font-bold">a</span>
              <input
                type="date"
                value={fechaHasta}
                onChange={(e) => setFechaHasta(e.target.value)}
                className="bg-[#FBF9F6] border border-[#DED4C6] rounded-xl px-3 py-2.5 text-xs focus:outline-none focus:border-[#F8B3A8] w-full md:w-auto"
              />
              {(fechaDesde || fechaHasta) && (
                <button
                  type="button"
                  onClick={() => { setFechaDesde(''); setFechaHasta(''); }}
                  className="text-red-400 hover:text-red-600 font-bold text-[10px] uppercase bg-red-50 hover:bg-red-100 px-2 py-2.5 rounded-xl transition-colors"
                >
                  ✕ Limpiar
                </button>
              )}
            </div>
          </div>

          <div className="text-neutral-500 font-bold text-xs bg-neutral-100 px-4 py-2 rounded-xl text-center">
            {ventasFiltradas.length} LÍNEAS ENCONTRADAS
          </div>
        </div>

        {/* LISTADO */}
        {ventasFiltradas.length === 0 ? (
          <div className="bg-white p-12 rounded-2xl border border-[#DED4C6] shadow-sm text-center">
            <p className="text-neutral-400 font-light text-sm">No se encontraron ventas con los filtros aplicados.</p>
          </div>
        ) : (
          <>
            {/* VISTA MÓVIL (TARJETAS) */}
            <div className="grid grid-cols-1 gap-3 md:hidden">
              {ventasFiltradas.map((v, i) => (
                <div
                  key={`${v.id}-${i}`}
                  className={`bg-white p-4 rounded-2xl border shadow-sm space-y-3 ${
                    v.estado === 'ANULADA'
                      ? 'border-red-200 bg-red-50/30'
                      : 'border-[#DED4C6]'
                  }`}
                >
                  <div className="flex justify-between items-start">
                    <div>
                      <span className={`text-[10px] font-mono font-bold px-2 py-0.5 rounded-md ${
                        v.estado === 'ANULADA'
                          ? 'bg-red-100 text-red-600'
                          : 'bg-neutral-100 text-neutral-500'
                      }`}>
                        VENTA #{v.id}
                      </span>
                      <h4 className="text-sm font-bold text-[#1A1A1A] mt-1">{v.producto_nombre}</h4>
                    </div>
                    <span className={`px-2 py-0.5 rounded-full text-[9px] font-black uppercase ${
                      (v.estado === 'COMPLETADA' || v.estado === null)
                        ? 'bg-green-100 text-green-700'
                        : 'bg-red-100 text-red-600 line-through'
                    }`}>
                      {v.estado || 'COMPLETADA'}
                    </span>
                  </div>

                  <div className="text-xs text-neutral-600 space-y-1.5 bg-[#FBF9F6] p-3 rounded-xl border border-neutral-100">
                    <div><span className="font-bold text-neutral-800">👤 Cliente:</span> {v.client_name || 'VENTA MOSTRADOR'}</div>
                    {v.client_doc && <div><span className="font-bold text-neutral-800">🪪 DNI:</span> {v.client_doc}</div>}
                    {v.client_phone && <div><span className="font-bold text-neutral-800">📱 Tel:</span> {v.client_phone}</div>}
                    <div><span className="font-bold text-neutral-800">📦 Variante:</span> Talla {v.talla_vendida} | {v.color_vendido}</div>
                    {/* Resumen de entrega */}
                    <div className="text-[10px] pt-1 border-t border-neutral-200">
                      {v.tipo_entrega === 'DELIVERY' && (
                        <span className="text-amber-700 font-bold">🛵 Delivery {v.entrega_direccion && `— ${v.entrega_direccion.substring(0, 40)}${v.entrega_direccion.length > 40 ? '...' : ''}`}</span>
                      )}
                      {v.tipo_entrega === 'ENCOMIENDA' && (
                        <span className="text-blue-700 font-bold">📦 {v.agencia_nombre || 'Encomienda'} {v.agencia_oficina && `— ${v.agencia_oficina.substring(0, 30)}...`}</span>
                      )}
                      {(!v.tipo_entrega || v.tipo_entrega === 'PERSONAL') && (
                        <span className="text-green-700 font-bold">🏪 Entrega en tienda</span>
                      )}
                    </div>
                    <div><span className="font-bold text-neutral-800">🔢 Cantidad:</span> {v.cantidad} ud(s)</div>
                    <div><span className="font-bold text-neutral-800">{formatearMetodoPago(v.metodo_pago)}</span></div>
                    <div className="flex justify-between pt-1 border-t border-neutral-200">
                      <span className="text-neutral-500">Total:</span>
                      <span className="font-black text-neutral-900 font-mono">S/ {Number(v.total_pagado_soles).toFixed(2)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-neutral-500">Ganancia:</span>
                      <span className="font-black text-green-600 font-mono">S/ {Number(v.ganancia_neta_soles).toFixed(2)}</span>
                    </div>
                    <div className="text-[10px] text-neutral-400 pt-1">{formatearFecha(v.fecha_venta)}</div>
                  </div>

                  <div className="flex gap-2 pt-2 border-t border-neutral-100">
                    <button
                      type="button"
                      onClick={() => setModalDetalles({ open: true, venta: v })}
                      className="flex-1 py-2.5 bg-neutral-100 hover:bg-neutral-200 text-neutral-700 font-bold uppercase rounded-xl text-[10px] tracking-wider transition-colors"
                    >
                      📋 Ver Detalles
                    </button>
                    {(v.estado === 'COMPLETADA' || v.estado === null) && (
                      <button
                        type="button"
                        onClick={() => confirmarAnular(v)}
                        className="flex-1 py-2.5 bg-red-50 hover:bg-red-100 text-red-600 font-bold uppercase rounded-xl text-[10px] tracking-wider transition-colors border border-red-200"
                      >
                        ❌ Anular
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>

            {/* VISTA PC (TABLA) */}
            <div className="hidden md:block bg-white rounded-2xl border border-[#DED4C6] shadow-sm overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-[#FBF9F6] border-b border-[#DED4C6] text-neutral-500 text-xs font-semibold uppercase tracking-wider">
                      <th className="p-4 lg:p-5"># Venta</th>
                      <th className="p-4 lg:p-5">Fecha</th>
                      <th className="p-4 lg:p-5">Cliente</th>
                      <th className="p-4 lg:p-5">Producto</th>
                      <th className="p-4 lg:p-5">Variante</th>
                      <th className="p-4 lg:p-5 text-center">Cant.</th>
                      <th className="p-4 lg:p-5">Método</th>
                      <th className="p-4 lg:p-5 text-right">Total</th>
                      <th className="p-4 lg:p-5 text-right text-green-600">Ganancia</th>
                      <th className="p-4 lg:p-5 text-center">Estado</th>
                      <th className="p-4 lg:p-5 text-center">Acción</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#DED4C6] text-sm">
                    {ventasFiltradas.map((v, i) => (
                      <tr
                        key={`${v.id}-${i}`}
                        className={`hover:bg-neutral-50/50 transition-colors ${
                          v.estado === 'ANULADA' ? 'bg-red-50/30' : ''
                        }`}
                      >
                        <td className="p-4 lg:p-5 font-mono font-bold text-neutral-500">#{v.id}</td>
                        <td className="p-4 lg:p-5 text-xs text-neutral-600 whitespace-nowrap">{formatearFecha(v.fecha_venta)}</td>
                        <td className="p-4 lg:p-5 text-[#1A1A1A] tracking-wide">
                          <span className="font-bold block">{v.client_name || <span className="text-neutral-400 font-light italic">VENTA MOSTRADOR</span>}</span>
                          {v.client_doc && <span className="text-[10px] text-neutral-500 block">🪪 {v.client_doc}</span>}
                          {v.client_phone && <span className="text-[10px] text-neutral-500 block">📱 {v.client_phone}</span>}
                        </td>
                        <td className="p-4 lg:p-5 font-bold">{v.producto_nombre}</td>
                        <td className="p-4 lg:p-5 text-xs">
                          <span className="bg-neutral-100 px-2 py-1 rounded-lg font-bold text-neutral-700">Talla {v.talla_vendida}</span>
                          <span className="ml-1 bg-neutral-100 px-2 py-1 rounded-lg text-neutral-600">{v.color_vendido}</span>
                        </td>
                        <td className="p-4 lg:p-5 text-center font-mono font-bold">{v.cantidad}</td>
                        <td className="p-4 lg:p-5 text-xs font-bold">{formatearMetodoPago(v.metodo_pago)}</td>
                        <td className="p-4 lg:p-5 text-right font-mono font-black text-neutral-900">S/ {Number(v.total_pagado_soles).toFixed(2)}</td>
                        <td className="p-4 lg:p-5 text-right font-mono font-black text-green-600">S/ {Number(v.ganancia_neta_soles).toFixed(2)}</td>
                        <td className="p-4 lg:p-5 text-center">
                          <span className={`inline-block px-3 py-1 rounded-full text-xs font-black uppercase ${
                            (v.estado === 'COMPLETADA' || v.estado === null)
                              ? 'bg-green-100 text-green-700'
                              : 'bg-red-100 text-red-600 line-through'
                          }`}>
                            {v.estado || 'COMPLETADA'}
                          </span>
                        </td>
                        <td className="p-4 lg:p-5 text-center space-x-1.5">
                          <button
                            type="button"
                            onClick={() => setModalDetalles({ open: true, venta: v })}
                            className="text-neutral-600 bg-neutral-100 hover:bg-neutral-200 px-2.5 py-1.5 rounded-xl font-bold text-xs transition-colors"
                          >
                            📋
                          </button>
                          {(v.estado === 'COMPLETADA' || v.estado === null) ? (
                            <button
                              type="button"
                              onClick={() => confirmarAnular(v)}
                              className="text-red-500 bg-red-50 hover:bg-red-100 px-2.5 py-1.5 rounded-xl font-bold text-xs transition-colors"
                            >
                              ❌ Anular
                            </button>
                          ) : (
                            <span className="text-neutral-400 text-xs italic">—</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </>
        )}
      </main>

      {/* ==================== MODAL DETALLES DE VENTA ==================== */}
      {modalDetalles.open && modalDetalles.venta && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex justify-center items-center z-50 p-4">
          <div className="bg-white rounded-2xl max-w-md w-full border border-[#DED4C6] shadow-2xl max-h-[85vh] overflow-y-auto">
            <div className="sticky top-0 bg-white border-b border-[#DED4C6] px-5 py-4 rounded-t-2xl flex items-center justify-between z-10">
              <h3 className="font-serif text-sm font-bold text-neutral-900 uppercase tracking-wide">
                📋 Venta #{modalDetalles.venta.id}
              </h3>
              <button
                type="button"
                onClick={() => setModalDetalles({ open: false, venta: null })}
                className="w-8 h-8 rounded-full bg-neutral-100 hover:bg-neutral-200 text-neutral-500 font-bold flex items-center justify-center text-sm"
              >
                ✕
              </button>
            </div>

            <div className="p-5 space-y-4 text-xs">
              {/* ESTADO Y FECHA */}
              <div className="flex justify-between items-center">
                <span className={`px-3 py-1 rounded-full text-[10px] font-black uppercase ${
                  (modalDetalles.venta.estado === 'COMPLETADA' || modalDetalles.venta.estado === null)
                    ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-600 line-through'
                }`}>
                  {modalDetalles.venta.estado || 'COMPLETADA'}
                </span>
                <span className="text-neutral-500 text-[10px] font-mono">{formatearFecha(modalDetalles.venta.fecha_venta)}</span>
              </div>

              {/* CLIENTE */}
              <div className="bg-[#FBF9F6] rounded-xl border border-[#DED4C6] p-3 space-y-1.5">
                <h4 className="text-[11px] font-bold text-neutral-600 uppercase tracking-wide border-b border-neutral-200 pb-1">👤 Datos del Cliente</h4>
                <p><span className="font-bold text-neutral-600">Nombre:</span> {modalDetalles.venta.client_name || 'Consumidor Final'}</p>
                {modalDetalles.venta.client_doc && <p><span className="font-bold text-neutral-600">DNI/C.E.:</span> {modalDetalles.venta.client_doc}</p>}
                {modalDetalles.venta.client_phone && <p><span className="font-bold text-neutral-600">Teléfono:</span> {modalDetalles.venta.client_phone}</p>}
              </div>

              {/* PRODUCTO */}
              <div className="bg-[#FBF9F6] rounded-xl border border-[#DED4C6] p-3 space-y-1.5">
                <h4 className="text-[11px] font-bold text-neutral-600 uppercase tracking-wide border-b border-neutral-200 pb-1">📦 Producto</h4>
                <p><span className="font-bold text-neutral-600">Prenda:</span> {modalDetalles.venta.producto_nombre}</p>
                <p><span className="font-bold text-neutral-600">Variante:</span> Talla {modalDetalles.venta.talla_vendida} | {modalDetalles.venta.color_vendido}</p>
                <p><span className="font-bold text-neutral-600">Cantidad:</span> {modalDetalles.venta.cantidad} ud(s) × S/ {Number(modalDetalles.venta.precio_venta_soles).toFixed(2)}</p>
              </div>

              {/* ENTREGA */}
              <div className="bg-[#FBF9F6] rounded-xl border border-[#DED4C6] p-3 space-y-1.5">
                <h4 className="text-[11px] font-bold text-neutral-600 uppercase tracking-wide border-b border-neutral-200 pb-1">
                  {(modalDetalles.venta.tipo_entrega || 'PERSONAL') === 'PERSONAL' && '🏪 Entrega en Tienda'}
                  {(modalDetalles.venta.tipo_entrega || 'PERSONAL') === 'DELIVERY' && '🛵 Delivery'}
                  {(modalDetalles.venta.tipo_entrega || 'PERSONAL') === 'ENCOMIENDA' && '📦 Encomienda'}
                </h4>
                {(modalDetalles.venta.tipo_entrega || 'PERSONAL') === 'PERSONAL' && (
                  <p className="text-neutral-500 text-[11px]">El cliente retira en tienda.</p>
                )}
                {modalDetalles.venta.tipo_entrega === 'DELIVERY' && (
                  <>
                    {modalDetalles.venta.entrega_direccion && <p><span className="font-bold text-neutral-600">Dirección:</span> {modalDetalles.venta.entrega_direccion}</p>}
                    {modalDetalles.venta.entrega_notas && <p><span className="font-bold text-neutral-600">Notas:</span> {modalDetalles.venta.entrega_notas}</p>}
                  </>
                )}
                {modalDetalles.venta.tipo_entrega === 'ENCOMIENDA' && (
                  <>
                    {modalDetalles.venta.agencia_nombre && <p><span className="font-bold text-neutral-600">Agencia:</span> {modalDetalles.venta.agencia_nombre}</p>}
                    {modalDetalles.venta.agencia_oficina && <p><span className="font-bold text-neutral-600">Oficina:</span> {modalDetalles.venta.agencia_oficina}</p>}
                    {modalDetalles.venta.agencia_recibe && <p><span className="font-bold text-neutral-600">Recibe:</span> {modalDetalles.venta.agencia_recibe}</p>}
                    {modalDetalles.venta.agencia_fecha && <p><span className="font-bold text-neutral-600">Fecha envío:</span> {modalDetalles.venta.agencia_fecha}</p>}
                  </>
                )}
              </div>

              {/* PAGO */}
              <div className="bg-green-50 rounded-xl border border-green-200 p-3 space-y-1.5">
                <h4 className="text-[11px] font-bold text-green-700 uppercase tracking-wide border-b border-green-200 pb-1">💰 Pago</h4>
                <div className="flex justify-between"><span className="text-neutral-600">Método:</span> <span className="font-bold">{formatearMetodoPago(modalDetalles.venta.metodo_pago)}</span></div>
                <div className="flex justify-between"><span className="text-neutral-600">Total:</span> <span className="font-black text-green-700 font-mono text-sm">S/ {Number(modalDetalles.venta.total_pagado_soles).toFixed(2)}</span></div>
                <div className="flex justify-between"><span className="text-neutral-600">Ganancia:</span> <span className="font-bold text-green-600 font-mono">S/ {Number(modalDetalles.venta.ganancia_neta_soles).toFixed(2)}</span></div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ==================== MODAL CONFIRMACIÓN ANULACIÓN ==================== */}
      {modalAnular.open && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex justify-center items-center z-50 p-4">
          <div className="bg-white rounded-2xl p-6 max-w-sm w-full border border-[#DED4C6] shadow-2xl text-center space-y-4">
            <div className="w-14 h-14 bg-red-50 text-red-500 rounded-full flex items-center justify-center text-2xl font-bold mx-auto border border-red-200">⚠️</div>
            <h3 className="font-serif text-sm font-bold text-neutral-950 uppercase tracking-wide">¿Anular Venta?</h3>

            <div className="bg-[#FBF9F6] rounded-xl border border-[#DED4C6] p-4 text-left space-y-2 text-xs">
              <p><span className="font-bold text-neutral-600">Venta:</span> #{modalAnular.venta.id}</p>
              <p><span className="font-bold text-neutral-600">Producto:</span> {modalAnular.venta.producto_nombre}</p>
              <p><span className="font-bold text-neutral-600">Cliente:</span> {modalAnular.venta.client_name || 'Mostrador'}</p>
              {modalAnular.venta.client_doc && <p><span className="font-bold text-neutral-600">DNI:</span> {modalAnular.venta.client_doc}</p>}
              {modalAnular.venta.client_phone && <p><span className="font-bold text-neutral-600">Tel:</span> {modalAnular.venta.client_phone}</p>}
              <p><span className="font-bold text-neutral-600">Variante:</span> Talla {modalAnular.venta.talla_vendida} | {modalAnular.venta.color_vendido}</p>
              <p><span className="font-bold text-neutral-600">Cantidad:</span> {modalAnular.venta.cantidad} ud(s)</p>
              <div className="border-t border-neutral-200 pt-2 mt-2 flex justify-between">
                <span className="font-bold text-neutral-600">Total Pagado:</span>
                <span className="font-black text-neutral-900 font-mono">S/ {Number(modalAnular.venta.total_pagado_soles).toFixed(2)}</span>
              </div>
            </div>

            <p className="text-neutral-500 font-light leading-relaxed text-xs">
              Esta acción marcará la venta como <strong className="text-red-500">ANULADA</strong> y restaurará automáticamente el stock del producto. Esta operación no se puede deshacer.
            </p>

            <div className="flex gap-3 pt-2">
              <button
                type="button"
                onClick={() => setModalAnular({ open: false, venta: null })}
                disabled={anulando}
                className="w-1/2 py-3 bg-neutral-100 text-neutral-700 font-bold uppercase rounded-xl text-xs tracking-wider"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={ejecutarAnulacion}
                disabled={anulando}
                className="w-1/2 py-3 bg-red-500 hover:bg-red-600 text-white font-black uppercase rounded-xl shadow-md text-xs tracking-wider disabled:opacity-50 flex items-center justify-center gap-2"
              >
                {anulando ? (
                  <>
                    <span className="animate-spin">⏳</span>
                    <span>Anulando...</span>
                  </>
                ) : (
                  'Sí, Anular'
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ==================== MODAL RESULTADO ==================== */}
      {modalResultado.open && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-sm flex justify-center items-center z-50 p-4">
          <div className="bg-white rounded-2xl p-6 max-w-sm w-full border border-[#DED4C6] shadow-2xl text-center space-y-4">
            <div className={`w-12 h-12 rounded-full flex items-center justify-center text-xl font-bold mx-auto border ${
              modalResultado.tipo === 'exito'
                ? 'bg-green-50 text-green-600 border-green-200'
                : 'bg-red-50 text-red-500 border-red-200'
            }`}>
              {modalResultado.tipo === 'exito' ? '✓' : '✕'}
            </div>
            <h3 className="font-serif text-sm font-bold text-neutral-950 uppercase tracking-wide">
              {modalResultado.tipo === 'exito' ? '¡Operación Exitosa!' : 'Error'}
            </h3>
            <p className="text-neutral-500 font-light leading-relaxed text-xs">{modalResultado.mensaje}</p>
            <button
              type="button"
              onClick={() => setModalResultado({ open: false, mensaje: '', tipo: '' })}
              className="w-full py-3 bg-[#F8B3A8] text-[#1A1A1A] font-black uppercase rounded-xl shadow-md tracking-wider text-xs active:scale-95 transition-transform"
            >
              Aceptar
            </button>
          </div>
        </div>
      )}
    </div>
  );
}