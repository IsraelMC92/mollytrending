import { useEffect, useState } from 'react';
import { supabase } from '../supabase/supabaseClient';
import { useParams } from 'react-router-dom';

export default function NuevoProducto() {
  const { id } = useParams(); // Detecta si hay un ID en la URL para saber si estamos editando
  const isEditMode = Boolean(id);

  const [categoriasForm, setCategoriasForm] = useState([]);
  const [coloresDisponibles, setColoresDisponibles] = useState([]); 
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [tallaActiva, setTallaActiva] = useState('M');

  const [buscarColorTerm, setBuscarColorTerm] = useState('');
  const [isCreandoCategoria, setIsCreandoCategoria] = useState(false);
  const [nuevaCategoriaTerm, setNuevaCategoriaTerm] = useState('');
  
  const [codigoExistente, setCodigoExistente] = useState(''); // Guarda el código si estamos editando

  const [formData, setFormData] = useState({
    nombre: '',
    precio_costo: '',
    precio: '', 
    categoria: '',
    inventarioPorTalla: {}
  });

  const sanitizarTexto = (texto) => {
    if (!texto) return '';
    return texto
      .trim()
      .toUpperCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/\s+/g, ' ');
  };

  // Función para desarmar el string de Supabase y volver a convertirlo en objetos para el formulario
  const decodificarStringColores = (stringColores) => {
    const inventarioConstruido = {};
    if (!stringColores) return inventarioConstruido;

    const bloquesTallas = stringColores.split(' | ');
    bloquesTallas.forEach(bloque => {
      const partes = bloque.split(']: ');
      if (partes.length === 2) {
        const talla = partes[0].replace('[TALLA ', '');
        inventarioConstruido[talla] = {};
        
        const detalles = partes[1].split(', ');
        detalles.forEach(detalle => {
          const match = detalle.match(/(.*?)\s+\((\d+)\)/); // Busca "COLOR (N)"
          if (match) {
            const colorNombre = match[1];
            const cantidad = parseInt(match[2], 10);
            inventarioConstruido[talla][colorNombre] = cantidad;
          }
        });
      }
    });
    return inventarioConstruido;
  };

  useEffect(() => {
    async function cargarDatosFormulario() {
      try {
        setLoading(true);
        
        // 1. Cargar Categorías
        const { data: catData } = await supabase.from('categorias').select('nombre').order('nombre', { ascending: true });
        let listaCat = [];
        if (catData && catData.length > 0) {
          listaCat = catData.map(c => c.nombre);
          setCategoriasForm(listaCat);
        }

        // 2. Cargar Colores globales
        const { data: colData } = await supabase.from('colores').select('nombre').order('nombre', { ascending: true });
        if (colData && colData.length > 0) {
          setColoresDisponibles(colData.map(c => c.nombre));
        } else {
          setColoresDisponibles(['ROSA PASTEL', 'BEIGE', 'NEGRO', 'BLANCO', 'AZUL', 'ROJO', 'MARRON']);
        }

        // 3. SI ESTAMOS EDITANDO: Traer el producto específico y decodificarlo
        if (isEditMode) {
          const { data: productoParaEditar, error: errorEdit } = await supabase
            .from('productos')
            .select('*')
            .eq('id', id)
            .single();

          if (errorEdit) throw errorEdit;

          if (productoParaEditar) {
            setCodigoExistente(productoParaEditar.codigo);
            setFormData({
              nombre: productoParaEditar.nombre,
              precio_costo: productoParaEditar.precio_costo.toString(),
              precio: productoParaEditar.precio.toString(),
              categoria: productoParaEditar.categoria,
              inventarioPorTalla: decodificarStringColores(productoParaEditar.colores)
            });
            
            // Poner la primera talla que tenga stock como activa por defecto
            const tallasEncontradas = Object.keys(decodificarStringColores(productoParaEditar.colores));
            if (tallasEncontradas.length > 0) {
              setTallaActiva(tallasEncontradas[0]);
            }
          }
        } else {
          // Si es nuevo producto, la categoria por defecto es la primera
          if (listaCat.length > 0) setFormData(prev => ({ ...prev, categoria: listaCat[0] }));
        }

      } catch (error) {
        console.error('Error inicializando formulario:', error.message);
      } finally {
        setLoading(false);
      }
    }
    cargarDatosFormulario();
  }, [id, isEditMode]);

  const toggleColorParaTallaActiva = (color) => {
    const copiaInventario = { ...formData.inventarioPorTalla };
    if (!copiaInventario[tallaActiva]) copiaInventario[tallaActiva] = {};

    const colorSanitizado = sanitizarTexto(color);

    if (copiaInventario[tallaActiva][colorSanitizado] !== undefined) {
      delete copiaInventario[tallaActiva][colorSanitizado];
      if (Object.keys(copiaInventario[tallaActiva]).length === 0) delete copiaInventario[tallaActiva];
    } else {
      copiaInventario[tallaActiva][colorSanitizado] = 1;
    }
    setFormData({ ...formData, inventarioPorTalla: copiaInventario });
  };

  const handleQuantityColorTalla = (color, operacion) => {
    const copiaInventario = { ...formData.inventarioPorTalla };
    if (!copiaInventario[tallaActiva] || copiaInventario[tallaActiva][color] === undefined) return;

    if (operacion === 'mas') copiaInventario[tallaActiva][color] += 1;
    else if (operacion === 'menos' && copiaInventario[tallaActiva][color] > 1) copiaInventario[tallaActiva][color] -= 1;

    setFormData({ ...formData, inventarioPorTalla: copiaInventario });
  };

  const handleAggregateColor = async () => {
    const nuevoColorLimpio = sanitizarTexto(buscarColorTerm);
    if (!nuevoColorLimpio) return;
    
    if (!coloresDisponibles.includes(nuevoColorLimpio)) {
      setColoresDisponibles(prev => [...prev, nuevoColorLimpio].sort());
      try {
        await supabase.from('colores').insert([{ nombre: nuevoColorLimpio }]);
      } catch (err) {
        console.error("Error al guardar color en BD:", err.message);
      }
    }
    
    const copiaInventario = { ...formData.inventarioPorTalla };
    if (!copiaInventario[tallaActiva]) copiaInventario[tallaActiva] = {};
    copiaInventario[tallaActiva][nuevoColorLimpio] = 1;
    
    setFormData({ ...formData, inventarioPorTalla: copiaInventario });
    setBuscarColorTerm('');
  };

  const handleGuardarCategoriaExpress = async () => {
    const catLimpia = sanitizarTexto(nuevaCategoriaTerm);
    if (!catLimpia) return;

    if (categoriasForm.includes(catLimpia)) {
      alert('Esta categoría ya existe.');
      return;
    }

    try {
      const { error } = await supabase.from('categorias').insert([{ nombre: catLimpia }]);
      if (error) throw error;

      setCategoriasForm(prev => [...prev, catLimpia].sort());
      setFormData(prev => ({ ...prev, categoria: catLimpia }));
      setNuevaCategoriaTerm('');
      setIsCreandoCategoria(false);
    } catch (error) {
      alert('Error: ' + error.message);
    }
  };

  const costoNumeric = parseFloat(formData.precio_costo) || 0;
  const ventaNumeric = parseFloat(formData.precio) || 0;
  const gananciaCalculada = ventaNumeric - costoNumeric;

  const stockTotalCalculado = Object.values(formData.inventarioPorTalla).reduce((accTalla, colores) => {
    const sumaColores = Object.values(colores).reduce((accColor, cant) => accColor + cant, 0);
    return accTalla + sumaColores;
  }, 0);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (Object.keys(formData.inventarioPorTalla).length === 0) {
      alert('Por favor, selecciona al menos una talla con sus respectivos colores.');
      return;
    }
    setSubmitting(true);

    // Si editamos mantenemos el código, si es nuevo generamos uno
    let codigoFinal = codigoExistente;
    if (!isEditMode) {
      const prefijo = formData.categoria ? formData.categoria.substring(0, 3).toUpperCase() : 'GEN';
      const numeroAleatorio = Math.floor(1000 + Math.random() * 9000);
      codigoFinal = `${prefijo}-${numeroAleatorio}`;
    }

    const stringTallasFinal = Object.keys(formData.inventarioPorTalla).join(', ');
    const stringDesgloseFinal = Object.entries(formData.inventarioPorTalla)
      .map(([talla, coloresObj]) => {
        const detallesColores = Object.entries(coloresObj).map(([color, cant]) => `${color} (${cant})`).join(', ');
        return `[TALLA ${talla}]: ${detallesColores}`;
      })
      .join(' | ');

    const datosParaGuardar = {
      nombre: sanitizarTexto(formData.nombre),
      codigo: codigoFinal,
      precio_costo: costoNumeric,
      precio: ventaNumeric,
      ganancia: gananciaCalculada,
      stock: stockTotalCalculado,
      categoria: formData.categoria,
      talla: stringTallasFinal,
      colores: stringDesgloseFinal
    };

    try {
      if (isEditMode) {
        const { error } = await supabase.from('productos').update(datosParaGuardar).eq('id', id);
        if (error) throw error;
      } else {
        const { error } = await supabase.from('productos').insert([datosParaGuardar]);
        if (error) throw error;
      }
      window.location.href = '/inventario';
    } catch (error) {
      alert(`Error al ${isEditMode ? 'actualizar' : 'guardar'} producto: ` + error.message);
    } finally {
      setSubmitting(false);
    }
  };

  const coloresFiltrados = coloresDisponibles.filter(c => c.toLowerCase().includes(buscarColorTerm.toLowerCase()));
  const coloresConfiguradosEnTallaActiva = formData.inventarioPorTalla[tallaActiva] || {};

  if (loading) {
    return (
      <div className="min-h-screen bg-[#F0EAE1] flex justify-center items-center">
        <p className="text-neutral-500 font-serif tracking-widest animate-pulse">CARGANDO FORMULARIO...</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F0EAE1] text-[#1A1A1A] font-sans pb-12">
      <div className="bg-white border-b border-[#DED4C6] px-4 py-4 md:px-8 flex justify-between items-center shadow-sm">
        <h1 className="text-base md:text-lg font-serif font-bold tracking-wider uppercase">
          {isEditMode ? '✏️ EDITAR PRENDA' : '🆕 NUEVA PRENDA'}
        </h1>
        <div className="text-neutral-500 text-xs font-mono font-bold bg-neutral-100 px-3 py-1 rounded-xl">
          📦 STOCK TOTAL: {stockTotalCalculado}
        </div>
      </div>

      <main className="max-w-2xl mx-auto px-4 pt-4 md:pt-6">
        <form onSubmit={handleSubmit} className="bg-white p-5 md:p-8 rounded-2xl border border-[#DED4C6] shadow-sm space-y-5 text-xs">
          
          <div className="space-y-1">
            <label className="block font-bold text-neutral-600 uppercase tracking-wide">Nombre de la Prenda</label>
            <input 
              type="text" required
              value={formData.nombre}
              onChange={(e) => setFormData({...formData, nombre: e.target.value})}
              className="w-full bg-[#FBF9F6] border border-[#DED4C6] rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-[#F8B3A8]"
              placeholder="Ej: Camison de seda"
            />
          </div>

          <div className="space-y-2">
            <div className="flex justify-between items-center">
              <label className="font-bold text-neutral-600 uppercase tracking-wide">Categoría</label>
              <button
                type="button"
                onClick={() => setIsCreandoCategoria(!isCreandoCategoria)}
                className="text-[#F8B3A8] font-black uppercase tracking-wider text-[10px]"
              >
                {isCreandoCategoria ? '✕ Cancelar' : '+ Crear Categoría'}
              </button>
            </div>

            {isCreandoCategoria ? (
              <div className="flex gap-2 bg-[#FBF9F6] p-2.5 rounded-xl border border-[#DED4C6]">
                <input 
                  type="text"
                  placeholder="Ej: Abrigos"
                  value={nuevaCategoriaTerm}
                  onChange={(e) => setNuevaCategoriaTerm(e.target.value)}
                  className="w-full bg-white border border-[#DED4C6] rounded-xl px-3 py-2 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={handleGuardarCategoriaExpress}
                  className="bg-neutral-800 text-white font-bold px-4 rounded-xl uppercase tracking-wider"
                >
                  Añadir
                </button>
              </div>
            ) : (
              <select 
                value={formData.categoria}
                onChange={(e) => setFormData({...formData, categoria: e.target.value})}
                className="w-full bg-[#FBF9F6] border border-[#DED4C6] rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-[#F8B3A8]"
              >
                {categoriasForm.map(c => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            )}
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div className="space-y-1">
              <label className="block font-bold text-neutral-600 uppercase tracking-wide">Costo ($)</label>
              <input 
                type="number" step="0.01" required
                value={formData.precio_costo}
                onChange={(e) => setFormData({...formData, precio_costo: e.target.value})}
                className="w-full bg-[#FBF9F6] border border-[#DED4C6] rounded-xl px-2 py-3 text-sm text-center focus:outline-none focus:border-[#F8B3A8]"
                placeholder="0.00"
              />
            </div>

            <div className="space-y-1">
              <label className="block font-bold text-neutral-600 uppercase tracking-wide">Venta ($)</label>
              <input 
                type="number" step="0.01" required
                value={formData.precio}
                onChange={(e) => setFormData({...formData, precio: e.target.value})}
                className="w-full bg-[#FBF9F6] border border-[#DED4C6] rounded-xl px-2 py-3 text-sm text-center focus:outline-none focus:border-[#F8B3A8]"
                placeholder="0.00"
              />
            </div>

            <div className="space-y-1">
              <label className="block font-bold text-neutral-500 uppercase tracking-wide">Ganancia</label>
              <div className={`w-full border rounded-xl px-2 py-3 text-sm text-center font-black ${gananciaCalculada >= 0 ? 'bg-green-50 border-green-200 text-green-700' : 'bg-red-50 border-red-200 text-red-700'}`}>
                ${gananciaCalculada.toFixed(2)}
              </div>
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="block font-bold text-neutral-600 uppercase tracking-wide">
              1. Selecciona Talla para configurar sus colores:
            </label>
            <div className="grid grid-cols-3 gap-2">
              {['XS', 'S', 'M', 'L', 'XL', 'ÚNICA'].map((t) => {
                const tieneConfiguracion = formData.inventarioPorTalla[t] !== undefined;
                return (
                  <button
                    key={t} type="button"
                    onClick={() => setTallaActiva(t)}
                    className={`py-3.5 rounded-xl font-bold border text-center transition-all text-xs ${
                      tallaActiva === t 
                        ? 'bg-[#F8B3A8] border-[#F8B3A8] text-[#1A1A1A] font-black shadow-md ring-1 ring-[#F8B3A8]' 
                        : tieneConfiguracion
                          ? 'bg-neutral-200 border-neutral-400 text-neutral-800 font-bold'
                          : 'bg-[#FBF9F6] border-[#DED4C6] text-neutral-500'
                    }`}
                  >
                    {t} {tieneConfiguracion && '•'}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-3 p-4 bg-[#FBF9F6] rounded-2xl border border-[#DED4C6]">
            <label className="block font-bold text-neutral-700 uppercase tracking-wide">
              2. Colores y Stock de la Talla: <span className="text-[#F8B3A8] font-black text-sm bg-white px-2 py-0.5 rounded-md border border-[#DED4C6]">{tallaActiva}</span>
            </label>
            
            <div className="space-y-2 max-h-44 overflow-y-auto p-1.5 bg-white rounded-xl border border-dashed border-[#DED4C6]">
              {Object.keys(coloresConfiguradosEnTallaActiva).length === 0 ? (
                <span className="text-neutral-400 font-light text-[11px] block text-center py-4">
                  Toca los colores de abajo para asignarlos a la talla {tallaActiva}.
                </span>
              ) : (
                Object.entries(coloresConfiguradosEnTallaActiva).map(([color, cantidad]) => (
                  <div key={color} className="flex justify-between items-center bg-[#FBF9F6] border border-[#DED4C6] px-3 py-2 rounded-xl shadow-sm">
                    <span className="font-bold text-[#1A1A1A]">{color}</span>
                    <div className="flex items-center gap-2">
                      <button 
                        type="button" 
                        onClick={() => handleQuantityColorTalla(color, 'menos')}
                        className="w-8 h-8 rounded-lg bg-white text-neutral-700 border border-[#DED4C6] font-bold flex justify-center items-center text-sm shadow-sm"
                      >
                        -
                      </button>
                      <span className="font-mono font-bold text-sm w-6 text-center">{cantidad}</span>
                      <button 
                        type="button" 
                        onClick={() => handleQuantityColorTalla(color, 'mas')}
                        className="w-8 h-8 rounded-lg bg-white text-neutral-700 border border-[#DED4C6] font-bold flex justify-center items-center text-sm shadow-sm"
                      >
                        +
                      </button>
                      <button type="button" onClick={() => toggleColorParaTallaActiva(color)} className="text-neutral-400 hover:text-red-600 ml-2 p-1 text-sm">✕</button>
                    </div>
                  </div>
                ))
              )}
            </div>

            <div className="flex gap-2">
              <input 
                type="text"
                placeholder={`Buscar o crear color para talla ${tallaActiva}...`}
                value={buscarColorTerm}
                onChange={(e) => setBuscarColorTerm(e.target.value)}
                className="w-full bg-white border border-[#DED4C6] rounded-xl px-4 py-2.5 text-xs focus:outline-none"
              />
              {buscarColorTerm.trim() && !coloresDisponibles.includes(sanitizarTexto(buscarColorTerm)) && (
                <button type="button" onClick={handleAggregateColor} className="bg-neutral-800 text-white text-[10px] px-4 rounded-xl font-bold uppercase shrink-0">
                  + Crear
                </button>
              )}
            </div>

            <div className="max-h-28 overflow-y-auto border border-[#DED4C6] rounded-xl p-2 bg-white grid grid-cols-2 gap-1.5 text-[11px]">
              {coloresFiltrados.map(color => {
                const escogido = coloresConfiguradosEnTallaActiva[color] !== undefined;
                return (
                  <button
                    key={color} type="button" onClick={() => toggleColorParaTallaActiva(color)}
                    className={`p-2.5 rounded-lg text-left transition-all ${escogido ? 'bg-[#F8B3A8]/20 font-bold text-neutral-900 border border-[#F8B3A8]/30' : 'hover:bg-neutral-100 text-neutral-600'}`}
                  >
                    {escogido ? '✓ ' : '+ '}{color}
                  </button>
                );
              })}
            </div>
          </div>

          {Object.keys(formData.inventarioPorTalla).length > 0 && (
            <div className="p-3 bg-neutral-100 rounded-xl border border-neutral-200">
              <span className="font-bold text-neutral-500 uppercase tracking-wider block mb-1 text-[9px]">Resumen Estructurado:</span>
              <div className="space-y-0.5 text-[10px] text-neutral-700 font-mono">
                {Object.entries(formData.inventarioPorTalla).map(([talla, coloresObj]) => (
                  <div key={talla}>
                    <span className="font-bold text-neutral-900">TALLA {talla}:</span> {Object.entries(coloresObj).map(([c, cant]) => `${c} (${cant})`).join(', ')}
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="pt-2 border-t border-[#DED4C6] flex gap-3">
            <button 
              type="button" 
              onClick={() => window.location.href = '/inventario'} 
              className="w-1/3 py-3 bg-neutral-100 text-neutral-700 font-bold uppercase rounded-xl text-center"
            >
              Cancelar
            </button>
            <button 
              type="submit" 
              disabled={submitting} 
              className="w-2/3 py-3 bg-[#F8B3A8] text-[#1A1A1A] font-black uppercase rounded-xl shadow-md text-center"
            >
              {submitting ? 'Guardando...' : (isEditMode ? 'Actualizar Prenda' : 'Guardar en Inventario')}
            </button>
          </div>
        </form>
      </main>
    </div>
  );
}