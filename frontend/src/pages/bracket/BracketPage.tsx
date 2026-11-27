import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useParams } from 'react-router-dom';
import { useRef, useState } from 'react';
import html2canvas from 'html2canvas';
import api from '../../services/api';
import { BracketData, Fase, InfoClasificados, Torneo } from '../../types';
import { useAuthStore } from '../../store/authStore';
import BilateralBracketView from './BilateralBracketView';
import { BracketFooterPatrocinadores, BracketHeaderMembrete } from './BracketMembrete';

export default function BracketPage() {
  const { id } = useParams<{ id: string }>();
  const torneoId = id ?? '';
  const { hasRole, isAuthenticated } = useAuthStore();
  const puedeGestionarTorneo = hasRole('admin', 'juez') || isAuthenticated();
  const qc = useQueryClient();
  const [tamanoManual, setTamanoManual] = useState<number>(0); // 0 = Automático según número real de clasificados
  const [viewMode, setViewMode] = useState<'bilateral' | 'clasica'>('bilateral');
  const [exportandoImagen, setExportandoImagen] = useState(false);
  const bracketExportRef = useRef<HTMLDivElement>(null);

  const { data: torneo } = useQuery<Torneo>({
    queryKey: ['torneo', torneoId],
    queryFn: () => api.get(`/torneos/${torneoId}`).then((r) => r.data),
    enabled: !!torneoId,
  });

  const { data: fases = [] } = useQuery<Fase[]>({
    queryKey: ['fases', torneoId],
    queryFn: () => api.get(`/torneos/${torneoId}/fases`).then((r) => r.data),
    enabled: !!torneoId,
  });

  const faseGrupos = fases.filter((f) => f.tipo === 'grupos').sort((a, b) => a.orden - b.orden)[0];
  const faseLlaves = fases.filter((f) => f.tipo === 'llaves' || f.tipo === 'final').sort((a, b) => a.orden - b.orden)[0];

  const { data: infoClasificados } = useQuery<InfoClasificados>({
    queryKey: ['clasificados-fase', faseGrupos?.id],
    queryFn: () => api.get(`/grupos/${faseGrupos!.id}/clasificados`).then((r) => r.data),
    enabled: !!faseGrupos,
  });

  const { data: inscripciones = [] } = useQuery<{ jugador_id: string }[]>({
    queryKey: ['inscripciones-bracket', torneoId],
    queryFn: () => api.get(`/inscripciones/${torneoId}`).then((r) => r.data),
    enabled: !!torneoId,
  });

  const { data, isLoading } = useQuery<BracketData>({
    queryKey: ['bracket', torneoId],
    queryFn: () => api.get(`/torneos/${torneoId}/bracket`).then((r) => r.data),
    enabled: !!torneoId,
    refetchInterval: 12000,
  });

  const generar = useMutation({
    mutationFn: async () => {
      if (!faseLlaves) throw new Error('No hay fase de llaves o playoffs configurada en este torneo');
      let ids = infoClasificados?.tabla_general.map((c) => c.jugador_id) ?? [];
      if (ids.length < 2 && inscripciones.length >= 2) {
        ids = inscripciones.map((i) => i.jugador_id);
      }
      if (ids.length < 2) {
        throw new Error('Se requieren al menos 2 jugadores clasificados o inscritos para generar el cuadro de llaves.');
      }
      await api.post(`/bracket/${faseLlaves.id}/generar`, {
        jugador_ids: ids,
        ...(tamanoManual > 0 && { tamano_bracket: tamanoManual }),
      });
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['bracket', torneoId] });
      qc.invalidateQueries({ queryKey: ['pub-bracket', torneoId] });
      qc.invalidateQueries({ queryKey: ['partidas'] });
    },
    onError: (err: any) => {
      alert(err.response?.data?.error || err.message || 'Error al generar bracket');
    },
  });

  const totalClasificados = (infoClasificados?.total_clasificados && infoClasificados.total_clasificados > 0)
    ? infoClasificados.total_clasificados
    : inscripciones.length;

  function handleImprimir() {
    const el = bracketExportRef.current;
    if (el) {
      // Calcular escala exacta para encajar en una sola hoja Carta horizontal (margin 6mm => ~1000x740px a 96dpi)
      const naturalW = el.scrollWidth || el.offsetWidth || 1000;
      const naturalH = el.scrollHeight || el.offsetHeight || 700;
      const scaleW = 980 / naturalW;
      const scaleH = 720 / naturalH;
      const printScale = Math.min(1, scaleW, scaleH);
      document.documentElement.style.setProperty('--bracket-print-scale', printScale.toFixed(4));
    } else {
      document.documentElement.style.setProperty('--bracket-print-scale', '1');
    }
    window.print();
  }

  async function handleDescargarImagen() {
    const el = bracketExportRef.current;
    if (!el || exportandoImagen) return;

    setExportandoImagen(true);
    try {
      const canvas = await html2canvas(el, {
        scale: 2,
        backgroundColor: '#ffffff',
        useCORS: true,
        logging: false,
        windowWidth: el.scrollWidth + 48,
        windowHeight: el.scrollHeight + 48,
        onclone: (clonedDoc) => {
          clonedDoc.querySelectorAll('.no-export').forEach((node) => {
            (node as HTMLElement).style.display = 'none';
          });
          clonedDoc.querySelectorAll('.bracket-export-surface').forEach((node) => {
            const htmlNode = node as HTMLElement;
            htmlNode.style.transform = 'none';
          });
          clonedDoc.querySelectorAll('.bracket-scroll-container').forEach((node) => {
            const htmlNode = node as HTMLElement;
            htmlNode.style.overflow = 'visible';
          });
        },
      });

      const slug = (torneo?.nombre || 'torneo')
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/(^-|-$)/g, '');

      const link = document.createElement('a');
      link.download = `cuadro-${slug || 'playoffs'}.png`;
      link.href = canvas.toDataURL('image/png', 1.0);
      link.click();
    } catch (err) {
      console.error('Error al generar imagen del cuadro:', err);
      alert('No se pudo generar la imagen del cuadro. Si usas logos con enlace web externo, verifica que permitan acceso CORS o súbelos como archivo.');
    } finally {
      setExportandoImagen(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="no-print flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-heading font-bold text-white drop-shadow-sm flex items-center gap-2">
            <span className="material-icons text-accent-400">account_tree</span>
            Cuadro de Eliminación Directa
          </h1>
          <Link to={`/torneos/${torneoId}`} className="text-sm text-amber-300 hover:text-amber-200 hover:underline font-medium">
            ← Volver al torneo
          </Link>
        </div>

        {/* Barra de acciones: Vista + Imprimir + Descargar PNG */}
        {data && data.rondas.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 w-full lg:w-auto">
            <div className="flex items-center gap-1 bg-white p-1 rounded-xl border border-gray-200 shadow-sm">
              <button
                onClick={() => setViewMode('bilateral')}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition ${
                  viewMode === 'bilateral'
                    ? 'bg-primary-600 text-white shadow-sm'
                    : 'text-gray-600 hover:bg-gray-100'
                }`}
              >
                <span className="material-icons text-sm">view_timeline</span>
                Bilateral (Playoffs 32 TV)
              </button>
              <button
                onClick={() => setViewMode('clasica')}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition ${
                  viewMode === 'clasica'
                    ? 'bg-primary-600 text-white shadow-sm'
                    : 'text-gray-600 hover:bg-gray-100'
                }`}
              >
                <span className="material-icons text-sm">view_column</span>
                Clásica (Horizontal)
              </button>
            </div>

            <button
              type="button"
              onClick={handleImprimir}
              className="bg-slate-800 hover:bg-slate-900 text-white text-xs font-bold px-3.5 py-2 rounded-xl shadow-sm transition flex items-center gap-1.5"
            >
              <span>🖨️</span>
              <span>Imprimir / PDF (Hoja Carta)</span>
            </button>

            <button
              type="button"
              onClick={handleDescargarImagen}
              disabled={exportandoImagen}
              className="bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-xs font-bold px-3.5 py-2 rounded-xl shadow-sm transition flex items-center gap-1.5"
            >
              <span>📸</span>
              <span>{exportandoImagen ? 'Generando PNG...' : 'Descargar Imagen (WhatsApp)'}</span>
            </button>
          </div>
        )}
      </div>

      {/* Banner de Guía Asistida en Bracket */}
      <div className="no-print bg-gradient-to-r from-amber-50 via-yellow-50 to-amber-50 border border-amber-200 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-sm">
        <div className="flex items-center gap-3">
          <span className="w-9 h-9 rounded-xl bg-amber-500 text-black font-black text-sm flex items-center justify-center shrink-0 shadow-sm">
            4
          </span>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-[10px] uppercase font-black tracking-wider bg-amber-200 text-amber-900 px-2 py-0.5 rounded-full">
                Paso 4: Cuadro Final (Playoffs 32)
              </span>
            </div>
            <p className="text-xs text-gray-700 mt-0.5">
              Al concluir la fase de grupos, presiona <strong>"Generar Cuadro Oficial"</strong> para sembrar a los clasificados en el cuadro bilateral hasta la Gran Final.
            </p>
          </div>
        </div>
        <Link
          to={`/torneos/${torneoId}`}
          className="text-xs font-bold text-amber-800 hover:text-amber-950 shrink-0 self-end sm:self-auto hover:underline"
        >
          ← Ver guía completa del torneo
        </Link>
      </div>

      {/* Panel de generación — admin o juez */}
      {puedeGestionarTorneo && (!data || data.rondas.length === 0) && (
        <div className="card space-y-4">
          <div className="flex items-center gap-3">
            <span className="w-10 h-10 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center font-bold">
              <span className="material-icons">auto_fix_high</span>
            </span>
            <div>
              <h2 className="font-heading font-bold text-lg text-gray-900">
                Generar Cuadro de Eliminación (Playoffs Bilateral)
              </h2>
              <p className="text-xs text-gray-500">
                Soporta cruces automáticos, cabezas de serie oficiales y pases directos (BYEs).
              </p>
            </div>
          </div>

          <div className="bg-gradient-to-r from-amber-50 to-orange-50 border border-amber-200 rounded-xl p-4 text-sm text-amber-900 space-y-2">
            <p className="font-semibold text-amber-950 flex items-center gap-1">
              <span className="material-icons text-sm">info</span>
              Resumen de Clasificados y Pases Directos (BYEs):
            </p>
            <ul className="list-disc list-inside space-y-1 text-xs text-amber-900/90">
              <li>
                Total de clasificados provenientes de grupos: <strong>{totalClasificados}</strong>
              </li>
              {totalClasificados <= 32 && totalClasificados > 16 && (
                <li>
                  En cuadro de 32: Las mejores <strong>{32 - (32 - totalClasificados) * 2}</strong> semillas reciben{' '}
                  <span className="font-bold text-emerald-800">Pase Directo a Octavos (BYE)</span>, y los puestos restantes
                  juegan los cruces de Dieciseisavos.
                </li>
              )}
              {totalClasificados === 32 && (
                <li>
                  <strong>32 clasificados exactos</strong>: Se llenan las 16 llaves completas de Dieciseisavos sin BYEs.
                </li>
              )}
              {totalClasificados < 16 && (
                <li>
                  Menos de 16 clasificados: Se ajusta automáticamente con pases directos a Cuartos u Octavos.
                </li>
              )}
            </ul>
          </div>

          <div>
            <label className="label">Formato del Cuadro de Playoffs</label>
            <select
              value={tamanoManual}
              onChange={(e) => setTamanoManual(Number(e.target.value))}
              className="input max-w-md font-medium"
            >
              <option value={0}>
                ⭐ Automático según inscritos/clasificados ({totalClasificados <= 4 ? 'Cuadro de 4' : totalClasificados <= 8 ? 'Cuadro de 8' : totalClasificados <= 16 ? 'Cuadro de 16' : 'Cuadro de 32'})
              </option>
              <option value={16}>Cuadro de 16 (Octavos hacia la final — ignora Dieciseisavos)</option>
              <option value={8}>Cuadro de 8 (Cuartos hacia la final — ignora Octavos y Dieciseisavos)</option>
              <option value={4}>Cuadro de 4 (Semifinales y Gran Final)</option>
              <option value={32}>Cuadro de 32 Completo (Playoffs 32)</option>
            </select>
            <p className="text-[11px] text-gray-500 mt-1">
              El diseño bilateral estilo fútbol se adapta al tamaño elegido: si hay 16 jugadores, comienza directamente desde Octavos sin mostrar casillas vacías de 32.
            </p>
          </div>

          <button
            onClick={() => generar.mutate()}
            disabled={!faseGrupos || !faseLlaves || generar.isPending || totalClasificados < 2}
            className="btn-primary"
          >
            {generar.isPending ? 'Generando llaves...' : `Generar Cuadro Oficial (${totalClasificados} clasificados)`}
          </button>

          {!faseGrupos && <p className="error text-xs">Necesitas crear una fase de grupos primero.</p>}
          {!faseLlaves && <p className="error text-xs">Necesitas crear una fase de llaves primero.</p>}
          {generar.isError && (
            <p className="error text-xs">
              {(generar.error as any)?.response?.data?.error ?? (generar.error as Error).message}
            </p>
          )}
        </div>
      )}

      {/* Bracket visual */}
      {isLoading && <p className="text-white/80">Cargando bracket...</p>}

      {!isLoading && data && data.rondas.length > 0 && (
        <div className="space-y-6 bracket-print-area">
          {/* MODO 1: VISTA BILATERAL (PLAYOFFS 32 TV) */}
          {viewMode === 'bilateral' ? (
            <BilateralBracketView
              bracket={data}
              torneo={torneo}
              torneoNombre={torneo?.nombre}
              exportRef={bracketExportRef}
            />
          ) : (
            /* MODO 2: VISTA CLÁSICA HORIZONTAL */
            <div>
              <div className="no-print md:hidden flex items-center justify-center gap-1.5 text-xs font-semibold bg-amber-400/20 text-amber-200 border border-amber-300/40 rounded-xl px-3 py-2 mb-2">
                <span>↔️</span>
                <span>Desliza horizontalmente para ver todas las rondas</span>
              </div>
              <div className="bracket-scroll-container overflow-x-auto pb-6 rounded-2xl bg-white border border-gray-200 shadow-inner">
              <div ref={bracketExportRef} className="bracket-export-surface min-w-max mx-auto p-6 bg-white space-y-6">
                {/* Membrete Superior Oficial */}
                <BracketHeaderMembrete
                  torneo={torneo}
                  fallbackNombre={torneo?.nombre}
                  bracketSize={data.tamano}
                  showPlayoffsBadge={true}
                />

                {/* Campeón y Subcampeón */}
                {data.campeon && (
                  <div className="bg-gradient-to-r from-emerald-800 via-green-700 to-emerald-900 rounded-2xl p-6 text-center text-white shadow-xl">
                    <p className="text-5xl mb-2">🏆</p>
                    <h2 className="text-3xl font-heading font-extrabold">{data.campeon.nombre_completo}</h2>
                    <p className="text-green-200 text-sm mt-1">
                      {data.campeon.club?.nombre ?? data.campeon.club_ciudad} — ¡CAMPEÓN DEL TORNEO!
                    </p>
                    {data.subcampeon && (
                      <p className="text-xs text-green-100/70 mt-2">
                        🥈 Subcampeón: {data.subcampeon.nombre_completo}
                      </p>
                    )}
                  </div>
                )}

                <div className="flex gap-6 min-w-max">
                  {data.rondas.map((ronda) => {
                    const esAjuste = ronda.es_ajuste || ronda.numero === 99;
                    return (
                      <div
                        key={ronda.numero}
                        className={`w-72 flex-shrink-0 flex flex-col ${
                          esAjuste ? 'bg-amber-50/70 p-3 rounded-2xl border-2 border-dashed border-amber-300' : ''
                        }`}
                      >
                        <div className="text-center mb-3">
                          {esAjuste && (
                            <span className="badge-amber text-[10px] font-bold px-2 py-0.5 rounded-full inline-block mb-1">
                              PLAY-IN / REPECHAJE
                            </span>
                          )}
                          <h3
                            className={`font-heading font-extrabold text-sm ${
                              esAjuste ? 'text-amber-900' : 'text-primary-700'
                            }`}
                          >
                            {ronda.nombre}
                          </h3>
                          <p className="text-[11px] text-gray-500">
                            {ronda.cruces.length} partida{ronda.cruces.length > 1 ? 's' : ''}
                          </p>
                        </div>

                        <div className="space-y-4 flex-1 flex flex-col justify-around">
                          {ronda.cruces.map((cruce, idx) => {
                            const jA = cruce.slot_a?.jugador;
                            const jB = cruce.slot_b?.jugador;
                            const partida = cruce.slot_a?.partida ?? cruce.slot_b?.partida;
                            const ganadorId = partida?.ganador_id;
                            const isA_Bye = Boolean(jA && !jB && cruce.slot_a.semilla && !partida);
                            const isB_Bye = Boolean(jB && !jA && cruce.slot_b.semilla && !partida);

                            return (
                              <div
                                key={idx}
                                className={`rounded-xl border shadow-sm p-3 transition ${
                                  esAjuste
                                    ? 'bg-white border-amber-200'
                                    : 'bg-white border-gray-200 hover:border-primary-300'
                                }`}
                              >
                                <div className="flex justify-between items-center text-[10px] text-gray-400 mb-1.5 pb-1 border-b border-gray-100">
                                  <span>Match #{idx + 1}</span>
                                  {partida ? (
                                    <span
                                      className={`font-semibold ${
                                        partida.estado === 'finalizada'
                                          ? 'text-green-600'
                                          : partida.estado === 'en_curso'
                                          ? 'text-amber-600 animate-pulse'
                                          : 'text-gray-400'
                                      }`}
                                    >
                                      {partida.estado === 'finalizada'
                                        ? 'Finalizada'
                                        : partida.estado === 'en_curso'
                                        ? 'En Vivo'
                                        : 'Pendiente'}
                                    </span>
                                  ) : isA_Bye || isB_Bye ? (
                                    <span className="text-emerald-600 font-bold">Pase a Octavos ✓</span>
                                  ) : null}
                                </div>

                                {/* Jugador A */}
                                <div
                                  className={`py-1.5 px-2.5 rounded-lg flex items-center justify-between text-xs mb-1 transition ${
                                    ganadorId && ganadorId === jA?.id
                                      ? 'bg-green-100 text-green-950 font-bold'
                                      : ganadorId && jA && ganadorId !== jA.id
                                      ? 'bg-gray-50 text-gray-400 line-through'
                                      : jA
                                      ? 'bg-gray-50 text-gray-900 font-medium'
                                      : 'bg-gray-50 text-gray-400 italic'
                                  }`}
                                >
                                  <div className="flex items-center gap-1.5 truncate max-w-[170px]">
                                    {cruce.slot_a.semilla && (
                                      <span className="w-4 h-4 rounded bg-gray-200 text-gray-600 text-[9px] font-bold flex items-center justify-center font-mono">
                                        {cruce.slot_a.semilla}
                                      </span>
                                    )}
                                    <span className="truncate">
                                      {jA?.nombre_completo ??
                                        (isB_Bye ? '[ Pase Directo / BYE ]' : 'Esperando clasificado...')}
                                    </span>
                                  </div>
                                  {ganadorId && ganadorId === jA?.id && (
                                    <span className="text-[10px] text-green-700 font-extrabold ml-1">✓ GANÓ</span>
                                  )}
                                </div>

                                {/* Jugador B */}
                                <div
                                  className={`py-1.5 px-2.5 rounded-lg flex items-center justify-between text-xs transition ${
                                    ganadorId && ganadorId === jB?.id
                                      ? 'bg-green-100 text-green-950 font-bold'
                                      : ganadorId && jB && ganadorId !== jB.id
                                      ? 'bg-gray-50 text-gray-400 line-through'
                                      : jB
                                      ? 'bg-gray-50 text-gray-900 font-medium'
                                      : 'bg-gray-50 text-gray-400 italic'
                                  }`}
                                >
                                  <div className="flex items-center gap-1.5 truncate max-w-[170px]">
                                    {cruce.slot_b.semilla && (
                                      <span className="w-4 h-4 rounded bg-gray-200 text-gray-600 text-[9px] font-bold flex items-center justify-center font-mono">
                                        {cruce.slot_b.semilla}
                                      </span>
                                    )}
                                    <span className="truncate">
                                      {jB?.nombre_completo ??
                                        (isA_Bye ? '[ Pase Directo / BYE ]' : 'Esperando clasificado...')}
                                    </span>
                                  </div>
                                  {ganadorId && ganadorId === jB?.id && (
                                    <span className="text-[10px] text-green-700 font-extrabold ml-1">✓ GANÓ</span>
                                  )}
                                </div>

                                {/* Enlace directo a la partida */}
                                {partida && (
                                  <div className="no-print no-export mt-2 pt-1.5 flex justify-end gap-2 border-t border-gray-100">
                                    <Link
                                      to={`/partidas/${partida.id}/marcador`}
                                      className="text-[11px] text-primary-600 hover:text-primary-800 font-semibold"
                                    >
                                      Ver Marcador →
                                    </Link>
                                  </div>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Pie de Patrocinadores Oficiales */}
                <BracketFooterPatrocinadores torneo={torneo} />
              </div>
              </div>
            </div>
          )}

          {/* Regenerar */}
          {hasRole('admin') && (
            <div className="no-print pt-4 border-t border-white/15 flex items-center justify-between">
              <button
                onClick={() => {
                  if (
                    confirm(
                      '¿Estás seguro de regenerar el cuadro de llaves? Se reiniciarán las partidas y cruces de la fase eliminatoria.'
                    )
                  ) {
                    generar.mutate();
                  }
                }}
                disabled={generar.isPending}
                className="text-xs text-emerald-200 hover:text-amber-300 transition flex items-center gap-1 font-medium"
              >
                <span className="material-icons text-xs">refresh</span>
                Regenerar cuadro de llaves
              </button>
            </div>
          )}
        </div>
      )}

      {!isLoading && (!data || data.rondas.length === 0) && !hasRole('admin') && (
        <div className="card-flat text-center py-12">
          <span className="material-icons text-5xl text-gray-300 block mb-3">account_tree</span>
          <p className="text-gray-500">El bracket aún no ha sido generado por la organización.</p>
        </div>
      )}
    </div>
  );
}
