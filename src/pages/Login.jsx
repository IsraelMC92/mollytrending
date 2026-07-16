import { useState, useEffect } from 'react';
import { supabase } from '../supabase/supabaseClient';
import { useNavigate } from 'react-router-dom';

export default function Login() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [loading, setLoading] = useState(false);
  const [checkingAuth, setCheckingAuth] = useState(true); // Bloqueo visual mientras verifica
  const navigate = useNavigate();

  // EFECTO 360°: Si ya está logueado, lo rebota directo al inventario
  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (session) {
        navigate('/', { replace: true });
      } else {
        setCheckingAuth(false);
      }
    });
  }, [navigate]);

  const handleLogin = async (e) => {
    e.preventDefault();
    setLoading(true);
    setErrorMsg('');

    const { error } = await supabase.auth.signInWithPassword({ email, password });

    if (error) {
      setErrorMsg('Credenciales incorrectas. Verifica tu usuario o contraseña.');
      setLoading(false);
    } else {
      navigate('/');
    }
  };

  // Mientras el sistema piensa si hay una sesión abierta, mostramos fondo limpio
  if (checkingAuth) {
    return (
      <div className="min-h-screen bg-[#F0EAE1] flex justify-center items-center">
        <p className="text-neutral-500 font-serif tracking-widest animate-pulse">VERIFICANDO SESIÓN...</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F0EAE1] flex flex-col justify-center items-center p-4">
      <div className="w-full max-w-md bg-white rounded-2xl shadow-xl p-8 border border-[#DED4C6]">
        
        <div className="text-center mb-8">
          <h1 className="text-3xl font-serif text-[#F8B3A8] tracking-widest">MOLLYTRENDING</h1>
          <p className="text-neutral-500 text-sm mt-2 font-light">Inicia sesión para gestionar el sistema</p>
        </div>

        {errorMsg && (
          <div className="mb-4 p-3 bg-red-100 border border-red-400 text-red-800 text-sm rounded-lg text-center font-medium">
            {errorMsg}
          </div>
        )}

        <form onSubmit={handleLogin} className="space-y-5">
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-neutral-600 mb-2">Correo Electrónico</label>
            <input 
              type="email" 
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full bg-[#FBF9F6] border border-[#DED4C6] rounded-xl px-4 py-3 text-[#1A1A1A] placeholder:text-neutral-300 focus:outline-none focus:border-[#F8B3A8] transition-colors"
              placeholder="usuario@mollytrending.com"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-neutral-600 mb-2">Contraseña</label>
            <div className="relative">
              <input 
                type={showPassword ? 'text' : 'password'} 
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full bg-[#FBF9F6] border border-[#DED4C6] rounded-xl pl-4 pr-12 py-3 text-[#1A1A1A] placeholder:text-neutral-300 focus:outline-none focus:border-[#F8B3A8] transition-colors"
                placeholder="••••••••"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-4 top-1/2 -translate-y-1/2 text-neutral-400 hover:text-[#F8B3A8] focus:outline-none text-sm font-medium transition-colors"
              >
                {showPassword ? 'Ocultar' : 'Mostrar'}
              </button>
            </div>
          </div>

          <button 
            type="submit" 
            disabled={loading}
            className="w-full bg-[#F8B3A8] hover:bg-[#F7A69A] disabled:bg-neutral-300 text-[#1A1A1A] font-bold py-3 px-4 rounded-xl shadow-md transition-all transform active:scale-95 mt-4"
          >
            {loading ? 'Ingresando...' : 'Entrar al Sistema'}
          </button>
        </form>
      </div>
    </div>
  );
}