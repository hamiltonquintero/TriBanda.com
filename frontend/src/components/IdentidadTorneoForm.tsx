import { useRef, useState } from 'react';
import { Patrocinador } from '../types';

const MAX_LOGO_DIM = 400;
const MAX_PATROCINADORES = 4;

/**
 * Redimensiona y comprime una imagen manteniendo proporción (máx 400px).
 * Conserva transparencia en PNG/WebP/SVG y usa JPEG para fotos opacas.
 */
function comprimirLogoArchivo(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('No se pudo leer el archivo'));
    reader.onload = (event) => {
      const dataOriginal = event.target?.result as string;
      const img = new Image();
      img.onerror = () => resolve(dataOriginal);
      img.onload = () => {
        try {
          let { width, height } = img;
          if (width > MAX_LOGO_DIM || height > MAX_LOGO_DIM) {
            if (width >= height) {
              height = Math.round((height * MAX_LOGO_DIM) / width);
              width = MAX_LOGO_DIM;
            } else {
              width = Math.round((width * MAX_LOGO_DIM) / height);
              height = MAX_LOGO_DIM;
            }
          }

          const canvas = document.createElement('canvas');
          canvas.width = Math.max(1, width);
          canvas.height = Math.max(1, height);
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            resolve(dataOriginal);
            return;
          }

          ctx.clearRect(0, 0, canvas.width, canvas.height);
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

          const esTransparente =
            file.type === 'image/png' ||
            file.type === 'image/webp' ||
            file.type === 'image/svg+xml' ||
            file.type === 'image/gif';

          if (esTransparente) {
            // Intentar WebP (comprime muy bien con transparencia); si el navegador no soporta, caer a PNG
            const webp = canvas.toDataURL('image/webp', 0.86);
            if (webp.startsWith('data:image/webp')) {
              resolve(webp);
            } else {
              resolve(canvas.toDataURL('image/png'));
            }
          } else {
            resolve(canvas.toDataURL('image/jpeg', 0.84));
          }
        } catch {
          resolve(dataOriginal);
        }
      };
      img.src = dataOriginal;
    };
    reader.readAsDataURL(file);
  });
}

interface LogoPickerProps {
  value: string;
  onChange: (val: string) => void;
  label: string;
  placeholderUrl?: string;
  compact?: boolean;
}

