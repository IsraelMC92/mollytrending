import { useEffect, useState } from 'react';
import { supabase } from '../supabase/supabaseClient';
import { useNavigate } from 'react-router-dom';

export default function Inventario() {
  const navigate = useNavigate();
  const [productos, setProductos] = useState([]);
  const [categorias, setCategorias] = useState(['Todas']); 
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [categoriaFilter, setCategoriaFilter] = useState('Todas');

  async function fetchDatosIniciales() {
    try {
      setLoading(true);

      const { data: catData, error: catError } = await supabase
        .from('categorias')
        .select('nombre')
        .order('nombre', { ascending: true });

      if (catError) throw catError;

      if (catData && catData.length > 0) {
        const listaCategorias = catData.map(c => c.nombre);
        setCategorias(['Todas', ...listaCategorias]);
      }

      const { data: prodData, error: prodError } = await supabase
        .from('productos')
        .select('*')
        .order('created_at', { ascending: false });

      if (prodError) throw prodError;
      setProductos(prodData || []);

    } catch (error) {
      console.error('Error cargando datos de inventario:', error.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    fetchDatosIniciales();
  }, []);

  const [modalEliminar, setModalEliminar] = useState({ open: false, producto: null });
  const [deleting, setDeleting] = useState(false);

  const confirmarEliminar = (producto) => {
    setModalEliminar({ open: true, producto });
  };

  const ejecutarEliminacion = async () => {
    if (!modalEliminar.producto) return;
    setDeleting(true);
    try {
      const { error } = await supabase
        .from('productos')
        .delete()
        .eq('id', modalEliminar.producto.id);
      if (error) throw error;
      setProductos(prev => prev.filter(p => p.id !== modalEliminar.producto.id));
      setModalEliminar({ open: false, producto: null });
    } catch (error) {
      alert('Error al eliminar: ' + error.message);
    } finally {
      setDeleting(false);
    }
  };

  const productosFiltrados = productos.filter((prod) => {
    const cumpleCategoria = categoriaFilter === 'Todas' || prod.categoria === categoriaFilter;
    const buscarLimpio = searchTerm.toLowerCase();
    const cumpleBusqueda = 
      prod.nombre?.toLowerCase().includes(buscarLimpio) ||
      prod.codigo?.toLowerCase().includes(buscarLimpio) ||
      prod.colores?.toLowerCase().includes(buscarLimpio) ||
      prod.talla?.toLowerCase().includes(buscarLimpio);
    return cumpleCategoria && cumpleBusqueda;
  });

  return (
    <div className="min-h-screen bg-[#F0EAE1] text-[#1A1A1A] font-sans pb-24 md:pb-12">
      
      {/* HEADER DE SECCIÓN */}
      <div className="bg-white border-b border-[#DED4C6] px-4 py-4 md:px-8 shadow-sm flex justify-between items-center">
        <div>
          <h1 className="text-lg md:text-xl font-serif font-bold tracking-wider uppercase flex items-center gap-2">
            <span className="text-2xl">👗</span> Inventario de Productos
          </h1>
          <p className="text-xs text-neutral-500 font-light mt-0.5">{productos.length} prendas en catálogo</p>
        </div>
        <button
          onClick={() => navigate('/nuevo-producto')}
          className="bg-[#F8B3A8] hover:bg-[#F7A69A] text-[#1A1A1A] font-bold py-2 md:py-2.5 px-3 md:px-4 rounded-xl text-xs tracking-wider uppercase shadow-sm transition-all flex items-center gap-1.5 shrink-0"
        >
          <span className="text-sm">➕</span>
          <span className="hidden md:inline">Nueva Prenda</span>
        </button>
      </div>

      <main className="max-w-7xl mx-auto px-4 pt-4 md:pt-6 md:px-8 space-y-4 md:space-y-6">
        
        <div className="bg-white p-4 rounded-2xl border border-[#DED4C6] shadow-sm flex flex-col gap-3 md:flex-row md:justify-between md:items-center">
          <div className="w-full md:max-w-md">
            <input 
              type="text"
              placeholder="Buscar prenda, código, talla o color..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full bg-[#FBF9F6] border border-[#DED4C6] rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:border-[#F8B3A8]"
            />
          </div>

          <div className="w-full md:w-auto flex gap-2 overflow-x-auto pb-1 md:pb-0 scrollbar-none">
            {categorias.map((cat) => (
              <button
                key={cat}
                onClick={() => setCategoriaFilter(cat)}
                className={`px-4 py-2 rounded-xl text-[11px] font-semibold uppercase tracking-wider whitespace-nowrap transition-all ${
                  categoriaFilter === cat ? 'bg-[#F8B3A8] text-[#1A1A1A] shadow-sm' : 'bg-[#FBF9F6] border border-[#DED4C6] text-neutral-600 hover:bg-neutral-50'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        {loading ? (
          <div className="bg-white p-12 rounded-2xl border border-[#DED4C6] shadow-sm text-center">
            <p className="text-neutral-500 font-serif tracking-widest animate-pulse text-sm">CARGANDO PRENDAS...</p>
          </div>
        ) : productosFiltrados.length === 0 ? (
          <div className="bg-white p-12 rounded-2xl border border-[#DED4C6] shadow-sm text-center">
            <p className="text-neutral-400 font-light text-sm">No se encontraron prendas en el inventario.</p>
          </div>
        ) : (
          <>
            {/* VISTA MÓVIL */}
            <div className="grid grid-cols-1 gap-3 md:hidden">
              {productosFiltrados.map((prod) => (
                <div key={prod.id} className="bg-white p-4 rounded-2xl border border-[#DED4C6] shadow-sm space-y-3">
                  <div className="flex justify-between items-start">
                    <div>
                      <span className="text-[10px] font-mono font-bold bg-neutral-100 text-neutral-500 px-2 py-0.5 rounded-md">{prod.codigo}</span>
                      <h4 className="text-sm font-bold text-[#1A1A1A] mt-1">{prod.nombre}</h4>
                    </div>
                    <div className="text-right flex flex-col items-end gap-0.5">
                      <span className="text-[10px] text-neutral-500 line-through">Costo: S/ {Number(prod.precio_costo).toFixed(2)}</span>
                      <span className="text-sm font-black text-[#1A1A1A]">Venta: S/ {Number(prod.precio).toFixed(2)}</span>
                      <span className="text-[9px] text-green-600 font-bold bg-green-50 px-1.5 py-0.5 rounded-md">Ganancia: S/ {Number(prod.ganancia || 0).toFixed(2)}</span>
                    </div>
                  </div>

                  <div className="text-xs text-neutral-600 space-y-2">
                    <div>Tallas: <span className="font-bold text-neutral-800">{prod.talla}</span></div>
                    <div className="bg-[#FBF9F6] p-2 rounded-xl space-y-1">
                      <div className="text-[11px] text-neutral-700 font-medium space-y-1">
                        {prod.colores?.split(' | ').map((linea, index) => (
                          <div key={index} className="border-b border-neutral-100 last:border-none pb-0.5">{linea}</div>
                        ))}
                      </div>
                    </div>
                  </div>

                  <div className="flex justify-between items-center pt-2 border-t border-neutral-100 text-xs">
                    <span className="text-neutral-400 font-light text-[10px] uppercase">{prod.categoria}</span>
                    <div className="flex items-center gap-2">
                      <span className={`px-2.5 py-0.5 rounded-full font-bold text-xs ${prod.stock > 3 ? 'bg-green-100 text-green-800' : 'bg-amber-100 text-amber-800'}`}>
                        Total: {prod.stock} uds
                      </span>
                      <button
                        onClick={() => navigate(`/editar-producto/${prod.id}`)}
                        className="text-neutral-600 bg-neutral-100 hover:bg-neutral-200 px-3 py-1 rounded-lg font-bold transition-colors"
                      >
                        Editar
                      </button>
                      <button
                        onClick={() => confirmarEliminar(prod)}
                        className="text-red-500 bg-red-50 hover:bg-red-100 px-3 py-1 rounded-lg font-bold transition-colors text-xs"
                      >
                        🗑️ Eliminar
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {/* VISTA PC */}
            <div className="hidden md:block bg-white rounded-2xl border border-[#DED4C6] shadow-sm overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-[#FBF9F6] border-b border-[#DED4C6] text-neutral-500 text-xs font-semibold uppercase tracking-wider">
                      <th className="p-4 lg:p-5">Código</th>
                      <th className="p-4 lg:p-5">Prenda</th>
                      <th className="p-4 lg:p-5">Categoría</th>
                      <th className="p-4 lg:p-5">Tallas</th>
                      <th className="p-4 lg:p-5">Desglose (Talla → Color → Stock)</th>
                      <th className="p-4 lg:p-5">Costo</th>
                      <th className="p-4 lg:p-5">Venta</th>
                      <th className="p-4 lg:p-5 text-green-600">Ganancia</th>
                      <th className="p-4 lg:p-5 text-center">Stock Total</th>
                      <th className="p-4 lg:p-5 text-center">Acciones</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#DED4C6] text-sm">
                    {productosFiltrados.map((prod) => (
                      <tr key={prod.id} className="hover:bg-neutral-50/50 transition-colors">
                        <td className="p-4 lg:p-5 font-mono font-bold text-neutral-500">{prod.codigo}</td>
                        <td className="p-4 lg:p-5 font-bold text-[#1A1A1A] tracking-wide">{prod.nombre}</td>
                        <td className="p-4 lg:p-5">
                          <span className="px-2.5 py-1 bg-neutral-100 text-neutral-700 rounded-lg text-xs font-semibold uppercase tracking-wider">{prod.categoria}</span>
                        </td>
                        <td className="p-4 lg:p-5 font-black text-neutral-700">{prod.talla}</td>
                        <td className="p-4 lg:p-5">
                          <div className="flex flex-col gap-1 max-w-xs">
                            {prod.colores?.split(' | ').map((linea, idx) => (
                              <span key={idx} className="text-neutral-700 font-medium text-xs bg-neutral-50 px-3 py-1 rounded-xl border border-neutral-100 block">
                                {linea}
                              </span>
                            ))}
                          </div>
                        </td>
                        <td className="p-4 lg:p-5 text-neutral-500">S/ {Number(prod.precio_costo || 0).toFixed(2)}</td>
                        <td className="p-4 lg:p-5 font-bold">S/ {Number(prod.precio).toFixed(2)}</td>
                        <td className="p-4 lg:p-5 font-black text-green-600 bg-green-50/30">S/ {Number(prod.ganancia || 0).toFixed(2)}</td>
                        <td className="p-4 lg:p-5 text-center">
                          <span className={`inline-block px-3 py-1 rounded-full text-xs font-bold ${prod.stock > 3 ? 'bg-green-100 text-green-800' : 'bg-amber-100 text-amber-800'}`}>
                            {prod.stock} uds
                          </span>
                        </td>
                        <td className="p-4 lg:p-5 text-center">
                          <div className="flex items-center justify-center gap-2">
                            <button 
                              onClick={() => navigate(`/editar-producto/${prod.id}`)} 
                              className="text-neutral-600 bg-neutral-100 hover:bg-neutral-200 px-3 py-1.5 rounded-xl font-bold text-xs transition-colors"
                            >
                              Editar
                            </button>
                            <button 
                              onClick={() => confirmarEliminar(prod)} 
                              className="text-red-500 bg-red-50 hover:bg-red-100 px-3 py-1.5 rounded-xl font-bold text-xs transition-colors"
                            >
                              🗑️ Eliminar
                            </button>
                          </div>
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

      {/* MODAL DE CONFIRMACIÓN PARA ELIMINAR */}
      {modalEliminar.open && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-sm flex justify-center items-center z-50 p-4">
          <div className="bg-white rounded-2xl p-6 max-w-sm w-full border border-[#DED4C6] shadow-2xl text-center space-y-4">
            <div className="w-12 h-12 bg-red-50 text-red-500 rounded-full flex items-center justify-center text-xl font-bold mx-auto border border-red-200">🗑️</div>
            <h3 className="font-serif text-sm font-bold text-neutral-950 uppercase tracking-wide">¿Eliminar Producto?</h3>
            <p className="text-neutral-500 font-light leading-relaxed text-xs">
              Estás a punto de eliminar permanentemente <strong className="text-neutral-800">{modalEliminar.producto?.nombre}</strong> ({modalEliminar.producto?.codigo}). Esta acción no se puede deshacer.
            </p>
            <div className="flex gap-3 pt-2">
              <button
                type="button"
                onClick={() => setModalEliminar({ open: false, producto: null })}
                disabled={deleting}
                className="w-1/2 py-3 bg-neutral-100 text-neutral-700 font-bold uppercase rounded-xl text-xs tracking-wider"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={ejecutarEliminacion}
                disabled={deleting}
                className="w-1/2 py-3 bg-red-500 text-white font-black uppercase rounded-xl shadow-md text-xs tracking-wider disabled:opacity-50"
              >
                {deleting ? 'Eliminando...' : 'Sí, Eliminar'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
