import { useEffect, useState } from 'react';
import { Navigate } from 'react-router-dom';
import { supabase } from '../supabase/supabaseClient';

export default function ProtectedRoute({ children }) {
  const [loading, setLoading] = useState(true);
  const [session, setSession] = useState(null);

  useEffect(() => {
    // 1. Verificar si hay una sesión activa al cargar
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
      setLoading(false);
    });

    // 2. Escuchar cambios por si el usuario cierra sesión
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session);
    });

    return () => subscription.unsubscribe();
  }, []);

  // Mientras verifica con Supabase, mostramos una pantalla de carga elegante
  if (loading) {
    return (
      <div className="min-h-screen bg-[#F0EAE1] flex justify-center items-center">
        <p className="text-neutral-500 font-serif tracking-widest animate-pulse">CARGANDO SISTEMA...</p>
      </div>
    );
  }

  // Si no hay usuario, lo saca a patadas al login
  if (!session) {
    return <Navigate to="/login" replace />;
  }

  // Si todo está correcto, lo deja ver la página
  return children;
}