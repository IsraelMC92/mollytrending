import { useEffect, useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '../supabase/supabaseClient';

export default function PuntoDeVenta() {
  const navigate = useNavigate();
  const [productos, setProductos] = useState([]);
  const [categorias, setCategorias] = useState([]);
  const [clientes, setClientes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [userId, setUserId] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  // Búsqueda de productos
  const [searchProducto, setSearchProducto] = useState('');
  const [categoriaFilter, setCategoriaFilter] = useState('Todas');
  const [categoriasExpandidas, setCategoriasExpandidas] = useState({});

  // Estados del Formulario de Venta
  const [productoSeleccionado, setProductoSeleccionado] = useState(null);
  const [tallasDisponibles, setTallasDisponibles] = useState([]);
  const [tallaElegida, setTallaElegida] = useState('');
  const [coloresDisponibles, setColoresDisponibles] = useState([]);
  const [colorElegido, setColorElegido] = useState('');
  const [stockMaximo, setStockMaximo] = useState(0);

  const [cantidad, setCantidad] = useState(1);
  const [metodoPago, setMetodoPago] = useState('EFECTIVO');

  // Entrega / Envío
  const [tipoEntrega, setTipoEntrega] = useState('PERSONAL');
  const [entregaDireccion, setEntregaDireccion] = useState('');
  const [entregaNotas, setEntregaNotas] = useState('');
  const [agenciaNombre, setAgenciaNombre] = useState('');
  const [agenciaOficina, setAgenciaOficina] = useState('');
  const [agenciaRecibe, setAgenciaRecibe] = useState('');
  const [agenciaFecha, setAgenciaFecha] = useState('');

  // Búsqueda de cliente
  const [searchCliente, setSearchCliente] = useState('');
  const [clienteSeleccionado, setClienteSeleccionado] = useState(null);
  const [mostrarSugerencias, setMostrarSugerencias] = useState(false);

  // Modal de confirmación de venta
  const [modalConfirmacion, setModalConfirmacion] = useState(false);

  // Modal de éxito post-venta
  const [modalSuccess, setModalSuccess] = useState({ open: false, mensaje: '' });

  // Cargar datos iniciales
  async function cargarDatos() {
    try {
      setLoading(true);

      // Obtener ID del usuario autenticado
      const { data: { session } } = await supabase.auth.getSession();
      if (session?.user?.id) {
        setUserId(session.user.id);
      }

      const { data: prodData, error: prodError } = await supabase
        .from('productos')
        .select('*')
        .gt('stock', 0)
        .order('nombre', { ascending: true });
      if (prodError) throw prodError;
      setProductos(prodData || []);

      const { data: catData } = await supabase
        .from('categorias')
        .select('nombre')
        .order('nombre', { ascending: true });
      if (catData) {
        setCategorias(['Todas', ...catData.map(c => c.nombre)]);
      } else {
        setCategorias(['Todas']);
      }

      const { data: cliData } = await supabase
        .from('clientes')
        .select('*')
        .order('nombres', { ascending: true });
      setClientes(cliData || []);
    } catch (error) {
      console.error('Error:', error.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    cargarDatos();
  }, []);

  const resetearFormulario = () => {
    setProductoSeleccionado(null);
    setTallasDisponibles([]);
    setTallaElegida('');
    setColoresDisponibles([]);
    setColorElegido('');
    setStockMaximo(0);
    setCantidad(1);
    setMetodoPago('EFECTIVO');
    setTipoEntrega('PERSONAL');
    setEntregaDireccion('');
    setEntregaNotas('');
    setAgenciaNombre('');
    setAgenciaOficina('');
    setAgenciaRecibe('');
    setAgenciaFecha('');
    setSearchProducto('');
    setCategoriaFilter('Todas');
    setSearchCliente('');
    setClienteSeleccionado(null);
    setCategoriasExpandidas({});
  };

  // Agrupar productos por categoría
  const productosPorCategoria = useMemo(() => {
    const agrupados = {};
    const filtrados = productos.filter(p => {
      const busqueda = searchProducto.toLowerCase().trim();
      if (!busqueda) return true;
      return (
        (p.nombre || '').toLowerCase().includes(busqueda) ||
        (p.codigo || '').toLowerCase().includes(busqueda)
      );
    });

    filtrados.forEach(p => {
      const cat = p.categoria || 'Sin categoría';
      if (!agrupados[cat]) agrupados[cat] = [];
      agrupados[cat].push(p);
    });

    // Ordenar categorías alfabéticamente
    const ordenado = {};
    Object.keys(agrupados).sort().forEach(cat => {
      ordenado[cat] = agrupados[cat];
    });
    return ordenado;
  }, [productos, searchProducto]);

  // Si se filtra por categoría específica, solo mostrar esa
  const categoriasVisibles = useMemo(() => {
    if (categoriaFilter === 'Todas') {
      return Object.keys(productosPorCategoria);
    }
    return Object.keys(productosPorCategoria).filter(cat => cat === categoriaFilter);
  }, [productosPorCategoria, categoriaFilter]);

  // Filtrar clientes según búsqueda
  const clientesFiltrados = useMemo(() => {
    if (!searchCliente.trim()) return [];
    const busqueda = searchCliente.toLowerCase();
    return clientes.filter(c =>
      (c.nombres || '').toLowerCase().includes(busqueda) ||
      (c.apellidos || '').toLowerCase().includes(busqueda) ||
      (c.telefono || '').includes(busqueda)
    ).slice(0, 5);
  }, [clientes, searchCliente]);

  // Función de ingeniería inversa para desarmar el string estructurado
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

  // Manejar selección de producto
  const handleProductoChange = (producto) => {
    setProductoSeleccionado(producto);

    const inventarioCompleto = decodificarInventario(producto.colores);
    producto.inventarioDecodificado = inventarioCompleto;

    const tallasConStock = Object.keys(inventarioCompleto).filter(talla => {
      return Object.values(inventarioCompleto[talla]).some(cant => cant > 0);
    });

    setTallasDisponibles(tallasConStock);
    setTallaElegida(tallasConStock[0] || '');

    if (tallasConStock[0]) {
      actualizarColoresParaTalla(inventarioCompleto, tallasConStock[0]);
    }
  };

  const actualizarColoresParaTalla = (inventario, talla) => {
    const coloresObj = inventario[talla] || {};
    const coloresConStock = Object.keys(coloresObj).filter(color => coloresObj[color] > 0);

    setColoresDisponibles(coloresConStock);
    setColorElegido(coloresConStock[0] || '');
    if (coloresConStock[0]) {
      setStockMaximo(coloresObj[coloresConStock[0]]);
    } else {
      setStockMaximo(0);
    }
    setCantidad(1);
  };

  const handleTallaChange = (talla) => {
    setTallaElegida(talla);
    actualizarColoresParaTalla(productoSeleccionado.inventarioDecodificado, talla);
  };

  const handleColorChange = (color) => {
    setColorElegido(color);
    const max = productoSeleccionado.inventarioDecodificado[tallaElegida][color] || 0;
    setStockMaximo(max);
    setCantidad(1);
  };

  const toggleCategoria = (cat) => {
    setCategoriasExpandidas(prev => ({
      ...prev,
      [cat]: !prev[cat]
    }));
  };

  const seleccionarCliente = (cliente) => {
    setClienteSeleccionado(cliente);
    setSearchCliente(`${cliente.nombres} ${cliente.apellidos} - ${cliente.telefono}`);
    setMostrarSugerencias(false);
  };

  const limpiarCliente = () => {
    setClienteSeleccionado(null);
    setSearchCliente('');
  };

  // Redirigir a registrar cliente
  const irARegistrarCliente = () => {
    navigate('/clientes');
  };

  // Abrir modal de confirmación
  const abrirConfirmacion = (e) => {
    e.preventDefault();
    if (!productoSeleccionado || !tallaElegida || !colorElegido) return;
    if (cantidad > stockMaximo) {
      alert('¡Error! No puedes vender más unidades de las disponibles en stock.');
      return;
    }
    if (stockMaximo === 0) {
      alert('¡Stock agotado! No hay unidades disponibles de esta variante.');
      return;
    }
    setModalConfirmacion(true);
  };

  // Ejecutar la venta (desde el modal de confirmación)
  const handleSubmitVenta = async () => {
    setSubmitting(true);
    setModalConfirmacion(false);

    try {
      const precioVenta = productoSeleccionado.precio;
      const costoUnidad = productoSeleccionado.precio_costo;
      const subtotalVenta = precioVenta * cantidad;
      const gananciaNeta = (precioVenta - costoUnidad) * cantidad;
      const totalVenta = subtotalVenta; // sin descuento por ahora

      const clienteNombre = clienteSeleccionado
        ? `${clienteSeleccionado.nombres} ${clienteSeleccionado.apellidos}`
        : null;
      const clienteId = clienteSeleccionado ? clienteSeleccionado.id : null;
      const clienteDoc = clienteSeleccionado ? clienteSeleccionado.dni_ce : null;
      const clienteTelefono = clienteSeleccionado ? clienteSeleccionado.telefono : null;
      const clienteDireccion = clienteSeleccionado
        ? `${clienteSeleccionado.direccion}, ${clienteSeleccionado.distrito} - ${clienteSeleccionado.provincia}, ${clienteSeleccionado.departamento}`
        : null;
      const clienteReferencia = clienteSeleccionado ? clienteSeleccionado.referencia : null;

      // 1. CREAR CABECERA DE VENTA (nuevo esquema)
      const { data: ventaCreada, error: errorVenta } = await supabase
        .from('ventas')
        .insert([{
          cliente_id: clienteId,
          client_doc: clienteDoc,
          client_name: clienteNombre,
          client_phone: clienteTelefono,
          client_address: clienteDireccion,
          client_referencia: clienteReferencia,
          tipo_entrega: tipoEntrega,
          entrega_direccion: tipoEntrega === 'DELIVERY' ? entregaDireccion : null,
          entrega_notas: tipoEntrega === 'DELIVERY' ? entregaNotas : null,
          agencia_nombre: tipoEntrega === 'ENCOMIENDA' ? agenciaNombre : null,
          agencia_oficina: tipoEntrega === 'ENCOMIENDA' ? agenciaOficina : null,
          agencia_recibe: tipoEntrega === 'ENCOMIENDA' ? agenciaRecibe : null,
          agencia_fecha: tipoEntrega === 'ENCOMIENDA' ? agenciaFecha : null,
          tipo_comprobante: 'BOLETA',
          subtotal: subtotalVenta,
          discount_percent: 0,
          discount_amount: 0,
          total: totalVenta,
          payment_method: metodoPago,
          metodo_pago: metodoPago,
          cash_received: metodoPago === 'EFECTIVO' ? totalVenta : 0,
          card_amount: metodoPago === 'TARJETA' ? totalVenta : 0,
          change_amount: 0,
          estado: 'COMPLETADA',
          ganancia_neta_soles: gananciaNeta,
          vendedor_id: userId,
          user_id: userId
        }])
        .select('id')
        .single();

      if (errorVenta) throw errorVenta;

      // 2. REGISTRAR DETALLE DE VENTA (producto, variante, cantidades)
      const { error: errorDetalle } = await supabase
        .from('venta_detalles')
        .insert([{
          venta_id: ventaCreada.id,
          product_id: productoSeleccionado.id,
          cantidad: cantidad,
          talla: tallaElegida,
          color: colorElegido,
          precio_unitario: precioVenta,
          precio_costo: costoUnidad,
          subtotal: subtotalVenta
        }]);

      if (errorDetalle) throw errorDetalle;

      // 3. ACTUALIZAR EL STOCK DEL PRODUCTO
      const inventarioCopia = { ...productoSeleccionado.inventarioDecodificado };
      inventarioCopia[tallaElegida][colorElegido] -= cantidad;

      if (inventarioCopia[tallaElegida][colorElegido] <= 0) {
        delete inventarioCopia[tallaElegida][colorElegido];
      }
      if (Object.keys(inventarioCopia[tallaElegida]).length === 0) {
        delete inventarioCopia[tallaElegida];
      }

      const nuevoStringTallas = Object.keys(inventarioCopia).join(', ');
      const nuevoStringDesglose = Object.entries(inventarioCopia)
        .map(([talla, coloresObj]) => {
          const detallesColores = Object.entries(coloresObj).map(([col, cant]) => `${col} (${cant})`).join(', ');
          return `[TALLA ${talla}]: ${detallesColores}`;
        })
        .join(' | ');

      const nuevoStockTotal = Object.values(inventarioCopia).reduce((accTalla, coloresObj) => {
        return accTalla + Object.values(coloresObj).reduce((accColor, cant) => accColor + cant, 0);
      }, 0);

      const { error: errorProd } = await supabase
        .from('productos')
        .update({
          stock: nuevoStockTotal,
          talla: nuevoStringTallas,
          colores: nuevoStringDesglose
        })
        .eq('id', productoSeleccionado.id);

      if (errorProd) throw errorProd;

      // Éxito: mostrar modal y recargar
      setModalSuccess({
        open: true,
        mensaje: `Venta completada: ${cantidad} ud(s) de ${productoSeleccionado.nombre} por S/ ${totalVenta.toFixed(2)}`
      });
      await cargarDatos();
      resetearFormulario();
    } catch (error) {
      alert('Error procesando la venta: ' + error.message);
    } finally {
      setSubmitting(false);
    }
  };

  // Calcular total para el modal de confirmación
  const totalConfirmacion = productoSeleccionado ? (productoSeleccionado.precio * cantidad).toFixed(2) : '0.00';
  const gananciaConfirmacion = productoSeleccionado ? ((productoSeleccionado.precio - productoSeleccionado.precio_costo) * cantidad).toFixed(2) : '0.00';

  if (loading) {
    return (
      <div className="min-h-screen bg-[#F0EAE1] flex justify-center items-center">
        <p className="text-neutral-500 font-serif tracking-widest animate-pulse">ABRIENDO CAJA REGISTRADORA...</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F0EAE1] text-[#1A1A1A] font-sans pb-12">
      {/* HEADER */}
      <header className="bg-white border-b border-[#DED4C6] sticky top-0 z-10 px-4 py-4 md:px-8 shadow-sm">
        <h1 className="text-base md:text-lg font-serif font-bold tracking-wider uppercase flex items-center gap-2">
          <span className="text-2xl">🛍️</span> PUNTO DE VENTA (POS)
        </h1>
      </header>

      <main className="max-w-md mx-auto px-4 pt-4 md:pt-6">
        <form onSubmit={abrirConfirmacion} className="bg-white p-5 rounded-2xl border border-[#DED4C6] shadow-sm space-y-4 text-xs">

          {/* BUSCADOR DE CLIENTE */}
          <div className="space-y-1">
            <div className="flex items-center justify-between">
              <label className="block font-bold text-neutral-600 uppercase tracking-wide">Cliente (Buscar por Nombre, Apellidos o Celular)</label>
              {!clienteSeleccionado && (
                <button
                  type="button"
                  onClick={irARegistrarCliente}
                  className="text-[#F8B3A8] hover:text-[#F7A69A] font-bold text-[10px] uppercase tracking-wider flex items-center gap-1 bg-[#F8B3A8]/10 hover:bg-[#F8B3A8]/20 px-2 py-1 rounded-lg transition-all"
                >
                  <span className="text-xs">➕</span> Nuevo
                </button>
              )}
            </div>
            {clienteSeleccionado ? (
              <div className="flex items-center gap-2 bg-green-50 border border-green-200 p-3 rounded-xl">
                <div className="flex-1">
                  <span className="block font-bold text-green-800">{clienteSeleccionado.nombres} {clienteSeleccionado.apellidos}</span>
                  <span className="text-[10px] text-green-600">{clienteSeleccionado.telefono}</span>
                </div>
                <button type="button" onClick={limpiarCliente} className="text-red-500 bg-red-50 hover:bg-red-100 px-2 py-1 rounded-lg font-bold text-[10px]">Quitar</button>
              </div>
            ) : (
              <div className="relative">
                <input
                  type="text"
                  placeholder="Escribe nombre, apellidos o celular del cliente..."
                  value={searchCliente}
                  onChange={(e) => { setSearchCliente(e.target.value); setMostrarSugerencias(true); }}
                  onFocus={() => setMostrarSugerencias(true)}
                  onBlur={() => setTimeout(() => setMostrarSugerencias(false), 200)}
                  className="w-full bg-[#FBF9F6] border border-[#DED4C6] rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-[#F8B3A8]"
                />
                {mostrarSugerencias && clientesFiltrados.length > 0 && (
                  <div className="absolute top-full left-0 right-0 bg-white border border-[#DED4C6] rounded-xl mt-1 shadow-lg z-20 max-h-48 overflow-y-auto">
                    {clientesFiltrados.map(c => (
                      <button
                        key={c.id}
                        type="button"
                        onMouseDown={() => seleccionarCliente(c)}
                        className="w-full text-left px-4 py-2.5 hover:bg-[#FBF9F6] border-b border-neutral-50 last:border-none"
                      >
                        <span className="block font-bold text-neutral-800">{c.nombres} {c.apellidos}</span>
                        <span className="text-[10px] text-neutral-500">📱 {c.telefono} | DNI: {c.dni_ce}</span>
                      </button>
                    ))}
                  </div>
                )}
                {searchCliente && clientesFiltrados.length === 0 && mostrarSugerencias && (
                  <div className="absolute top-full left-0 right-0 bg-white border border-[#DED4C6] rounded-xl mt-1 shadow-lg z-20 p-3 text-center text-neutral-400 text-[10px]">
                    No se encontraron clientes. <button type="button" onClick={irARegistrarCliente} className="text-[#F8B3A8] underline font-bold">Registrar nuevo</button>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* FILTRO DE CATEGORÍAS */}
          <div className="flex gap-2 overflow-x-auto pb-1 scrollbar-none">
            {categorias.map(cat => (
              <button
                key={cat}
                type="button"
                onClick={() => {
                  setCategoriaFilter(cat);
                  if (cat !== 'Todas') {
                    setCategoriasExpandidas(prev => ({ ...prev, [cat]: true }));
                  }
                }}
                className={`px-3 py-1.5 rounded-xl text-[10px] font-bold uppercase tracking-wider whitespace-nowrap transition-all ${
                  categoriaFilter === cat ? 'bg-[#F8B3A8] text-[#1A1A1A] shadow-sm' : 'bg-[#FBF9F6] border border-[#DED4C6] text-neutral-600'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          {/* BUSCADOR DE PRODUCTO */}
          <div className="space-y-1">
            <label className="block font-bold text-neutral-600 uppercase tracking-wide">Buscar Prenda por Código o Nombre</label>
            <input
              type="text"
              placeholder="Ej: VES-1234 o VESTIDO FLOREADO..."
              value={searchProducto}
              onChange={(e) => setSearchProducto(e.target.value)}
              className="w-full bg-[#FBF9F6] border border-[#DED4C6] rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-[#F8B3A8]"
            />
          </div>

          {/* SELECCIÓN DE PRODUCTO POR CATEGORÍAS (ACORDEONES) */}
          <div className="space-y-1">
            <label className="block font-bold text-neutral-600 uppercase tracking-wide">Seleccionar Prenda del Catálogo</label>
            <div className="bg-[#FBF9F6] border border-[#DED4C6] rounded-xl max-h-64 overflow-y-auto divide-y divide-[#DED4C6]">
              {categoriasVisibles.length === 0 ? (
                <div className="p-6 text-center text-neutral-400 text-[11px]">
                  {searchProducto ? 'No se encontraron productos con ese criterio.' : 'No hay productos con stock disponible.'}
                </div>
              ) : (
                categoriasVisibles.map(cat => {
                  const productosDeCat = productosPorCategoria[cat] || [];
                  const expandida = categoriasExpandidas[cat] || false;
                  return (
                    <div key={cat}>
                      {/* Cabecera de categoría */}
                      <button
                        type="button"
                        onClick={() => toggleCategoria(cat)}
                        className="w-full flex items-center justify-between px-4 py-3 text-left hover:bg-[#F8B3A8]/10 transition-colors"
                      >
                        <span className="font-bold text-neutral-700 uppercase tracking-wide text-[11px]">
                          {expandida ? '▼' : '▶'} {cat}
                        </span>
                        <span className="text-[10px] text-neutral-400 bg-white px-2 py-0.5 rounded-full border border-[#DED4C6]">
                          {productosDeCat.length}
                        </span>
                      </button>

                      {/* Productos de la categoría */}
                      {expandida && (
                        <div className="bg-white">
                          {productosDeCat.map(p => (
                            <button
                              key={p.id}
                              type="button"
                              onClick={() => handleProductoChange(p)}
                              className={`w-full text-left px-4 py-2.5 border-t border-neutral-100 hover:bg-[#F8B3A8]/10 transition-colors flex items-center justify-between ${
                                productoSeleccionado?.id === p.id ? 'bg-[#F8B3A8]/20 border-l-2 border-l-[#F8B3A8]' : ''
                              }`}
                            >
                              <div className="flex-1 min-w-0">
                                <span className="block font-bold text-neutral-800 text-[11px] truncate">
                                  {p.nombre}
                                </span>
                                <span className="text-[10px] text-neutral-400">{p.codigo}</span>
                              </div>
                              <div className="text-right ml-2">
                                <span className="block font-mono font-bold text-neutral-900 text-xs">S/ {Number(p.precio).toFixed(2)}</span>
                                <span className={`text-[10px] font-bold ${p.stock <= 3 ? 'text-red-500' : 'text-green-600'}`}>
                                  Stock: {p.stock}
                                </span>
                              </div>
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* PRODUCTO SELECCIONADO */}
          {productoSeleccionado && (
            <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 flex items-center gap-2">
              <span className="text-sm">📦</span>
              <div className="flex-1">
                <span className="block font-bold text-amber-900 text-[11px]">{productoSeleccionado.nombre}</span>
                <span className="text-[10px] text-amber-700">S/ {Number(productoSeleccionado.precio).toFixed(2)} c/u</span>
              </div>
              <button
                type="button"
                onClick={() => setProductoSeleccionado(null)}
                className="text-red-400 hover:text-red-600 text-lg font-bold"
              >
                ✕
              </button>
            </div>
          )}

          {productoSeleccionado && (
            <>
              {/* SELECCIÓN DE TALLA Y COLOR */}
              <div className="grid grid-cols-2 gap-3 bg-[#FBF9F6] p-3 rounded-xl border border-[#DED4C6]">
                <div className="space-y-1">
                  <label className="block font-bold text-neutral-500 uppercase tracking-wide">Talla</label>
                  <select
                    value={tallaElegida}
                    onChange={(e) => handleTallaChange(e.target.value)}
                    className="w-full bg-white border border-[#DED4C6] rounded-xl px-2 py-2.5 font-bold focus:outline-none"
                  >
                    {tallasDisponibles.map(t => <option key={t} value={t}>{t}</option>)}
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="block font-bold text-neutral-500 uppercase tracking-wide">Color</label>
                  <select
                    value={colorElegido}
                    onChange={(e) => handleColorChange(e.target.value)}
                    className="w-full bg-white border border-[#DED4C6] rounded-xl px-2 py-2.5 font-bold focus:outline-none"
                  >
                    {coloresDisponibles.map(c => <option key={c} value={c}>{c}</option>)}
                  </select>
                </div>
              </div>

              {/* INDICADOR DE STOCK DISPONIBLE */}
              <div className={`text-center p-2.5 rounded-xl font-bold tracking-wide border ${stockMaximo === 0 ? 'bg-red-50 text-red-600 border-red-200' : 'bg-neutral-100 text-neutral-600 border-neutral-200'}`}>
                {stockMaximo === 0 ? (
                  <span className="flex items-center justify-center gap-1">🚫 STOCK AGOTADO</span>
                ) : (
                  <>STOCK DISPONIBLE: <span className="text-neutral-900 font-mono text-sm pl-1">{stockMaximo} uds</span></>
                )}
              </div>

              {/* CONTROL DE CANTIDAD A VENDER */}
              <div className="space-y-1">
                <label className="block font-bold text-neutral-600 uppercase tracking-wide">Cantidad a Vender</label>
                <div className="flex items-center justify-between bg-[#FBF9F6] border border-[#DED4C6] p-2 rounded-xl">
                  <button
                    type="button"
                    disabled={cantidad <= 1 || stockMaximo === 0}
                    onClick={() => setCantidad(prev => prev - 1)}
                    className="w-10 h-10 rounded-xl bg-white border border-[#DED4C6] text-lg font-bold shadow-sm active:scale-95 disabled:opacity-50"
                  >
                    -
                  </button>
                  <span className={`font-mono text-base font-black ${stockMaximo === 0 ? 'text-red-400' : ''}`}>
                    {stockMaximo === 0 ? 0 : cantidad}
                  </span>
                  <button
                    type="button"
                    disabled={cantidad >= stockMaximo || stockMaximo === 0}
                    onClick={() => setCantidad(prev => prev + 1)}
                    className="w-10 h-10 rounded-xl bg-white border border-[#DED4C6] text-lg font-bold shadow-sm active:scale-95 disabled:opacity-50"
                  >
                    +
                  </button>
                </div>
              </div>

              {/* TIPO DE ENTREGA */}
              <div className="space-y-3 pt-2 border-t border-dashed border-[#DED4C6]">
                <div className="space-y-1">
                  <label className="block font-bold text-neutral-600 uppercase tracking-wide">Tipo de Entrega</label>
                  <div className="grid grid-cols-3 gap-1.5">
                    {[
                      { key: 'PERSONAL', label: '🏪 Tienda', icon: '🏪' },
                      { key: 'DELIVERY', label: '🛵 Delivery', icon: '🛵' },
                      { key: 'ENCOMIENDA', label: '📦 Encomienda', icon: '📦' },
                    ].map(t => (
                      <button
                        key={t.key}
                        type="button"
                        onClick={() => setTipoEntrega(t.key)}
                        className={`py-2 px-1 rounded-xl text-[10px] font-bold uppercase transition-all ${
                          tipoEntrega === t.key
                            ? 'bg-[#F8B3A8] text-[#1A1A1A] shadow-sm'
                            : 'bg-[#FBF9F6] border border-[#DED4C6] text-neutral-500 hover:bg-neutral-100'
                        }`}
                      >
                        {t.label}
                      </button>
                    ))}
                  </div>
                </div>

                {tipoEntrega === 'DELIVERY' && (
                  <div className="space-y-2 p-3 bg-amber-50 rounded-xl border border-amber-200">
                    <div className="space-y-1">
                      <label className="text-[10px] font-bold text-amber-800 uppercase">Dirección de Entrega</label>
                      <input type="text" value={entregaDireccion} onChange={e => setEntregaDireccion(e.target.value)} placeholder="Ej: Calle Las Flores 123, Miraflores" className="w-full bg-white border border-[#DED4C6] rounded-lg px-3 py-2 text-xs focus:outline-none focus:border-[#F8B3A8]" />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[10px] font-bold text-amber-800 uppercase">Referencia / Notas</label>
                      <input type="text" value={entregaNotas} onChange={e => setEntregaNotas(e.target.value)} placeholder="Ej: Portón blanco, 2do piso" className="w-full bg-white border border-[#DED4C6] rounded-lg px-3 py-2 text-xs focus:outline-none focus:border-[#F8B3A8]" />
                    </div>
                  </div>
                )}

                {tipoEntrega === 'ENCOMIENDA' && (
                  <div className="space-y-2 p-3 bg-blue-50 rounded-xl border border-blue-200">
                    <div className="grid grid-cols-2 gap-2">
                      <div className="space-y-1">
                        <label className="text-[10px] font-bold text-blue-800 uppercase">Agencia</label>
                        <select value={agenciaNombre} onChange={e => setAgenciaNombre(e.target.value)} className="w-full bg-white border border-[#DED4C6] rounded-lg px-2 py-2 text-xs focus:outline-none focus:border-[#F8B3A8]">
                          <option value="">Seleccione...</option>
                          <option value="SHALOM">Shalom</option>
                          <option value="OLVA">Olva</option>
                          <option value="CRUZ DEL SUR">Cruz del Sur</option>
                          <option value="CIVA">Civa</option>
                          <option value="FLORES">Flores</option>
                          <option value="OTRO">Otra</option>
                        </select>
                      </div>
                      <div className="space-y-1">
                        <label className="text-[10px] font-bold text-blue-800 uppercase">Fecha Envío</label>
                        <input type="date" value={agenciaFecha} onChange={e => setAgenciaFecha(e.target.value)} className="w-full bg-white border border-[#DED4C6] rounded-lg px-2 py-2 text-xs focus:outline-none focus:border-[#F8B3A8]" />
                      </div>
                    </div>
                    <div className="space-y-1">
                      <label className="text-[10px] font-bold text-blue-800 uppercase">Oficina de Retiro</label>
                      <input type="text" value={agenciaOficina} onChange={e => setAgenciaOficina(e.target.value)} placeholder="Ej: Av. Arequipa 1234, Lima" className="w-full bg-white border border-[#DED4C6] rounded-lg px-3 py-2 text-xs focus:outline-none focus:border-[#F8B3A8]" />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[10px] font-bold text-blue-800 uppercase">Persona que Recibe</label>
                      <input type="text" value={agenciaRecibe} onChange={e => setAgenciaRecibe(e.target.value)} placeholder="Nombre de quien retira" className="w-full bg-white border border-[#DED4C6] rounded-lg px-3 py-2 text-xs focus:outline-none focus:border-[#F8B3A8]" />
                    </div>
                  </div>
                )}
              </div>

              {/* MÉTODO DE PAGO */}
              <div className="space-y-3 pt-2 border-t border-dashed border-[#DED4C6]">
                <div className="space-y-1">
                  <label className="block font-bold text-neutral-600 uppercase tracking-wide">Método de Pago</label>
                  <select
                    value={metodoPago}
                    onChange={(e) => setMetodoPago(e.target.value)}
                    className="w-full bg-[#FBF9F6] border border-[#DED4C6] rounded-xl px-4 py-2.5 font-bold uppercase focus:outline-none focus:border-[#F8B3A8]"
                  >
                    <option value="EFECTIVO">💵 Efectivo</option>
                    <option value="YAPE">📱 Yape / Plin</option>
                    <option value="TARJETA">💳 Tarjeta de Crédito / Débito</option>
                    <option value="TRANSFERENCIA">🏦 Transferencia Bancaria</option>
                  </select>
                </div>
              </div>

              {/* PRECIO FINAL DETALLADO */}
              <div className="p-4 bg-green-50 border border-green-200 rounded-2xl flex justify-between items-center mt-2">
                <div>
                  <span className="text-[10px] uppercase font-bold text-green-700 tracking-wider block">Total a Cobrar</span>
                  <span className="text-neutral-500 font-light text-[10px]">{stockMaximo > 0 ? cantidad : 0} unidad(es) x S/ {Number(productoSeleccionado.precio).toFixed(2)}</span>
                </div>
                <span className="text-lg font-black text-green-800 font-mono">S/ {stockMaximo > 0 ? (productoSeleccionado.precio * cantidad).toFixed(2) : '0.00'}</span>
              </div>
            </>
          )}

          {/* BOTONES DE CONTROL */}
          <div className="pt-2 border-t border-[#DED4C6] flex gap-3">
            <button
              type="button"
              onClick={resetearFormulario}
              className="w-1/3 py-3 bg-neutral-100 text-neutral-700 font-bold uppercase rounded-xl text-center"
            >
              Limpiar
            </button>
            <button
              type="submit"
              disabled={submitting || !productoSeleccionado || cantidad > stockMaximo || stockMaximo === 0}
              className="w-2/3 py-3 bg-[#F8B3A8] text-[#1A1A1A] font-black uppercase rounded-xl shadow-md text-center disabled:bg-neutral-300 disabled:text-neutral-500"
            >
              {submitting ? 'Procesando...' : 'Completar Venta'}
            </button>
          </div>

        </form>
      </main>

      {/* ==================== MODAL DE CONFIRMACIÓN DE VENTA ==================== */}
      {modalConfirmacion && productoSeleccionado && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex justify-center items-center z-50 p-4">
          <div className="bg-white rounded-2xl max-w-sm w-full border border-[#DED4C6] shadow-2xl max-h-[90vh] overflow-y-auto">
            <div className="sticky top-0 bg-white border-b border-[#DED4C6] px-5 py-4 rounded-t-2xl flex items-center justify-between z-10">
              <h3 className="font-serif text-sm font-bold text-neutral-900 uppercase tracking-wide">📋 Confirmar Venta</h3>
              <button
                type="button"
                onClick={() => setModalConfirmacion(false)}
                className="w-8 h-8 rounded-full bg-neutral-100 hover:bg-neutral-200 text-neutral-500 font-bold flex items-center justify-center text-sm transition-colors"
              >
                ✕
              </button>
            </div>

            <div className="p-5 space-y-4">
              {/* ADVERTENCIA */}
              <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 text-[11px] text-amber-800 font-medium leading-relaxed">
                ⚠️ Revise los detalles antes de confirmar. Esta acción registrará la venta y descontará el stock permanentemente.
              </div>

              {/* RESUMEN */}
              <div className="bg-[#FBF9F6] rounded-xl border border-[#DED4C6] p-4 space-y-3">
                {/* Cliente */}
                <div className="flex justify-between items-center border-b border-neutral-100 pb-2">
                  <span className="text-neutral-500 text-[10px] font-bold uppercase">Cliente</span>
                  <span className="font-bold text-neutral-900 text-xs text-right max-w-[180px] truncate">
                    {clienteSeleccionado ? `${clienteSeleccionado.nombres} ${clienteSeleccionado.apellidos}` : '— Consumidor Final —'}
                  </span>
                </div>
                {clienteSeleccionado && (
                  <div className="flex justify-between items-center border-b border-neutral-100 pb-2">
                    <span className="text-neutral-500 text-[10px] font-bold uppercase">DNI / Teléfono</span>
                    <span className="font-bold text-neutral-900 text-xs">{clienteSeleccionado.dni_ce} / {clienteSeleccionado.telefono}</span>
                  </div>
                )}

                {/* Producto */}
                <div className="flex justify-between items-center border-b border-neutral-100 pb-2">
                  <span className="text-neutral-500 text-[10px] font-bold uppercase">Producto</span>
                  <span className="font-bold text-neutral-900 text-xs text-right max-w-[200px] truncate">{productoSeleccionado.nombre}</span>
                </div>

                {/* Variante */}
                <div className="flex justify-between items-center border-b border-neutral-100 pb-2">
                  <span className="text-neutral-500 text-[10px] font-bold uppercase">Variante</span>
                  <span className="font-bold text-neutral-900 text-xs">Talla {tallaElegida} / {colorElegido}</span>
                </div>

                {/* Cantidad */}
                <div className="flex justify-between items-center border-b border-neutral-100 pb-2">
                  <span className="text-neutral-500 text-[10px] font-bold uppercase">Cantidad</span>
                  <span className="font-bold text-neutral-900 text-xs">{cantidad} unidad(es)</span>
                </div>

                {/* Precio Unitario */}
                <div className="flex justify-between items-center border-b border-neutral-100 pb-2">
                  <span className="text-neutral-500 text-[10px] font-bold uppercase">Precio Unitario</span>
                  <span className="font-bold text-neutral-900 text-xs font-mono">S/ {Number(productoSeleccionado.precio).toFixed(2)}</span>
                </div>

                {/* Subtotal */}
                <div className="flex justify-between items-center border-b border-neutral-100 pb-2">
                  <span className="text-neutral-500 text-[10px] font-bold uppercase">Subtotal</span>
                  <span className="font-bold text-neutral-900 text-xs font-mono">S/ {totalConfirmacion}</span>
                </div>

                {/* Método de Pago */}
                <div className="flex justify-between items-center border-b border-neutral-100 pb-2">
                  <span className="text-neutral-500 text-[10px] font-bold uppercase">Método de Pago</span>
                  <span className="font-bold text-neutral-900 text-xs">
                    {metodoPago === 'EFECTIVO' && '💵 Efectivo'}
                    {metodoPago === 'YAPE' && '📱 Yape / Plin'}
                    {metodoPago === 'TARJETA' && '💳 Tarjeta'}
                    {metodoPago === 'TRANSFERENCIA' && '🏦 Transferencia'}
                  </span>
                </div>

                {/* Ganancia estimada */}
                <div className="flex justify-between items-center">
                  <span className="text-neutral-500 text-[10px] font-bold uppercase">Ganancia Estimada</span>
                  <span className="font-bold text-green-700 text-xs font-mono">S/ {gananciaConfirmacion}</span>
                </div>
              </div>

              {/* TOTAL FINAL */}
              <div className="bg-green-50 border border-green-200 rounded-2xl p-4 text-center">
                <span className="text-[10px] uppercase font-bold text-green-700 tracking-wider block">TOTAL A COBRAR</span>
                <span className="text-2xl font-black text-green-800 font-mono">S/ {totalConfirmacion}</span>
              </div>

              {/* BOTONES */}
              <div className="flex gap-3 pt-2 border-t border-[#DED4C6]">
                <button
                  type="button"
                  onClick={() => setModalConfirmacion(false)}
                  disabled={submitting}
                  className="w-1/2 py-3 bg-neutral-100 text-neutral-700 font-bold uppercase rounded-xl text-xs tracking-wider disabled:opacity-50"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  onClick={handleSubmitVenta}
                  disabled={submitting}
                  className="w-1/2 py-3 bg-green-500 hover:bg-green-600 text-white font-black uppercase rounded-xl shadow-md text-xs tracking-wider disabled:opacity-50 active:scale-95 transition-transform flex items-center justify-center gap-2"
                >
                  {submitting ? (
                    <>
                      <span className="animate-spin text-sm">⏳</span>
                      <span>Procesando...</span>
                    </>
                  ) : (
                    <>
                      <span>✅</span>
                      <span>Confirmar</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODAL DE ÉXITO */}
      {modalSuccess.open && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-sm flex justify-center items-center z-50 p-4">
          <div className="bg-white rounded-2xl p-6 max-w-sm w-full border border-[#DED4C6] shadow-2xl text-center space-y-4">
            <div className="w-12 h-12 bg-green-50 text-green-600 rounded-full flex items-center justify-center text-xl font-bold mx-auto border border-green-200">✓</div>
            <h3 className="font-serif text-sm font-bold text-neutral-950 uppercase tracking-wide">¡Venta Exitosa!</h3>
            <p className="text-neutral-500 font-light leading-relaxed text-xs">{modalSuccess.mensaje}</p>
            <button type="button" onClick={() => setModalSuccess({ open: false, mensaje: '' })} className="w-full py-3 bg-[#F8B3A8] text-[#1A1A1A] font-black uppercase rounded-xl shadow-md tracking-wider text-xs active:scale-95 transition-transform">
              Aceptar
            </button>
          </div>
        </div>
      )}
    </div>
  );
}