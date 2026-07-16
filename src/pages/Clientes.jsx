import { useEffect, useState, useMemo } from 'react';
import { supabase } from '../supabase/supabaseClient';
import UBIGEO from '../data/ubigeo';

export default function Clientes() {
  const [clientes, setClientes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  
  // Control de Vistas: 'lista', 'crear', 'editar'
  const [vista, setVista] = useState('lista'); 
  const [submitting, setSubmitting] = useState(false);
  const [modalSuccess, setModalSuccess] = useState({ open: false, mensaje: '' });
  const [modalEliminar, setModalEliminar] = useState({ open: false, cliente: null });
  const [deleting, setDeleting] = useState(false);
  
  // Estados del formulario unificado
  const [formData, setFormData] = useState({
    id: null, nombres: '', apellidos: '', telefono: '', correo: '', dni_ce: '',
    departamento: 'LIMA', provincia: 'LIMA', distrito: 'LIMA', direccion: '', referencia: ''
  });

  // Lista ordenada de departamentos (cacheado)
  const departamentos = useMemo(() => Object.keys(UBIGEO).sort(), []);

  // Mapas cacheados de provincias y distritos según selección
  const provinciasPorDepartamento = useMemo(() => {
    const deps = Object.keys(UBIGEO[formData.departamento] || {});
    return deps.sort();
  }, [formData.departamento]);

  const distritosPorProvincia = useMemo(() => {
    const dists = UBIGEO[formData.departamento]?.[formData.provincia] || [];
    return dists.sort();
  }, [formData.departamento, formData.provincia]);

  async function cargarClientes() {
    try {
      setLoading(true);
      const { data, error } = await supabase.from('clientes').select('*').order('nombres', { ascending: true });
      if (error) throw error;
      setClientes(data || []);
    } catch (error) {
      console.error('Error:', error.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    cargarClientes();
  }, []);

  const sanitizarTexto = (texto) => {
    if (!texto) return '';
    return texto.trim().toUpperCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/\s+/g, ' ');
  };

  const validarCorreo = (email) => {
    const regex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return regex.test(email);
  };

  const handleDepartamentoChange = (dep) => {
    const provincias = Object.keys(UBIGEO[dep] || {});
    const primeraProv = provincias[0] || '';
    const distritos = UBIGEO[dep]?.[primeraProv] || [];
    setFormData(prev => ({ ...prev, departamento: dep, provincia: primeraProv, distrito: distritos[0] || '' }));
  };

  const handleProvinciaChange = (prov) => {
    const distritos = UBIGEO[formData.departamento]?.[prov] || [];
    setFormData(prev => ({ ...prev, provincia: prov, distrito: distritos[0] || '' }));
  };

  const abrirFormularioNuevo = () => {
    setFormData({
      id: null, nombres: '', apellidos: '', telefono: '', correo: '', dni_ce: '',
      departamento: 'LIMA', provincia: 'LIMA', distrito: 'LIMA', direccion: '', referencia: ''
    });
    setVista('crear');
  };

  const abrirFormularioEdicion = (cliente) => {
    setFormData({ ...cliente });
    setVista('editar');
  };

  const confirmarEliminar = (cliente) => {
    setModalEliminar({ open: true, cliente });
  };

  const ejecutarEliminacion = async () => {
    if (!modalEliminar.cliente) return;
    setDeleting(true);
    try {
      const { error } = await supabase
        .from('clientes')
        .delete()
        .eq('id', modalEliminar.cliente.id);
      if (error) throw error;
      setClientes(prev => prev.filter(c => c.id !== modalEliminar.cliente.id));
      setModalEliminar({ open: false, cliente: null });
      setModalSuccess({ open: true, mensaje: 'Cliente eliminado correctamente.' });
    } catch (error) {
      alert('Error al eliminar el cliente: ' + error.message);
    } finally {
      setDeleting(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const telLimpio = formData.telefono.trim().replace(/\s+/g, '');
    const correoLimpio = formData.correo.trim().toLowerCase();
    const dniLimpio = formData.dni_ce.trim();

    if (!validarCorreo(correoLimpio)) {
      alert('¡Error! Formato de correo inválido (ej: usuario@correo.com).');
      return;
    }

    if (dniLimpio.length < 8) {
      alert('¡Error! El documento DNI/C.E. debe tener como mínimo 8 dígitos.');
      return;
    }

    // Si es nuevo cliente, validar que el teléfono no exista
    if (vista === 'crear' && clientes.some(c => c.telefono === telLimpio)) {
      alert('¡Error! Ya existe un cliente registrado con este celular.');
      return;
    }

    setSubmitting(true);
    const datosGuardar = {
      nombres: sanitizarTexto(formData.nombres),
      apellidos: sanitizarTexto(formData.apellidos),
      telefono: telLimpio,
      correo: correoLimpio,
      dni_ce: dniLimpio,
      departamento: formData.departamento,
      provincia: formData.provincia,
      distrito: formData.distrito,
      direccion: sanitizarTexto(formData.direccion),
      referencia: sanitizarTexto(formData.referencia)
    };

    try {
      if (vista === 'crear') {
        const { error } = await supabase.from('clientes').insert([datosGuardar]);
        if (error) throw error;
        setModalSuccess({ open: true, mensaje: 'Cliente registrado exitosamente.' });
      } else {
        const { error } = await supabase.from('clientes').update(datosGuardar).eq('id', formData.id);
        if (error) throw error;
        setModalSuccess({ open: true, mensaje: 'Ficha del cliente actualizada correctamente.' });
      }
      
      await cargarClientes();
      setVista('lista');
    } catch (error) {
      alert('Error en base de datos: ' + error.message);
    } finally {
      setSubmitting(false);
    }
  };

  const clientesFiltrados = clientes.filter(c => {
    const busqueda = searchTerm.toLowerCase();
    return (
      (c.nombres || '').toLowerCase().includes(busqueda) ||
      (c.apellidos || '').toLowerCase().includes(busqueda) ||
      (c.telefono || '').includes(busqueda) ||
      (c.dni_ce || '').includes(busqueda)
    );
  });

  if (loading) {
    return (
      <div className="min-h-screen bg-[#F0EAE1] flex justify-center items-center">
        <p className="text-neutral-500 font-serif tracking-widest animate-pulse text-sm">CARGANDO DIRECTORIO...</p>
      </div>
    );
  }

  // ==========================================
  // RENDER DE LA VISTA DE FORMULARIO (AMPLIO Y LIMPIO)
  // ==========================================
  if (vista === 'crear' || vista === 'editar') {
    return (
      <div className="min-h-screen bg-[#F0EAE1] text-[#1A1A1A] font-sans pb-12">
        <header className="bg-white border-b border-[#DED4C6] sticky top-0 z-10 px-4 py-4 md:px-8 flex justify-between items-center shadow-sm">
          <div className="flex items-center gap-2">
            <button type="button" onClick={() => setVista('lista')} className="text-neutral-400 hover:text-neutral-700 text-lg pr-2">←</button>
            <h1 className="text-base md:text-lg font-serif font-bold tracking-wider uppercase">
              {vista === 'crear' ? 'NUEVO CLIENTE' : 'EDITAR CLIENTE'}
            </h1>
          </div>
        </header>

        <main className="max-w-2xl mx-auto px-4 pt-4 md:pt-6">
          <form onSubmit={handleSubmit} className="bg-white p-5 md:p-8 rounded-2xl border border-[#DED4C6] shadow-sm space-y-5 text-xs">
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1">
                <label className="block font-bold text-neutral-600 uppercase tracking-wide">Nombres *</label>
                <input type="text" required value={formData.nombres} onChange={(e) => setFormData({...formData, nombres: e.target.value})} className="w-full bg-[#FBF9F6] border border-[#DED4C6] rounded-xl px-4 py-3 text-sm uppercase focus:outline-none focus:border-[#F8B3A8]" placeholder="EJ. ANA LUCIA" />
              </div>
              <div className="space-y-1">
                <label className="block font-bold text-neutral-600 uppercase tracking-wide">Apellidos *</label>
                <input type="text" required value={formData.apellidos} onChange={(e) => setFormData({...formData, apellidos: e.target.value})} className="w-full bg-[#FBF9F6] border border-[#DED4C6] rounded-xl px-4 py-3 text-sm uppercase focus:outline-none focus:border-[#F8B3A8]" placeholder="EJ. PALACIOS" />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1">
                <label className="block font-bold text-neutral-600 uppercase tracking-wide">Celular / WhatsApp *</label>
                <input type="tel" required placeholder="EJ. 963258741" value={formData.telefono} onChange={(e) => setFormData({...formData, telefono: e.target.value})} className="w-full bg-[#FBF9F6] border border-[#DED4C6] rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-[#F8B3A8]" />
              </div>
              <div className="space-y-1">
                <label className="block font-bold text-neutral-600 uppercase tracking-wide">DNI / C.E. *</label>
                <input type="text" required placeholder="EJ. 75641239" value={formData.dni_ce} onChange={(e) => setFormData({...formData, dni_ce: e.target.value})} className="w-full bg-[#FBF9F6] border border-[#DED4C6] rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-[#F8B3A8]" />
              </div>
            </div>

            <div className="space-y-1">
              <label className="block font-bold text-neutral-600 uppercase tracking-wide">Correo Electrónico *</label>
              <input type="text" required placeholder="EJ. CLIENTE@CORREO.PE" value={formData.correo} onChange={(e) => setFormData({...formData, correo: e.target.value})} className="w-full bg-[#FBF9F6] border border-[#DED4C6] rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-[#F8B3A8]" />
            </div>

            {/* BLOQUE UBIGEO */}
            <div className="space-y-3 bg-[#FBF9F6] p-4 rounded-xl border border-[#DED4C6]">
              <h3 className="font-bold text-neutral-700 uppercase tracking-wide text-xs mb-2">Destino Geográfico Oficial (INEI)</h3>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <div className="space-y-1">
                  <label className="block text-[10px] font-bold text-neutral-500 uppercase">Departamento *</label>
                  <select required value={formData.departamento} onChange={(e) => handleDepartamentoChange(e.target.value)} className="w-full bg-white border border-[#DED4C6] rounded-xl px-3 py-2.5 text-xs font-bold uppercase focus:outline-none focus:border-[#F8B3A8]">
                    <option value="">Seleccione...</option>
                    {departamentos.map(dep => <option key={dep} value={dep}>{dep}</option>)}
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="block text-[10px] font-bold text-neutral-500 uppercase">Provincia *</label>
                  <select required value={formData.provincia} onChange={(e) => handleProvinciaChange(e.target.value)} className="w-full bg-white border border-[#DED4C6] rounded-xl px-3 py-2.5 text-xs font-bold uppercase focus:outline-none focus:border-[#F8B3A8]">
                    {provinciasPorDepartamento.map(prov => <option key={prov} value={prov}>{prov}</option>)}
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="block text-[10px] font-bold text-neutral-500 uppercase">Distrito *</label>
                  <select required value={formData.distrito} onChange={(e) => setFormData({...formData, distrito: e.target.value})} className="w-full bg-white border border-[#DED4C6] rounded-xl px-3 py-2.5 text-xs font-bold uppercase focus:outline-none focus:border-[#F8B3A8]">
                    {distritosPorProvincia.map(dist => <option key={dist} value={dist}>{dist}</option>)}
                  </select>
                </div>
              </div>
            </div>

            <div className="space-y-1">
              <label className="block font-bold text-neutral-600 uppercase tracking-wide">Dirección Exacta (Agencia / Casa) *</label>
              <input type="text" required placeholder="EJ. CALLE LAS FLORES 123 URBANIZACION LOS PINOS" value={formData.direccion} onChange={(e) => setFormData({...formData, direccion: e.target.value})} className="w-full bg-[#FBF9F6] border border-[#DED4C6] rounded-xl px-4 py-3 text-sm uppercase focus:outline-none focus:border-[#F8B3A8]" />
            </div>

            <div className="space-y-1">
              <label className="block font-bold text-neutral-600 uppercase tracking-wide">Referencia Obligatoria *</label>
              <input type="text" required placeholder="EJ. AL COSTADO DEL GRIFO PRIMAX O PORTON BLANCO" value={formData.referencia} onChange={(e) => setFormData({...formData, referencia: e.target.value})} className="w-full bg-[#FBF9F6] border border-[#DED4C6] rounded-xl px-4 py-3 text-sm uppercase focus:outline-none focus:border-[#F8B3A8]" />
            </div>

            <div className="pt-2 border-t border-[#DED4C6] flex gap-3">
              <button type="button" onClick={() => setVista('lista')} className="w-1/3 py-3 bg-neutral-100 text-neutral-700 font-bold uppercase rounded-xl text-center">
                Cancelar
              </button>
              <button type="submit" disabled={submitting} className="w-2/3 py-3 bg-[#F8B3A8] text-[#1A1A1A] font-black uppercase rounded-xl shadow-md text-center disabled:opacity-50">
                {submitting ? 'Guardando...' : (vista === 'crear' ? 'Registrar Cliente' : 'Actualizar Cliente')}
              </button>
            </div>
          </form>
        </main>
      </div>
    );
  }

  // ==========================================
  // RENDER DE LA VISTA DE LISTA (COMO INVENTARIO)
  // ==========================================
  return (
    <div className="min-h-screen bg-[#F0EAE1] text-[#1A1A1A] font-sans pb-24 md:pb-12">
      
      {/* HEADER DE SECCIÓN */}
      <div className="bg-white border-b border-[#DED4C6] px-4 py-4 md:px-8 shadow-sm flex justify-between items-center">
        <div>
          <h1 className="text-lg md:text-xl font-serif font-bold tracking-wider uppercase flex items-center gap-2">
            <span className="text-2xl">👥</span> Directorio de Clientes
          </h1>
          <p className="text-xs text-neutral-500 font-light mt-0.5">{clientes.length} clientes registrados</p>
        </div>
        <button 
          onClick={abrirFormularioNuevo}
          className="bg-[#F8B3A8] hover:bg-[#F7A69A] text-[#1A1A1A] font-bold py-2 px-4 rounded-xl text-xs tracking-wider uppercase shadow-sm transition-all"
        >
          + Añadir Cliente
        </button>
      </div>

      <main className="max-w-7xl mx-auto px-4 pt-4 md:pt-6 md:px-8 space-y-4 md:space-y-6">
        
        {/* BUSCADOR */}
        <div className="bg-white p-4 rounded-2xl border border-[#DED4C6] shadow-sm flex flex-col md:flex-row justify-between md:items-center gap-4">
          <div className="w-full md:max-w-md">
            <input 
              type="text"
              placeholder="Buscar por DNI, Nombres, Celular o Correo..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full bg-[#FBF9F6] border border-[#DED4C6] rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:border-[#F8B3A8]"
            />
          </div>
          <div className="text-neutral-500 font-bold text-xs bg-neutral-100 px-4 py-2 rounded-xl text-center">
            TOTAL: {clientesFiltrados.length} REGISTROS
          </div>
        </div>

        {clientesFiltrados.length === 0 ? (
          <div className="bg-white p-12 rounded-2xl border border-[#DED4C6] shadow-sm text-center">
            <p className="text-neutral-400 font-light text-sm">No se encontraron clientes registrados en la base de datos.</p>
          </div>
        ) : (
          <>
            {/* VISTA MÓVIL (TARJETAS) */}
            <div className="grid grid-cols-1 gap-3 md:hidden">
              {clientesFiltrados.map((c) => (
                <div key={c.id} className="bg-white p-4 rounded-2xl border border-[#DED4C6] shadow-sm space-y-3">
                  <div className="flex justify-between items-start">
                    <div>
                      <span className="text-[10px] font-mono font-bold bg-neutral-100 text-neutral-500 px-2 py-0.5 rounded-md">DNI: {c.dni_ce}</span>
                      <h4 className="text-sm font-bold text-[#1A1A1A] mt-1">{c.nombres} {c.apellidos}</h4>
                    </div>
                  </div>

                  <div className="text-xs text-neutral-600 space-y-1.5 bg-[#FBF9F6] p-3 rounded-xl border border-neutral-100">
                    <div><span className="font-bold text-neutral-800">📱 Celular:</span> {c.telefono}</div>
                    <div className="truncate"><span className="font-bold text-neutral-800">✉️ Correo:</span> {c.correo}</div>
                    <div><span className="font-bold text-neutral-800">📍 Envío:</span> {c.distrito}, {c.provincia} - {c.departamento}</div>
                  </div>

                  <div className="flex justify-between items-center pt-2 border-t border-neutral-100 text-xs gap-1.5">
                    <a href={`https://wa.me/51${c.telefono}`} target="_blank" rel="noreferrer" className="text-green-600 bg-green-50 hover:bg-green-100 px-2.5 py-1.5 rounded-lg font-bold transition-colors shrink-0">
                      WhatsApp
                    </a>
                    <button onClick={() => abrirFormularioEdicion(c)} className="text-neutral-600 bg-neutral-100 hover:bg-neutral-200 px-2.5 py-1.5 rounded-lg font-bold transition-colors shrink-0">
                      Editar
                    </button>
                    <button onClick={() => confirmarEliminar(c)} className="text-red-500 bg-red-50 hover:bg-red-100 px-2.5 py-1.5 rounded-lg font-bold transition-colors shrink-0">
                      🗑️
                    </button>
                  </div>
                </div>
              ))}
            </div>

            {/* VISTA PC (TABLA CORPORATIVA AMPLIADA) */}
            <div className="hidden md:block bg-white rounded-2xl border border-[#DED4C6] shadow-sm overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-[#FBF9F6] border-b border-[#DED4C6] text-neutral-500 text-xs font-semibold uppercase tracking-wider">
                      <th className="p-4 lg:p-5">DNI / C.E.</th>
                      <th className="p-4 lg:p-5">Nombres y Apellidos</th>
                      <th className="p-4 lg:p-5">Contacto</th>
                      <th className="p-4 lg:p-5">Ubicación (Ubigeo)</th>
                      <th className="p-4 lg:p-5">Dirección y Referencia</th>
                      <th className="p-4 lg:p-5 text-center">Acciones</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#DED4C6] text-sm">
                    {clientesFiltrados.map((c) => (
                      <tr key={c.id} className="hover:bg-neutral-50/50 transition-colors">
                        <td className="p-4 lg:p-5 font-mono font-bold text-neutral-500">{c.dni_ce}</td>
                        <td className="p-4 lg:p-5 font-bold text-[#1A1A1A] tracking-wide">{c.nombres} {c.apellidos}</td>
                        <td className="p-4 lg:p-5">
                          <span className="block font-bold">{c.telefono}</span>
                          <span className="text-xs text-neutral-500">{c.correo}</span>
                        </td>
                        <td className="p-4 lg:p-5">
                          <span className="px-2.5 py-1 bg-neutral-100 text-neutral-700 rounded-lg text-xs font-semibold uppercase tracking-wider block w-max mb-1">
                            {c.departamento}
                          </span>
                          <span className="text-xs text-neutral-600">{c.distrito}, {c.provincia}</span>
                        </td>
                        <td className="p-4 lg:p-5 text-xs text-neutral-600 max-w-xs truncate" title={`${c.direccion} | Ref: ${c.referencia}`}>
                          <span className="block font-bold text-neutral-800 truncate">{c.direccion}</span>
                          Ref: {c.referencia}
                        </td>
                        <td className="p-4 lg:p-5 text-center space-x-1.5">
                          <a href={`https://wa.me/51${c.telefono}`} target="_blank" rel="noreferrer" className="inline-block text-green-600 bg-green-50 hover:bg-green-100 px-3 py-1.5 rounded-xl font-bold text-xs transition-colors">
                            WhatsApp
                          </a>
                          <button onClick={() => abrirFormularioEdicion(c)} className="text-neutral-600 bg-neutral-100 hover:bg-neutral-200 px-3 py-1.5 rounded-xl font-bold text-xs transition-colors">
                            Editar
                          </button>
                          <button onClick={() => confirmarEliminar(c)} className="text-red-500 bg-red-50 hover:bg-red-100 px-3 py-1.5 rounded-xl font-bold text-xs transition-colors">
                            🗑️ Eliminar
                          </button>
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

      {/* MODAL CONFIRMACIÓN ELIMINAR CLIENTE */}
      {modalEliminar.open && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex justify-center items-center z-50 p-4">
          <div className="bg-white rounded-2xl p-6 max-w-sm w-full border border-[#DED4C6] shadow-2xl text-center space-y-4">
            <div className="w-14 h-14 bg-red-50 text-red-500 rounded-full flex items-center justify-center text-2xl font-bold mx-auto border border-red-200">🗑️</div>
            <h3 className="font-serif text-sm font-bold text-neutral-950 uppercase tracking-wide">¿Eliminar Cliente?</h3>
            <div className="bg-[#FBF9F6] rounded-xl border border-[#DED4C6] p-4 text-left space-y-2 text-xs">
              <p><span className="font-bold text-neutral-600">Nombre:</span> {modalEliminar.cliente?.nombres} {modalEliminar.cliente?.apellidos}</p>
              <p><span className="font-bold text-neutral-600">Teléfono:</span> {modalEliminar.cliente?.telefono}</p>
              <p><span className="font-bold text-neutral-600">DNI/C.E.:</span> {modalEliminar.cliente?.dni_ce}</p>
            </div>
            <p className="text-neutral-500 font-light leading-relaxed text-xs">
              Esta acción eliminará permanentemente al cliente del directorio. <strong className="text-red-500">No se puede deshacer.</strong>
            </p>
            <div className="flex gap-3 pt-2">
              <button
                type="button"
                onClick={() => setModalEliminar({ open: false, cliente: null })}
                disabled={deleting}
                className="w-1/2 py-3 bg-neutral-100 text-neutral-700 font-bold uppercase rounded-xl text-xs tracking-wider"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={ejecutarEliminacion}
                disabled={deleting}
                className="w-1/2 py-3 bg-red-500 hover:bg-red-600 text-white font-black uppercase rounded-xl shadow-md text-xs tracking-wider disabled:opacity-50"
              >
                {deleting ? 'Eliminando...' : 'Sí, Eliminar'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL ELEGANTE DE ÉXITO */}
      {modalSuccess.open && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-sm flex justify-center items-center z-50 p-4">
          <div className="bg-white rounded-2xl p-6 max-w-sm w-full border border-[#DED4C6] shadow-2xl text-center space-y-4">
            <div className="w-12 h-12 bg-green-50 text-green-600 rounded-full flex items-center justify-center text-xl font-bold mx-auto border border-green-200">✓</div>
            <h3 className="font-serif text-sm font-bold text-neutral-950 uppercase tracking-wide">¡Éxito!</h3>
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