import { Torneo } from '../../types';

function formatFechaRango(inicio?: string, fin?: string): string {
  if (!inicio && !fin) return '';
  const fmt = (iso?: string) => {
    if (!iso) return '';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '';
    return d.toLocaleDateString('es-CO', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      timeZone: 'UTC',
    });
  };
  const a = fmt(inicio);
  const b = fmt(fin);
  if (a && b && a !== b) return `${a} — ${b}`;
  return a || b;
}

function getModalidadLabel(modalidad?: Torneo['modalidad']): string {
  if (modalidad === 'profesional') return 'Oficial / Profesional';
  if (modalidad === 'relampago') return 'Torneo Relámpago';
  if (modalidad === 'local') return 'Torneo Local / Club';
  return '';
}

interface BracketHeaderMembreteProps {
  torneo?: Torneo | null;
  fallbackNombre?: string;
  bracketSize?: number;
  showPlayoffsBadge?: boolean;
}

export function BracketHeaderMembrete({
  torneo,
  fallbackNombre,
  bracketSize,
  showPlayoffsBadge = true,
}: BracketHeaderMembreteProps) {
  const titulo = torneo?.nombre || fallbackNombre || 'Cuadro de Eliminación Directa';
  const fechas = formatFechaRango(torneo?.fecha_inicio, torneo?.fecha_fin);
  const modalidadLabel = getModalidadLabel(torneo?.modalidad);
  const logoUrl = torneo?.logo_club_url || '';
  const isRemoteLogo = logoUrl.startsWith('http');

  return (
    <div className="mb-6 border-b-2 border-amber-400/70 pb-5">
      <div className="flex flex-col md:flex-row items-center justify-between gap-4 bg-gradient-to-r from-gray-950 via-slate-900 to-gray-950 text-white rounded-2xl px-6 py-4 shadow-lg border border-amber-500/40 relative overflow-hidden">
        {/* Franja dorada superior */}
        <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-amber-300 via-yellow-400 to-amber-500" />

        {/* Izquierda: Logo del Club + Datos Oficiales */}
        <div className="flex items-center gap-4 text-center md:text-left flex-col sm:flex-row">
          {logoUrl && (
            <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-xl bg-white p-1.5 flex items-center justify-center shadow-md border-2 border-amber-400/70 flex-shrink-0">
              <img
                src={logoUrl}
                alt={torneo?.club_organizador || titulo}
                crossOrigin={isRemoteLogo ? 'anonymous' : undefined}
                className="max-w-full max-h-full object-contain"
              />
            </div>
          )}

          <div className="space-y-1">
            {torneo?.club_organizador && (
              <p className="text-[11px] uppercase font-extrabold tracking-[0.2em] text-amber-300">
                {torneo.club_organizador}
              </p>
            )}

            <h2 className="text-xl sm:text-2xl lg:text-3xl font-heading font-black tracking-tight text-white leading-tight">
              {titulo}
            </h2>

            <div className="flex flex-wrap items-center justify-center sm:justify-start gap-x-3 gap-y-1 text-xs text-slate-200">
              {torneo?.sede && (
                <span className="inline-flex items-center gap-1">
                  <span className="text-amber-400">📍</span>
                  <span className="font-medium">{torneo.sede}</span>
                </span>
              )}
              {fechas && (
                <span className="inline-flex items-center gap-1">
                  <span className="text-amber-400">📅</span>
                  <span>{fechas}</span>
                </span>
              )}
              {modalidadLabel && (
                <span className="inline-flex items-center gap-1 bg-amber-400/15 border border-amber-400/40 text-amber-200 px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider">
                  {modalidadLabel}
                </span>
              )}
            </div>

            {torneo?.descripcion && (
              <p className="text-xs text-slate-300/90 max-w-2xl leading-snug pt-0.5">
                {torneo.descripcion}
              </p>
            )}
          </div>
        </div>

        {/* Derecha: Insignia PLAYOFFS + Tamaño del Cuadro */}
        {showPlayoffsBadge && (
          <div className="flex items-center rounded-xl overflow-hidden border-2 border-amber-400/80 shadow-xl flex-shrink-0">
            <div className="bg-black/80 text-amber-400 font-heading font-black tracking-widest text-base sm:text-lg px-4 py-2.5 uppercase flex items-center gap-2">
              <span className="text-amber-300 text-sm">★</span>
              <span>PLAYOFFS</span>
              <span className="text-amber-300 text-sm">★</span>
            </div>
            {bracketSize && (
              <div className="bg-gradient-to-b from-amber-400 to-amber-500 text-black font-extrabold px-3.5 py-2 flex flex-col items-center justify-center border-l border-amber-300">
                <span className="text-lg font-black leading-none">{bracketSize}</span>
                <span className="text-[8px] uppercase tracking-widest font-black leading-none mt-0.5">
                  JUGADORES
                </span>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

interface BracketFooterPatrocinadoresProps {
  torneo?: Torneo | null;
}

export function BracketFooterPatrocinadores({ torneo }: BracketFooterPatrocinadoresProps) {
  const patrocinadores = (torneo?.patrocinadores ?? []).filter(
    (p) => (p.nombre && p.nombre.trim().length > 0) || (p.logo_url && p.logo_url.trim().length > 0)
  );

  if (patrocinadores.length === 0) return null;

  return (
    <div className="mt-6 pt-4 border-t-2 border-gray-200">
      <div className="bg-gradient-to-r from-slate-50 via-white to-slate-50 border border-gray-200 rounded-xl px-5 py-3">
        <p className="text-center text-[10px] font-extrabold uppercase tracking-[0.22em] text-gray-500 mb-3">
          Patrocinadores Oficiales
        </p>
        <div className="flex flex-wrap items-center justify-center gap-6 sm:gap-10">
          {patrocinadores.map((pat, idx) => {
            const logoUrl = pat.logo_url || '';
            const isRemote = logoUrl.startsWith('http');
            return (
              <div
                key={idx}
                className="flex items-center gap-2.5 px-3 py-1.5 rounded-lg bg-white border border-gray-100 shadow-2xs"
              >
                {logoUrl && (
                  <img
                    src={logoUrl}
                    alt={pat.nombre || `Patrocinador ${idx + 1}`}
                    crossOrigin={isRemote ? 'anonymous' : undefined}
                    className="h-10 max-w-[120px] object-contain"
                  />
                )}
                {pat.nombre && (
                  <span className="text-xs font-bold text-gray-800 whitespace-nowrap">
                    {pat.nombre}
                  </span>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
