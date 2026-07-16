import { useState } from 'react';
import { NavLink } from 'react-router-dom';
import { supabase } from '../supabase/supabaseClient';

export default function Layout({ children }) {
  const [showLogoutModal, setShowLogoutModal] = useState(false);

  const handleLogout = async () => {
    await supabase.auth.signOut();
    window.location.replace('/login');
  };

  const navItems = [
    { to: '/', label: 'Inicio', icon: '🏠', end: true },
    { to: '/inventario', label: 'Prod.', icon: '👗' },
    { to: '/venta', label: 'Vender', icon: '🛍️' },
    { to: '/historial-ventas', label: 'Hist.', icon: '📋' },
    { to: '/reportes', label: 'Report.', icon: '📊' },
    { to: '/clientes', label: 'Client.', icon: '👥' },
    { to: '/ajustes', label: 'Ajustes', icon: '⚙️' },
  ];

  return (
    <div className="min-h-screen bg-[#F0EAE1] text-[#1A1A1A] font-sans flex flex-col">
      {/* ===== HEADER ESCRITORIO (md+) ===== */}
      <header className="hidden md:flex bg-white border-b border-[#DED4C6] sticky top-0 z-30 px-6 py-0 shadow-sm items-center justify-between">
        <NavLink to="/" className="flex items-center gap-2 shrink-0">
          <span className="text-xl font-serif text-[#F8B3A8] tracking-widest font-bold">MOLLYTRENDING</span>
        </NavLink>

        <nav className="flex items-center gap-1">
          {navItems.map(({ to, label, icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) =>
                `flex items-center gap-1.5 px-4 py-3 rounded-xl text-xs font-bold uppercase tracking-wider transition-all ${
                  isActive
                    ? 'bg-[#F8B3A8]/10 text-[#F8B3A8]'
                    : 'text-neutral-500 hover:text-neutral-800 hover:bg-neutral-50'
                }`
              }
            >
              <span className="text-sm">{icon}</span>
              <span>{label}</span>
            </NavLink>
          ))}
        </nav>

        <div className="flex items-center gap-2">
          <button
            onClick={() => window.location.href = '/nuevo-producto'}
            className="bg-[#F8B3A8] hover:bg-[#F7A69A] text-[#1A1A1A] font-bold py-2.5 px-4 rounded-xl text-xs uppercase tracking-wider transition-all shadow-sm flex items-center gap-1.5"
          >
            <span className="text-sm">➕</span>
            <span>Nueva Prenda</span>
          </button>
          <button
            onClick={() => setShowLogoutModal(true)}
            className="bg-neutral-100 hover:bg-neutral-200 text-neutral-600 font-bold py-2.5 px-3.5 rounded-xl text-xs uppercase tracking-wider transition-all flex items-center gap-1.5"
          >
            <span className="text-sm">🚪</span>
            <span>Salir</span>
          </button>
        </div>
      </header>

      {/* ===== CONTENIDO PRINCIPAL ===== */}
      <main className="flex-1 pb-20 md:pb-0">
        {children}
      </main>

      {/* ===== BARRA INFERIOR MÓVIL ===== */}
      <nav className="md:hidden fixed bottom-0 inset-x-0 bg-white border-t border-[#DED4C6] z-40 shadow-[0_-4px_20px_rgba(0,0,0,0.05)]">
        <div className="flex items-center justify-around px-1 py-1">
          {navItems.map(({ to, label, icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) =>
                `flex flex-col items-center gap-0.5 px-1 py-1.5 rounded-xl shrink-0 transition-all ${
                  isActive
                    ? 'text-[#F8B3A8] bg-[#F8B3A8]/10'
                    : 'text-neutral-400 hover:text-neutral-600'
                }`
              }
            >
              <span className="text-xl leading-none">{icon}</span>
              <span className="text-[9px] font-bold uppercase tracking-wider leading-none whitespace-nowrap">{label}</span>
            </NavLink>
          ))}

          <button
            onClick={() => setShowLogoutModal(true)}
            className="flex flex-col items-center gap-0.5 px-1 py-1.5 rounded-xl shrink-0 text-neutral-400 hover:text-neutral-600 transition-all"
          >
            <span className="text-xl leading-none">🚪</span>
            <span className="text-[9px] font-bold uppercase tracking-wider leading-none whitespace-nowrap">Salir</span>
          </button>
        </div>
      </nav>

      {/* ===== MODAL CONFIRMACIÓN DE SALIDA ===== */}
      {showLogoutModal && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex justify-center items-center z-50 p-4">
          <div className="bg-white rounded-2xl p-6 max-w-sm w-full border border-[#DED4C6] shadow-2xl space-y-5 text-xs animate-in fade-in zoom-in">
            {/* Icono */}
            <div className="flex justify-center">
              <div className="w-16 h-16 bg-rose-50 rounded-full flex items-center justify-center text-3xl">
                🚪
              </div>
            </div>
            
            {/* Texto */}
            <div className="text-center space-y-2">
              <h3 className="font-serif text-base font-bold text-neutral-900 uppercase tracking-wide">
                Cerrar Sesión
              </h3>
              <p className="text-neutral-500 font-light leading-relaxed text-sm">
                ¿Estás segura de que deseas salir de <span className="font-bold text-[#F8B3A8]">MOLLYTRENDING</span>?
              </p>
            </div>
            
            {/* Botones */}
            <div className="flex gap-3 pt-1">
              <button
                type="button"
                onClick={() => setShowLogoutModal(false)}
                className="flex-1 py-3 bg-neutral-100 hover:bg-neutral-200 text-neutral-700 font-bold uppercase rounded-xl text-xs tracking-wider transition-colors"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleLogout}
                className="flex-1 py-3 bg-rose-500 hover:bg-rose-600 text-white font-bold uppercase rounded-xl text-xs tracking-wider shadow-md transition-colors flex items-center justify-center gap-1.5"
              >
                <span>🚪</span>
                <span>Salir</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
