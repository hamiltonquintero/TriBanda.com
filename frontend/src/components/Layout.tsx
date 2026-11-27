import { useState, useEffect } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useAuthStore } from '../store/authStore';

export default function Layout({ children }: { children: React.ReactNode }) {
  const { usuario, logout, isAuthenticated } = useAuthStore();
  const navigate = useNavigate();
  const location = useLocation();
  const [menuAbierto, setMenuAbierto] = useState(false);

  useEffect(() => {
    setMenuAbierto(false);
  }, [location.pathname]);

  function handleLogout() {
    setMenuAbierto(false);
    logout();
    navigate('/login');
  }

  function esRutaActiva(path: string) {
    if (path === '/torneos') {
      return location.pathname === '/torneos' || location.pathname.startsWith('/torneos/');
    }
    return location.pathname === path || location.pathname.startsWith(path + '/');
  }

  const enlaces = [
    { to: '/torneos', label: 'Torneos', icon: 'emoji_events', visible: true },
    { to: '/dashboard', label: 'Dashboard', icon: 'dashboard', visible: true },
    { to: '/publico', label: 'Público', icon: 'public', visible: true },
    { to: '/jugadores', label: 'Jugadores', icon: 'group', visible: isAuthenticated() },
    {
      to: '/juez',
      label: 'Panel Juez',
      icon: 'gavel',
      visible: isAuthenticated() && (usuario?.rol === 'juez' || usuario?.rol === 'admin'),
    },
  ].filter((item) => item.visible);

  return (
    <div className="min-h-screen flex flex-col bg-billar">
      {/* Header */}
      <header className="sticky top-0 z-40 bg-black/55 backdrop-blur-md text-white border-b border-white/10">
        <div className="max-w-7xl mx-auto px-4 h-14 sm:h-16 flex items-center justify-between gap-3">
          <Link to="/" className="flex items-center gap-2.5 shrink-0">
            <span className="text-xl sm:text-2xl font-heading font-extrabold tracking-tight text-white drop-shadow">TRIBANDA</span>
            <span className="text-xs text-accent-300 hidden xl:inline font-light">Gestiona · Juega · Compite</span>
            <span className="hidden 2xl:inline-block bg-white/10 text-white/80 text-[11px] px-2.5 py-0.5 rounded-full border border-white/15 ml-1">
              Desarrollado por <strong className="text-emerald-400">Hamilton Quintero</strong>
            </span>
          </Link>

          {/* Navegación Desktop */}
          <nav className="hidden lg:flex items-center gap-1 lg:gap-1.5 text-xs lg:text-sm">
            {enlaces.map((item) => {
              const activo = esRutaActiva(item.to);
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  className={`inline-flex items-center gap-1.5 px-2.5 lg:px-3 py-1.5 rounded-lg transition whitespace-nowrap ${
                    activo
                      ? 'bg-white/15 text-accent-300 border border-white/20 font-semibold shadow-sm'
                      : 'text-white/85 hover:text-white hover:bg-white/10 font-medium'
                  }`}
                >
                  <span className="material-icons text-[15px]">{item.icon}</span>
                  <span>{item.label}</span>
                </Link>
              );
            })}

            {isAuthenticated() ? (
              <div className="flex items-center gap-2 ml-2 pl-2.5 border-l border-white/15">
                <span className="text-white/75 text-xs max-w-[110px] lg:max-w-[160px] truncate" title={`${usuario?.nombre} (${usuario?.rol})`}>
                  {usuario?.nombre} <span className="hidden lg:inline text-white/50">({usuario?.rol})</span>
                </span>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="px-2.5 py-1 rounded-lg bg-white/10 hover:bg-red-500/25 hover:text-red-200 text-white/85 text-xs font-medium transition whitespace-nowrap"
                >
                  Salir
                </button>
              </div>
            ) : (
              <Link to="/login" className="badge-amber text-xs ml-2">Ingresar</Link>
            )}
          </nav>

          {/* Controles Móvil y Tablet */}
          <div className="flex lg:hidden items-center gap-2">
            {!isAuthenticated() && (
              <Link to="/login" className="badge-amber text-xs">Ingresar</Link>
            )}
            <button
              type="button"
              onClick={() => setMenuAbierto((prev) => !prev)}
              aria-label={menuAbierto ? 'Cerrar menú' : 'Abrir menú'}
              aria-expanded={menuAbierto}
              className="w-10 h-10 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 flex items-center justify-center text-white transition"
            >
              <span className="material-icons">{menuAbierto ? 'close' : 'menu'}</span>
            </button>
          </div>
        </div>

        {/* Menú desplegable Móvil y Tablet */}
        {menuAbierto && (
          <div className="lg:hidden border-t border-white/10 bg-[#0d2e16]/95 backdrop-blur-md px-4 py-3 space-y-1.5 shadow-xl">
            {enlaces.map((item) => {
              const activo = esRutaActiva(item.to);
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  className={`flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm transition ${
                    activo
                      ? 'bg-white/15 text-accent-300 font-bold border border-white/15'
                      : 'text-white/90 hover:bg-white/10 font-medium'
                  }`}
                >
                  <span className="material-icons text-[18px]">{item.icon}</span>
                  <span>{item.label}</span>
                </Link>
              );
            })}

            {isAuthenticated() && (
              <div className="pt-2 mt-2 border-t border-white/10 flex items-center justify-between gap-3 px-3.5 py-2 rounded-xl bg-white/5">
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-white truncate">{usuario?.nombre}</p>
                  <p className="text-[11px] text-emerald-200/75 capitalize">{usuario?.rol}</p>
                </div>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-red-500/20 hover:bg-red-500/35 text-red-100 border border-red-400/30 text-xs font-semibold transition shrink-0"
                >
                  <span className="material-icons text-[15px]">logout</span>
                  <span>Salir</span>
                </button>
              </div>
            )}
          </div>
        )}
      </header>

      {/* Contenido con fondo semi-transparente */}
      <main className="flex-1 max-w-7xl mx-auto w-full px-4 py-6">
        {children}
      </main>

      {/* Footer */}
      <footer className="bg-black/60 backdrop-blur-sm py-4 border-t border-white/10 text-xs">
        <div className="max-w-7xl mx-auto px-4 flex flex-col sm:flex-row items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="font-heading font-extrabold text-white text-sm tracking-wider">TRIBANDA</span>
            <span className="text-white/40">•</span>
            <span className="text-accent-300 font-medium text-xs">Software Oficial de Billar a Tres Bandas</span>
          </div>
          <div className="flex items-center gap-1.5 text-xs text-white/90 bg-white/5 border border-white/10 px-3 py-1 rounded-full shadow-inner">
            <span className="text-accent-400">⚡</span>
            <span>Creado y Desarrollado por</span>
            <strong className="text-emerald-400 font-bold tracking-wide">Hamilton Quintero</strong>
          </div>
        </div>
      </footer>
    </div>
  );
}