function LogoPicker({
  value,
  onChange,
  label,
  placeholderUrl = 'https://ejemplo.com/logo.png',
  compact = false,
}: LogoPickerProps) {
  const [modoUrl, setModoUrl] = useState(false);
  const [procesando, setProcesando] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  async function handleFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setProcesando(true);
    try {
      const compressed = await comprimirLogoArchivo(file);
      onChange(compressed);
    } finally {
      setProcesando(false);
      if (inputRef.current) inputRef.current.value = '';
    }
  }

  function handleClear() {
    onChange('');
    if (inputRef.current) inputRef.current.value = '';
  }

  return (
    <div className="space-y-2">
      <div className="flex flex-col sm:flex-row items-center gap-3">
        {/* Vista previa */}
        <div className="relative flex-shrink-0">
          {value ? (
            <div
              className={`${
                compact ? 'w-16 h-16' : 'w-24 h-24'
              } rounded-xl border border-gray-200 bg-white p-1.5 flex items-center justify-center shadow-2xs overflow-hidden`}
            >
              <img src={value} alt={label} className="max-w-full max-h-full object-contain" />
            </div>
          ) : (
            <div
              className={`${
                compact ? 'w-16 h-16' : 'w-24 h-24'
              } rounded-xl border-2 border-dashed border-gray-300 bg-white flex flex-col items-center justify-center text-gray-400`}
            >
              <span className={`material-icons ${compact ? 'text-xl' : 'text-3xl'} text-gray-300`}>
                image
              </span>
              {!compact && <span className="text-[10px] mt-0.5">Sin logo</span>}
            </div>
          )}
          {procesando && (
            <div className="absolute inset-0 bg-white/80 rounded-xl flex items-center justify-center">
              <span className="animate-spin material-icons text-primary-600 text-lg">sync</span>
            </div>
          )}
        </div>

        {/* Botones */}
        <div className="flex-1 w-full space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <input
              ref={inputRef}
              type="file"
              accept="image/*"
              onChange={handleFile}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              disabled={procesando}
              className="bg-primary-600 hover:bg-primary-500 text-white text-xs font-semibold px-3 py-1.5 rounded-lg transition flex items-center gap-1 shadow-2xs disabled:opacity-50"
            >
              <span className="material-icons text-sm">upload</span>
              {value ? 'Cambiar logo' : 'Subir logo'}
            </button>

            <button
              type="button"
              onClick={() => setModoUrl((v) => !v)}
              className="text-xs font-medium text-gray-700 bg-white hover:bg-gray-50 border border-gray-300 px-2.5 py-1.5 rounded-lg transition flex items-center gap-1"
            >
              <span className="material-icons text-xs">link</span>
              {modoUrl ? 'Ocultar URL' : 'Pegar URL'}
            </button>

            {value && (
              <button
                type="button"
                onClick={handleClear}
                className="text-xs text-red-600 hover:text-red-800 hover:underline px-1.5 py-1"
              >
                Quitar
              </button>
            )}
          </div>

          {modoUrl && (
            <input
              type="text"
              value={value.startsWith('data:') ? '' : value}
              onChange={(e) => onChange(e.target.value)}
              placeholder={placeholderUrl}
              className="input text-xs py-1.5"
            />
          )}

          {!compact && (
            <p className="text-[11px] text-gray-500">
              PNG transparente, WebP o JPG. Se optimiza automáticamente (máx. 400px) para el membrete oficial.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}

interface IdentidadTorneoFormProps {
  clubOrganizador: string;
  onClubOrganizadorChange: (val: string) => void;
  logoClubUrl: string;
  onLogoClubUrlChange: (val: string) => void;
  patrocinadores: Patrocinador[];
  onPatrocinadoresChange: (val: Patrocinador[]) => void;
}

export default function IdentidadTorneoForm({
  clubOrganizador,
  onClubOrganizadorChange,
  logoClubUrl,
  onLogoClubUrlChange,
  patrocinadores,
  onPatrocinadoresChange,
}: IdentidadTorneoFormProps) {
  function agregarPatrocinador() {
    if (patrocinadores.length >= MAX_PATROCINADORES) return;
    onPatrocinadoresChange([...patrocinadores, { nombre: '', logo_url: '' }]);
  }

  function actualizarPatrocinador(index: number, patch: Partial<Patrocinador>) {
    const next = patrocinadores.map((item, i) => (i === index ? { ...item, ...patch } : item));
    onPatrocinadoresChange(next);
  }

  function eliminarPatrocinador(index: number) {
    onPatrocinadoresChange(patrocinadores.filter((_, i) => i !== index));
  }

  return (
    <div className="bg-slate-50/90 border border-slate-200 rounded-xl p-4 sm:p-5 space-y-5">
      <div className="flex items-start gap-2.5 border-b border-slate-200 pb-3">
        <span className="w-8 h-8 rounded-lg bg-amber-100 text-amber-700 flex items-center justify-center flex-shrink-0">
          <span className="material-icons text-lg">workspace_premium</span>
        </span>
        <div>
          <h2 className="text-sm font-bold text-gray-900">
            Identidad Visual y Patrocinadores (Membrete Oficial)
          </h2>
          <p className="text-xs text-gray-500">
            Aparecerá en el encabezado oficial del cuadro de eliminación, en impresiones PDF y en imágenes para WhatsApp.
          </p>
        </div>
      </div>

      {/* Club / Entidad Organizadora */}
      <div>
        <label className="label">Club / Entidad Organizadora</label>
        <input
          type="text"
          value={clubOrganizador}
          onChange={(e) => onClubOrganizadorChange(e.target.value)}
          className="input"
          placeholder="Ej: Club de Billar El Diamante / Liga Departamental"
        />
      </div>

      {/* Logo del Club Organizador */}
      <div>
        <label className="label">Logo del Club Organizador</label>
        <div className="bg-white/80 border border-gray-200 rounded-xl p-3">
          <LogoPicker
            value={logoClubUrl}
            onChange={onLogoClubUrlChange}
            label="Logo del Club"
            placeholderUrl="https://ejemplo.com/logo-club.png"
          />
        </div>
      </div>

      {/* Patrocinadores (hasta 4) */}
      <div className="space-y-3 pt-1">
        <div className="flex items-center justify-between gap-2">
          <div>
            <label className="block text-sm font-medium text-gray-800">
              Patrocinadores Oficiales ({patrocinadores.length}/{MAX_PATROCINADORES})
            </label>
            <p className="text-[11px] text-gray-500">
              Agrega hasta 4 patrocinadores para el pie oficial del cuadro.
            </p>
          </div>
          {patrocinadores.length < MAX_PATROCINADORES && (
            <button
              type="button"
              onClick={agregarPatrocinador}
              className="bg-amber-400 hover:bg-amber-500 text-gray-950 text-xs font-bold px-3 py-1.5 rounded-lg transition flex items-center gap-1 shadow-2xs shrink-0"
            >
              <span className="material-icons text-sm">add</span>
              Agregar patrocinador
            </button>
          )}
        </div>

        {patrocinadores.length === 0 ? (
          <div className="text-center py-4 px-3 rounded-xl border border-dashed border-gray-300 bg-white/60 text-xs text-gray-500">
            No has agregado patrocinadores aún. Puedes incluir hasta 4 marcas o aliados del torneo.
          </div>
        ) : (
          <div className="space-y-3">
            {patrocinadores.map((pat, idx) => (
              <div
                key={idx}
                className="bg-white border border-gray-200 rounded-xl p-3 space-y-2.5 shadow-2xs"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-gray-700">
                    Patrocinador #{idx + 1}
                  </span>
                  <button
                    type="button"
                    onClick={() => eliminarPatrocinador(idx)}
                    className="text-xs text-red-600 hover:text-red-800 font-medium flex items-center gap-0.5"
                  >
                    <span className="material-icons text-sm">delete_outline</span>
                    Eliminar
                  </button>
                </div>

                <div>
                  <input
                    type="text"
                    value={pat.nombre}
                    onChange={(e) => actualizarPatrocinador(idx, { nombre: e.target.value })}
                    placeholder="Nombre del patrocinador (Ej: Tacos Predator, Café Central...)"
                    className="input text-xs py-2"
                  />
                </div>

                <LogoPicker
                  value={pat.logo_url ?? ''}
                  onChange={(url) => actualizarPatrocinador(idx, { logo_url: url })}
                  label={pat.nombre || `Patrocinador ${idx + 1}`}
                  placeholderUrl="https://ejemplo.com/logo-patrocinador.png"
                  compact
                />
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
