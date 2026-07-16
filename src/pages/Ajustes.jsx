import { useEffect, useState } from 'react';
import { supabase } from '../supabase/supabaseClient';

export default function Ajustes() {
  const [categorias, setCategorias] = useState([]);
  const [colores, setColores] = useState([]);
  const [loading, setLoading] = useState(true);

  const [modalEdit, setModalEdit] = useState({ open: false, type: '', id: '', nombreActual: '', nuevoNombre: '' });
  const [modalDelete, setModalDelete] = useState({ open: false, type: '', id: '', nombre: '' });

  async function cargarDatos() {
    try {
      setLoading(true);
      const { data: catData } = await supabase.from('categorias').select('*').order('nombre', { ascending: true });
      setCategorias(catData || []);

      const { data: colData } = await supabase.from('colores').select('*').order('nombre', { ascending: true });
      setColores(colData || []);
    } catch (error) {
      console.error('Error:', error.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    cargarDatos();
  }, []);

  const sanitizarTexto = (texto) => {
    if (!texto) return '';
    return texto.trim().toUpperCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/\s+/g, ' ');
  };

  // EDICIÓN EN CASCADA COMPLETA (360°)
  const handleGuardarEdicion = async (e) => {
    e.preventDefault();
    const nombreLimpio = sanitizarTexto(modalEdit.nuevoNombre);
    if (!nombreLimpio) return;

    const tabla = modalEdit.type === 'categoria' ? 'categorias' : 'colores';

    try {
      // 1. Actualizar el nombre en la tabla global de Ajustes
      const { error } = await supabase.from(tabla).update({ nombre: nombreLimpio }).eq('id', modalEdit.id);
      if (error) throw error;

      // 2. Si es CATEGORÍA: Actualizarla en todos los productos afectados
      if (modalEdit.type === 'categoria') {
        await supabase.from('productos').update({ categoria: nombreLimpio }).eq('categoria', modalEdit.nombreActual);
      }

      // 3. Si es COLOR: Corregimos la sintaxis de Supabase select('id, colores')
      if (modalEdit.type === 'color') {
        const { data: productos, error: prodError } = await supabase.from('productos').select('id, colores');
        
        if (!prodError && productos) {
          // Filtrar los productos que contienen el color viejo
          const productosAEditar = productos.filter(p => p.colores && p.colores.includes(modalEdit.nombreActual));

          for (const prod of productosAEditar) {
            // Reemplazar la palabra exacta del color viejo por el nuevo (Ej: ASUL -> AZUL)
            const expresionRegular = new RegExp(`\\b${modalEdit.nombreActual}\\b`, 'g');
            const stringColoresCorregido = prod.colores.replace(expresionRegular, nombreLimpio);

            // Guardar el string corregido en el producto
            await supabase.from('productos').update({ colores: stringColoresCorregido }).eq('id', prod.id);
          }
        }
      }

      setModalEdit({ open: false, type: '', id: '', nombreActual: '', nuevoNombre: '' });
      cargarDatos();
    } catch (error) {
      alert('Error al actualizar de forma masiva: ' + error.message);
    }
  };

  const handleConfirmarEliminar = async () => {
    const tabla = modalDelete.type === 'categoria' ? 'categorias' : 'colores';
    try {
      const { error } = await supabase.from(tabla).delete().eq('id', modalDelete.id);
      if (error) throw error;

      setModalDelete({ open: false, type: '', id: '', nombre: '' });
      cargarDatos();
    } catch (error) {
      alert('No se puede eliminar porque este elemento está siendo usado en stock. ¡Te sugiero editar el nombre para corregirlo!');
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#F0EAE1] flex justify-center items-center">
        <p className="text-neutral-500 font-serif tracking-widest animate-pulse">CARGANDO AJUSTES...</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F0EAE1] text-[#1A1A1A] font-sans pb-12">
      <header className="bg-white border-b border-[#DED4C6] sticky top-0 z-10 px-4 py-4 flex items-center gap-2 shadow-sm">
        <h1 className="text-base font-serif font-bold tracking-wider uppercase flex items-center gap-2">
          <span className="text-2xl">⚙️</span> PANEL DE AJUSTES
        </h1>
      </header>

      <main className="max-w-md mx-auto px-4 pt-4 space-y-6 text-xs">
        {/* SECCIÓN CATEGORÍAS */}
        <div className="bg-white p-4 rounded-2xl border border-[#DED4C6] shadow-sm space-y-3">
          <h2 className="font-bold text-neutral-600 uppercase tracking-wide border-b border-neutral-100 pb-1.5">Categorías de Ropa</h2>
          <div className="divide-y divide-neutral-100 max-h-60 overflow-y-auto pr-1">
            {categorias.length === 0 ? (
              <p className="text-neutral-400 py-2">No hay categorías en el sistema.</p>
            ) : (
              categorias.map(cat => (
                <div key={cat.id} className="flex justify-between items-center py-2.5">
                  <span className="font-bold text-neutral-800 uppercase">{cat.nombre}</span>
                  <div className="flex gap-1.5">
                    <button 
                      onClick={() => setModalEdit({ open: true, type: 'categoria', id: cat.id, nombreActual: cat.nombre, nuevoNombre: cat.nombre })}
                      className="text-neutral-600 bg-neutral-100 hover:bg-neutral-200 px-2.5 py-1 rounded-lg font-bold"
                    >
                      Editar
                    </button>
                    <button 
                      onClick={() => setModalDelete({ open: true, type: 'categoria', id: cat.id, nombre: cat.nombre })}
                      className="text-red-500 bg-red-50 hover:bg-red-100 px-2.5 py-1 rounded-lg font-bold"
                    >
                      Borrar
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* SECCIÓN COLORES */}
        <div className="bg-white p-4 rounded-2xl border border-[#DED4C6] shadow-sm space-y-3">
          <h2 className="font-bold text-neutral-600 uppercase tracking-wide border-b border-neutral-100 pb-1.5">Catálogo de Colores</h2>
          <div className="divide-y divide-neutral-100 max-h-60 overflow-y-auto pr-1">
            {colores.length === 0 ? (
              <p className="text-neutral-400 py-2">No hay colores creados.</p>
            ) : (
              colores.map(col => (
                <div key={col.id} className="flex justify-between items-center py-2.5">
                  <span className="font-bold text-neutral-800 uppercase">{col.nombre}</span>
                  <div className="flex gap-1.5">
                    <button 
                      onClick={() => setModalEdit({ open: true, type: 'color', id: col.id, nombreActual: col.nombre, nuevoNombre: col.nombre })}
                      className="text-neutral-600 bg-neutral-100 hover:bg-neutral-200 px-2.5 py-1 rounded-lg font-bold"
                    >
                      Editar
                    </button>
                    <button 
                      onClick={() => setModalDelete({ open: true, type: 'color', id: col.id, nombre: col.nombre })}
                      className="text-red-500 bg-red-50 hover:bg-red-100 px-2.5 py-1 rounded-lg font-bold"
                    >
                      Borrar
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </main>

      {/* MODAL CONFIRMACIÓN DE ELIMINACIÓN */}
      {modalDelete.open && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex justify-center items-center z-50 p-4">
          <div className="bg-white rounded-2xl p-5 max-w-sm w-full border border-[#DED4C6] shadow-2xl space-y-4 text-xs">
            <h3 className="font-serif text-sm font-bold text-neutral-900 uppercase">¿Confirmar Eliminación?</h3>
            <p className="text-neutral-500 font-light leading-relaxed">
              Vas a eliminar de forma permanente el elemento <span className="font-bold text-neutral-800">"{modalDelete.nombre}"</span> de la lista global.
            </p>
            <div className="flex gap-2 justify-end pt-2">
              <button type="button" onClick={() => setModalDelete({ open: false, type: '', id: '', nombre: '' })} className="px-4 py-2 bg-neutral-100 text-neutral-700 font-bold uppercase rounded-xl">
                Cancelar
              </button>
              <button type="button" onClick={handleConfirmarEliminar} className="px-4 py-2 bg-red-500 text-white font-bold uppercase rounded-xl shadow-md">
                Eliminar Seguro
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL EDICIÓN DE NOMBRE */}
      {modalEdit.open && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex justify-center items-center z-50 p-4">
          <form onSubmit={handleGuardarEdicion} className="bg-white rounded-2xl p-5 max-w-sm w-full border border-[#DED4C6] shadow-2xl space-y-4 text-xs">
            <h3 className="font-serif text-sm font-bold text-neutral-900 uppercase">Editar {modalEdit.type === 'categoria' ? 'Categoría' : 'Color'}</h3>
            <div className="space-y-1">
              <label className="block font-semibold text-neutral-500 uppercase">Nombre Actual</label>
              <div className="bg-neutral-50 border border-neutral-200 text-neutral-400 px-3 py-2 rounded-xl font-bold uppercase">{modalEdit.nombreActual}</div>
            </div>
            <div className="space-y-1">
              <label className="block font-semibold text-neutral-600 uppercase">Nuevo Nombre</label>
              <input 
                type="text" required
                value={modalEdit.nuevoNombre}
                onChange={(e) => setModalEdit({ ...modalEdit, nuevoNombre: e.target.value })}
                className="w-full bg-[#FBF9F6] border border-[#DED4C6] rounded-xl px-3 py-2.5 text-sm uppercase focus:outline-none focus:border-[#F8B3A8]"
              />
            </div>
            <div className="flex gap-2 justify-end pt-2">
              <button type="button" onClick={() => setModalEdit({ open: false, type: '', id: '', nombreActual: '', nuevoNombre: '' })} className="px-4 py-2 bg-neutral-100 text-neutral-700 font-bold uppercase rounded-xl">
                Cancelar
              </button>
              <button type="submit" className="px-4 py-2 bg-[#F8B3A8] text-[#1A1A1A] font-black uppercase rounded-xl shadow-md">
                Guardar Cambio
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}