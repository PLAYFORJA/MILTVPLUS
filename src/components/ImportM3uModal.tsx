import React, { useState } from 'react';
import { Link2, Loader2, Upload, X } from 'lucide-react';
import { Channel } from '../types/tv';
import { isValidStreamUrl, parseM3uPlaylist } from '../utils/m3uParser';

interface ImportM3uModalProps {
  onImportChannels: (channels: Channel[]) => void;
  onClose: () => void;
}

export const ImportM3uModal: React.FC<ImportM3uModalProps> = ({
  onImportChannels,
  onClose,
}) => {
  const [mode, setMode] = useState<'url' | 'single' | 'm3u'>('url');
  const [remoteUrl, setRemoteUrl] = useState('');
  const [urlName, setUrlName] = useState('');
  const [isDownloading, setIsDownloading] = useState(false);

  const [name, setName] = useState('');
  const [streamUrl, setStreamUrl] = useState('');
  const [country, setCountry] = useState('Global');
  const [group, setGroup] = useState('Entretenimiento');
  const [m3uText, setM3uText] = useState('');
  const [error, setError] = useState<string | null>(null);

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    setM3uText(text);
    setMode('m3u');
    setError(null);
  };

  const handleImportRemoteUrl = async () => {
    const cleaned = remoteUrl.trim();
    if (!cleaned || !isValidStreamUrl(cleaned)) {
      setError('Pegá una URL válida que comience con https:// o http://');
      return;
    }

    // Direct playable video stream (.m3u8 / .mp4)
    if (/\.(m3u8|mp4|webm)(\?|$)/i.test(cleaned)) {
      const derivedName =
        urlName.trim() ||
        cleaned
          .split('/')
          .filter(Boolean)
          .slice(-2, -1)[0]
          ?.replace(/[-_]/g, ' ')
          .toUpperCase() ||
        'Canal Personalizado';

      const newChannel: Channel = {
        id: `custom-${Date.now()}`,
        name: derivedName,
        country: 'Personalizado',
        group: 'Entretenimiento',
        logoText: derivedName.slice(0, 8),
        streamUrl: cleaned,
        isCustom: true,
        description: 'Stream HLS agregado por URL',
      };
      onImportChannels([newChannel]);
      onClose();
      return;
    }

    // Remote .m3u playlist URL — download via server proxy to bypass CORS
    setIsDownloading(true);
    setError(null);
    try {
      let text = '';
      const proxyRes = await fetch(`/api/iptv/playlist?url=${encodeURIComponent(cleaned)}`);
      if (proxyRes.ok) {
        text = await proxyRes.text();
      } else {
        const directRes = await fetch(cleaned);
        if (!directRes.ok) throw new Error('No se pudo leer la lista');
        text = await directRes.text();
      }

      if (text.includes('#EXTM3U') || text.includes('#EXTINF')) {
        const parsed = parseM3uPlaylist(text, 'Entretenimiento', 'Global').map((ch) => ({
          ...ch,
          isCustom: true,
        }));
        if (parsed.length === 0) {
          setError('La lista descargada no contiene canales con enlaces válidos.');
          return;
        }
        onImportChannels(parsed.slice(0, 150));
        onClose();
        return;
      }

      // Fallback: treat URL directly as stream if it returned an unrecognized manifest
      onImportChannels([
        {
          id: `custom-${Date.now()}`,
          name: urlName.trim() || 'Stream Remoto',
          country: 'Global',
          group: 'Entretenimiento',
          streamUrl: cleaned,
          isCustom: true,
          description: 'Enlace agregado por URL',
        },
      ]);
      onClose();
    } catch {
      setError('No se pudo descargar la lista desde esa URL. Verificá que el enlace esté activo.');
    } finally {
      setIsDownloading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (mode === 'url') {
      await handleImportRemoteUrl();
      return;
    }

    if (mode === 'single') {
      if (!name.trim() || !streamUrl.trim()) {
        setError('Introduce el nombre del canal y una URL válida (.m3u8 o .mp4).');
        return;
      }
      if (!isValidStreamUrl(streamUrl)) {
        setError('La URL debe comenzar con http:// o https://');
        return;
      }

      const newChannel: Channel = {
        id: `custom-${Date.now()}`,
        name: name.trim(),
        country,
        group,
        logoText: name.trim().slice(0, 8),
        streamUrl: streamUrl.trim(),
        isAdult: group === '+18',
        isCustom: true,
      };
      onImportChannels([newChannel]);
      onClose();
      return;
    }

    const parsed = parseM3uPlaylist(m3uText).map((ch) => ({
      ...ch,
      isCustom: true,
    }));
    if (parsed.length === 0) {
      setError('No se encontraron enlaces válidos en el texto #EXTM3U.');
      return;
    }
    onImportChannels(parsed);
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="import-m3u-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
    >
      <div className="miltv-panel w-full max-w-lg rounded-2xl p-6">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 id="import-m3u-title" className="font-display text-lg font-bold text-white">
              Cargar Lista M3U / URL
            </h2>
            <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
              Pegá una URL .m3u8, un enlace a lista .m3u completa o un archivo local. Se guarda en tu cuenta.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar"
            className="rounded-lg p-1.5 text-slate-300 hover:bg-white/10"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4 flex gap-1.5 rounded-xl bg-[#040B1A]/75 p-1">
          <button
            type="button"
            onClick={() => {
              setMode('url');
              setError(null);
            }}
            className={`flex-1 rounded-lg py-1.5 text-xs font-semibold transition ${
              mode === 'url' ? 'miltv-active-btn text-white' : 'text-[var(--text-secondary)]'
            }`}
          >
            Pegar URL
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('single');
              setError(null);
            }}
            className={`flex-1 rounded-lg py-1.5 text-xs font-semibold transition ${
              mode === 'single' ? 'miltv-active-btn text-white' : 'text-[var(--text-secondary)]'
            }`}
          >
            Canal con categoría
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('m3u');
              setError(null);
            }}
            className={`flex-1 rounded-lg py-1.5 text-xs font-semibold transition ${
              mode === 'm3u' ? 'miltv-active-btn text-white' : 'text-[var(--text-secondary)]'
            }`}
          >
            Texto / Archivo #EXTM3U
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          {mode === 'url' ? (
            <>
              <div>
                <label className="block text-xs font-medium text-slate-200">
                  URL de lista .m3u o señal .m3u8
                </label>
                <div className="mt-1.5 flex items-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[#040B1A] px-3 py-2">
                  <Link2 className="h-4 w-4 shrink-0 text-[var(--accent-cyan)]" />
                  <input
                    type="url"
                    value={remoteUrl}
                    onChange={(e) => setRemoteUrl(e.target.value)}
                    placeholder="https://iptv-org.github.io/iptv/countries/ar.m3u"
                    autoFocus
                    className="w-full bg-transparent text-sm text-white placeholder:text-slate-500 focus:outline-none"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-200">
                  Nombre (solo necesario si es un .m3u8 individual)
                </label>
                <input
                  type="text"
                  value={urlName}
                  onChange={(e) => setUrlName(e.target.value)}
                  placeholder="Ej. Mi Canal HD"
                  className="mt-1.5 w-full rounded-xl border border-[var(--border-subtle)] bg-[#040B1A] px-3 py-2 text-sm text-white"
                />
              </div>
            </>
          ) : mode === 'single' ? (
            <>
              <div>
                <label className="block text-xs font-medium text-slate-200">
                  Nombre del canal
                </label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Ej. Mi Canal HD"
                  className="mt-1.5 w-full rounded-xl border border-[var(--border-subtle)] bg-[#040B1A] px-3 py-2 text-sm text-white"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-200">
                  URL .m3u8 / .mp4
                </label>
                <input
                  type="url"
                  value={streamUrl}
                  onChange={(e) => setStreamUrl(e.target.value)}
                  placeholder="https://ejemplo.com/live/stream.m3u8"
                  className="mt-1.5 w-full rounded-xl border border-[var(--border-subtle)] bg-[#040B1A] px-3 py-2 text-sm text-white"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-200">País</label>
                  <input
                    type="text"
                    value={country}
                    onChange={(e) => setCountry(e.target.value)}
                    className="mt-1.5 w-full rounded-xl border border-[var(--border-subtle)] bg-[#040B1A] px-3 py-2 text-sm text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-200">Categoría</label>
                  <select
                    value={group}
                    onChange={(e) => setGroup(e.target.value)}
                    className="mt-1.5 w-full rounded-xl border border-[var(--border-subtle)] bg-[#040B1A] px-3 py-2 text-sm text-white"
                  >
                    <option value="Entretenimiento">Entretenimiento</option>
                    <option value="Deportes">Deportes</option>
                    <option value="Noticias">Noticias</option>
                    <option value="Películas">Películas</option>
                    <option value="Series">Series</option>
                    <option value="Infantil">Infantil</option>
                    <option value="Música">Música</option>
                    <option value="+18">Zona Privada (+18)</option>
                  </select>
                </div>
              </div>
            </>
          ) : (
            <>
              <div className="flex items-center justify-between">
                <label className="text-xs font-medium text-slate-200">
                  Pega contenido #EXTM3U o sube archivo .m3u
                </label>
                <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[var(--border-neon)] px-2.5 py-1 text-xs font-semibold text-white">
                  <Upload className="h-3.5 w-3.5" />
                  <span>Archivo</span>
                  <input
                    type="file"
                    accept=".m3u,.m3u8,.txt"
                    onChange={handleFileUpload}
                    className="sr-only"
                  />
                </label>
              </div>
              <textarea
                rows={6}
                value={m3uText}
                onChange={(e) => setM3uText(e.target.value)}
                placeholder={'#EXTM3U\n#EXTINF:-1 group-title="Deportes",Canal Test\nhttps://test-streams.mux.dev/x36xhzz/x36xhzz.m3u8'}
                className="w-full rounded-xl border border-[var(--border-subtle)] bg-[#040B1A] p-3 font-mono text-xs text-white"
              />
            </>
          )}

          {error && <p className="text-xs font-semibold text-red-400">{error}</p>}

          <div className="flex justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-[var(--border-subtle)] px-4 py-2 text-xs font-semibold text-slate-300"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={isDownloading}
              className="inline-flex items-center gap-2 rounded-xl miltv-active-btn px-5 py-2 text-xs font-semibold text-white disabled:opacity-60"
            >
              {isDownloading && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              <span>{isDownloading ? 'Descargando...' : 'Importar y guardar'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
