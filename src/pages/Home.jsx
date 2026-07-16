import { useEffect, useState } from 'react';
import { supabase } from '../supabase/supabaseClient';

export default function Home() {
  const [stats, setStats] = useState({ productos: 0, clientes: 0, ventas: 0 });
  const [userEmail, setUserEmail] = useState('');

  useEffect(() => {
    async function fetchData() {
      // Obtener email del usuario
      const { data: { session } } = await supabase.auth.getSession();
      if (session?.user?.email) {
        setUserEmail(session.user.email);
      }

      // Contadores rápidos
      const [{ count: prodCount }, { count: cliCount }, { count: ventaCount }] = await Promise.all([
        supabase.from('productos').select('*', { count: 'exact', head: true }),
        supabase.from('clientes').select('*', { count: 'exact', head: true }),
        supabase.from('ventas').select('*', { count: 'exact', head: true }).eq('estado', 'COMPLETADA'),
      ]);
      setStats({
        productos: prodCount || 0,
        clientes: cliCount || 0,
        ventas: ventaCount || 0,
      });
    }
    fetchData();
  }, []);

  const modulos = [
    {
      titulo: 'Punto de Venta',
      descripcion: 'Registra ventas rápidamente. Busca clientes, elige prendas y cobra en segundos.',
      icono: '🛍️',
      color: 'from-emerald-50 to-emerald-100 border-emerald-200',
      iconBg: 'bg-emerald-100 text-emerald-600',
      badge: 'POS',
      ruta: '/venta',
    },
    {
      titulo: 'Inventario',
      descripcion: 'Gestiona tu catálogo de prendas, stock por talla y color, precios y ganancias.',
      icono: '👗',
      color: 'from-rose-50 to-rose-100 border-rose-200',
      iconBg: 'bg-rose-100 text-rose-600',
      badge: `${stats.productos} prendas`,
      ruta: '/inventario',
    },
    {
      titulo: 'Clientes',
      descripcion: 'Directorio completo con datos de contacto, ubicación y referencias de envío.',
      icono: '👥',
      color: 'from-sky-50 to-sky-100 border-sky-200',
      iconBg: 'bg-sky-100 text-sky-600',
      badge: `${stats.clientes} registrados`,
      ruta: '/clientes',
    },
    {
      titulo: 'Ajustes',
      descripcion: 'Administra categorías de prendas, paleta de colores y configuración del sistema.',
      icono: '⚙️',
      color: 'from-amber-50 to-amber-100 border-amber-200',
      iconBg: 'bg-amber-100 text-amber-600',
      badge: 'Config',
      ruta: '/ajustes',
    },
  ];

  return (
    <div className="min-h-[calc(100vh-73px)]">
      {/* ===== HERO SECTION ===== */}
      <div className="relative overflow-hidden bg-white border-b border-[#DED4C6]">
        <div className="max-w-5xl mx-auto px-6 py-12 md:py-16 text-center relative z-10">
          <div className="inline-flex items-center justify-center w-16 h-16 md:w-20 md:h-20 bg-[#F8B3A8]/20 rounded-3xl mb-5">
            <span className="text-3xl md:text-4xl">🌸</span>
          </div>
          <h1 className="text-3xl md:text-4xl font-serif text-[#F8B3A8] tracking-widest font-bold mb-3">
            MOLLYTRENDING
          </h1>
          <p className="text-neutral-500 text-sm md:text-base font-light max-w-md mx-auto leading-relaxed">
            Sistema de gestión integral para tu boutique.
            Controla inventario, ventas y clientes desde un solo lugar.
          </p>
          {userEmail && (
            <p className="mt-3 text-[10px] text-neutral-400 font-mono tracking-wide">
              Sesión: {userEmail}
            </p>
          )}
        </div>
        {/* Decorative dots */}
        <div className="absolute top-6 right-10 w-20 h-20 bg-[#F8B3A8]/10 rounded-full blur-xl" />
        <div className="absolute bottom-4 left-8 w-24 h-24 bg-rose-100/30 rounded-full blur-xl" />
      </div>

      {/* ===== MÓDULOS GRID ===== */}
      <div className="max-w-4xl mx-auto px-4 py-8 md:py-12">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 md:gap-5">
          {modulos.map((mod) => (
            <button
              key={mod.titulo}
              onClick={() => window.location.href = mod.ruta}
              className={`group relative bg-gradient-to-br ${mod.color} border rounded-2xl p-5 md:p-6 text-left transition-all duration-300 hover:shadow-lg hover:-translate-y-0.5 active:scale-[0.98]`}
            >
              {/* Badge */}
              <div className="absolute top-4 right-4">
                <span className="text-[9px] font-bold uppercase tracking-wider bg-white/70 backdrop-blur-sm text-neutral-600 px-2.5 py-1 rounded-full border border-white">
                  {mod.badge}
                </span>
              </div>

              {/* Icono */}
              <div className={`w-12 h-12 md:w-14 md:h-14 ${mod.iconBg} rounded-2xl flex items-center justify-center text-xl md:text-2xl mb-4 group-hover:scale-110 transition-transform duration-300`}>
                {mod.icono}
              </div>

              {/* Texto */}
              <h3 className="font-serif text-base md:text-lg font-bold text-[#1A1A1A] mb-1.5 tracking-wide">
                {mod.titulo}
              </h3>
              <p className="text-neutral-500 text-xs md:text-sm leading-relaxed font-light">
                {mod.descripcion}
              </p>

              {/* Flecha hover */}
              <div className="mt-3 flex items-center gap-1 text-[10px] font-bold uppercase tracking-widest text-neutral-400 group-hover:text-[#F8B3A8] transition-colors">
                <span>Abrir</span>
                <span className="group-hover:translate-x-1 transition-transform">→</span>
              </div>
            </button>
          ))}
        </div>

        {/* ===== ACCIÓN RÁPIDA ===== */}
        <div className="mt-6 text-center">
          <button
            onClick={() => window.location.href = '/nuevo-producto'}
            className="inline-flex items-center gap-2 bg-[#F8B3A8] hover:bg-[#F7A69A] text-[#1A1A1A] font-bold py-3.5 px-7 rounded-2xl shadow-md text-sm uppercase tracking-wider transition-all active:scale-95"
          >
            <span className="text-lg">➕</span>
            <span>Agregar Nueva Prenda al Inventario</span>
          </button>
        </div>
      </div>
    </div>
  );
}