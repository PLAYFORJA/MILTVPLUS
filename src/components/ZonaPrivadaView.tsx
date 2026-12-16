import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  Flame,
  ListPlus,
  Lock,
  Play,
  Plus,
  ShieldAlert,
  Trash2,
  Tv,
  Upload,
} from 'lucide-react';
import { Channel } from '../types/tv';
import { isValidStreamUrl, parseM3uPlaylist } from '../utils/m3uParser';
import { hasApiBackend, resolveApiUrl } from '../utils/apiConfig';
import { MAX_PLAYLIST_TEXT_BYTES, readResponseTextBounded } from '../utils/boundedResponseText';
import { HlsPlayer } from './HlsPlayer';

interface ZonaPrivadaViewProps {
  privateChannels: Channel[];
  autoPlayOnSelect: boolean;
  parentalLockEnabled: boolean;
  onAddPrivateChannels: (channels: Channel[]) => void;
  onDeletePrivateChannel: (channelId: string) => void;
  onRecordWatch: (channel: Channel) => void;
  onLockAndExit: () => void;
  onBackHome: () => void;
}

export const ZonaPrivadaView: React.FC<ZonaPrivadaViewProps> = ({
  privateChannels,
  autoPlayOnSelect,
  parentalLockEnabled,
  onAddPrivateChannels,
  onDeletePrivateChannel,
  onRecordWatch,
  onLockAndExit,
  onBackHome,
}) => {
  const [selectedChannelId, setSelectedChannelId] = useState<string>(
    privateChannels[0]?.id || ''
  );
  const [mode, setMode] = useState<'single' | 'm3u'>('single');
  const [streamName, setStreamName] = useState('');
  const [streamUrl, setStreamUrl] = useState('');
  const [m3uTextOrUrl, setM3uTextOrUrl] = useState('');
  const [managerError, setManagerError] = useState<string | null>(null);
  const [managerSuccess, setManagerSuccess] = useState<string | null>(null);
  const [isLoadingM3u, setIsLoadingM3u] = useState(false);

  const activeChannel = useMemo(() => {
    return (
      privateChannels.find((ch) => ch.id === selectedChannelId) ||
      privateChannels[0] ||
      null
    );
  }, [privateChannels, selectedChannelId]);

  const handleSelectChannel = (ch: Channel) => {
    setSelectedChannelId(ch.id);
    onRecordWatch(ch);
  };

  const handleStep = (dir: -1 | 1) => {
    if (privateChannels.length === 0) return;
    const idx = privateChannels.findIndex((c) => c.id === activeChannel?.id);
    const nextIdx =
      idx === -1 ? 0 : (idx + dir + privateChannels.length) % privateChannels.length;
    handleSelectChannel(privateChannels[nextIdx]);
  };

  const handleAddSingleStream = (e: React.FormEvent) => {
    e.preventDefault();
    setManagerError(null);
    setManagerSuccess(null);

    let parsedUrl: URL | null = null;
    try {
      parsedUrl = new URL(streamUrl.trim());
    } catch {
      parsedUrl = null;
    }

    if (!isValidStreamUrl(streamUrl) || !parsedUrl || parsedUrl.protocol !== 'https:') {
      setManagerError('Ingresá una URL https:// válida (.m3u8 o .mp4) para evitar bloqueos de contenido mixto.');
      return;
    }

    const newChannel: Channel = {
      id: `priv-${Date.now()}`,
      name: streamName.trim() || 'Señal Privada (+18)',
      streamUrl: streamUrl.trim(),
      group: '+18',
      country: 'Privado',
      logoText: '+18',
      logoBg: 'linear-gradient(135deg, #4c0519 0%, #1f0410 100%)',
      isAdult: true,
      isCustom: true,
      description: 'Enlace privado agregado por el usuario',
    };

    onAddPrivateChannels([newChannel]);
    setSelectedChannelId(newChannel.id);
    setStreamName('');
    setStreamUrl('');
    setManagerSuccess(`"${newChannel.name}" agregado a tu Zona Privada.`);
  };

  const handleImportPrivateM3u = async (e: React.FormEvent) => {
    e.preventDefault();
    setManagerError(null);
    setManagerSuccess(null);

    const trimmed = m3uTextOrUrl.trim();
    if (new TextEncoder().encode(trimmed).byteLength > MAX_PLAYLIST_TEXT_BYTES) {
      setManagerError('El contenido M3U supera el límite de 5 MB.');
      return;
    }
    if (!trimmed) {
      setManagerError('Pegá una URL .m3u o contenido #EXTM3U.');
      return;
    }

    let rawContent = trimmed;
    if (isValidStreamUrl(trimmed) && !trimmed.includes('#EXTINF')) {
      const playlistUrl = new URL(trimmed);
      if (playlistUrl.protocol !== 'https:') {
        setManagerError('Ingresá una URL https:// válida para importar listas privadas de forma segura.');
        return;
      }
      setIsLoadingM3u(true);
      try {
        let res: Response | null = null;
        if (hasApiBackend()) {
          try {
            res = await fetch(resolveApiUrl(`/api/iptv/playlist?url=${encodeURIComponent(trimmed)}`));
          } catch {
            // Local Express proxy may be absent in native Capacitor/Smart TV runtimes.
          }
          if (res && !res.ok && res.status !== 404) {
            throw new Error(`El proxy rechazó la lista (HTTP ${res.status}).`);
          }
        }
        if (!res || res.status === 404) {
          res = await fetch(trimmed);
        }
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        rawContent = await readResponseTextBounded(res);
      } catch (err) {
        setIsLoadingM3u(false);
        setManagerError(err instanceof Error ? err.message : 'No se pudo descargar la lista .m3u privada.');
        return;
      }
      setIsLoadingM3u(false);
    }

    const parsed = parseM3uPlaylist(rawContent, '+18', 'Privado').map((ch, idx) => ({
      ...ch,
      id: `priv-m3u-${Date.now()}-${idx}`,
      group: '+18',
      isAdult: true,
      isCustom: true,
    }));

    if (parsed.length === 0) {
      setManagerError('No se encontraron URLs válidas dentro de la lista.');
      return;
    }

    onAddPrivateChannels(parsed);
    setSelectedChannelId(parsed[0].id);
    setM3uTextOrUrl('');
    setManagerSuccess(`Se importaron ${parsed.length} señales a Zona Privada.`);
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > MAX_PLAYLIST_TEXT_BYTES) {
      setManagerError('El archivo M3U supera el límite de 5 MB.');
      e.target.value = '';
      return;
    }
    try {
      const text = await file.text();
      setMode('m3u');
      setM3uTextOrUrl(text);
      setManagerError(null);
    } catch {
      setManagerError('No se pudo leer el archivo M3U seleccionado.');
    }
  };

  return (
    <div className="private-premium-shell private-premium-ultra-shell private-zone space-y-6 pb-20 md:pb-6">\n      <div className="private-premium-atmosphere" aria-hidden="true" />
      {/* Header Crimson Isolated Bar */}
      <div className="private-zone__hero relative flex flex-wrap items-center justify-between gap-4 overflow-hidden rounded-[28px] border border-rose-300/25 bg-gradient-to-r from-[#240512] via-[#31091c] to-[#100713] p-6 shadow-[0_24px_70px_rgba(130,12,52,.28)] sm:p-8">
        <div className="flex items-center gap-3.5">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-rose-500/50 bg-rose-500/20 text-rose-300 shadow-[0_0_18px_rgba(244,63,94,0.35)]">
            <Flame className="h-6 w-6" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="font-display text-xl font-extrabold tracking-tight text-white">
                Zona Privada (+18)
              </h1>
              <span className="rounded-full border border-fuchsia-400/50 bg-fuchsia-500/20 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-fuchsia-200">
                Catálogo Aislado • PIN Verificado
              </span>
            </div>
            <p className="mt-0.5 text-xs text-rose-200/75">
              Sección independiente protegida por tu PIN parental. Ningún enlace aparece en TV en Vivo ni Modo Cine.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={onBackHome}
            className="tv-focus inline-flex items-center gap-1.5 rounded-xl border border-white/20 bg-black/40 px-4 py-2 text-xs font-semibold text-slate-200 hover:border-rose-400 hover:text-white"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Inicio</span>
          </button>

          <button
            type="button"
            onClick={onLockAndExit}
            className="tv-focus inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-rose-600 to-pink-600 px-4 py-2 text-xs font-bold text-white shadow-[0_0_18px_rgba(244,63,94,0.45)] hover:from-rose-500 hover:to-pink-500"
          >
            <Lock className="h-3.5 w-3.5" />
            <span>{parentalLockEnabled ? 'Bloquear y salir (+18)' : 'Salir de Zona Privada'}</span>
          </button>
        </div>
      </div>

      {/* Dedicated Crimson HLS Player */}
      {activeChannel ? (
        <HlsPlayer
          channel={activeChannel}
          autoPlay={autoPlayOnSelect}
          isLive
          compactStage
          variant="crimson"
          onPrev={() => handleStep(-1)}
          onNext={() => handleStep(1)}
        />
      ) : (
        <div className="private-zone__empty relative overflow-hidden rounded-[28px] border border-rose-300/20 bg-[#14040c]/90 p-10 text-center sm:p-14">
          <ShieldAlert className="mx-auto mb-3 h-8 w-8 text-rose-400" />
          <p className="font-display text-base font-bold text-white">
            No hay señales en tu Zona Privada
          </p>
          <p className="mt-1 text-xs text-rose-200/70">
            Agregá abajo un enlace .m3u8 o lista .m3u privada para reproducirlo aquí.
          </p>
        </div>
      )}

      {/* Private Streams Grid */}
      <section aria-label="Canales y enlaces privados" className="private-zone__library space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-sm font-bold uppercase tracking-wider text-rose-200">
            Señales Privadas Disponibles ({privateChannels.length})
          </h2>
        </div>

        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
          {privateChannels.map((ch, index) => {
            const isActive = activeChannel?.id === ch.id;
            return (
              <div
                key={ch.id}
                data-private-index={index % 6}
                className={`private-zone__channel group relative flex items-center justify-between gap-3 rounded-2xl border p-4 transition ${isActive ? 'is-active' : ''}`}
              >
                <button
                  type="button"
                  onClick={() => handleSelectChannel(ch)}
                  aria-label={`Reproducir ${ch.name}`}
                  aria-pressed={isActive}
                  className="private-zone__channel-select tv-focus flex min-h-16 min-w-0 flex-1 items-center gap-3 rounded-xl text-left"
                >
                  <span className="private-zone__channel-icon flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-rose-200/25 bg-black/35 text-rose-200 shadow-lg">
                    {isActive ? <Play className="h-4 w-4 fill-current" /> : <Tv className="h-5 w-5" />}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="private-zone__channel-kicker block text-[9px] font-extrabold uppercase tracking-[0.22em] text-rose-200/80">
                      {isActive ? 'Reproduciendo ahora' : 'Colección privada'}
                    </span>
                    <strong className="mt-1 block truncate font-display text-sm font-extrabold text-white">{ch.name}</strong>
                    <span className="mt-1 block truncate text-[11px] text-rose-100/75">
                      {ch.description || '+18 Privado'}
                    </span>
                  </span>
                </button>

                {ch.isCustom && (
                  <button
                    type="button"
                    onClick={() => onDeletePrivateChannel(ch.id)}
                    aria-label={`Eliminar ${ch.name}`}
                    className="private-zone__channel-delete tv-focus relative z-10 flex min-h-12 min-w-12 shrink-0 items-center justify-center rounded-xl border border-rose-200/25 bg-black/30 p-2.5 text-rose-200 transition hover:border-rose-300/70 hover:bg-rose-600/40 hover:text-white"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Dedicated Private Stream / M3U Manager */}
      <section
        aria-label="Gestor de enlaces privados"
        className="private-zone__manager relative overflow-hidden rounded-[28px] border border-rose-300/20 bg-[#100711]/95 p-5 shadow-[0_24px_70px_rgba(130,12,52,.18)] sm:p-7"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <ListPlus className="h-5 w-5 text-rose-400" />
            <div>
              <h2 className="font-display text-base font-bold text-white">
                Gestor de Enlaces Privados (+18)
              </h2>
              <p className="text-xs text-rose-200/70">
                Guardá tus streams .m3u8 o listas .m3u privadas directamente en esta sección aislada.
              </p>
            </div>
          </div>

          <div className="flex rounded-xl border border-rose-500/35 bg-black/40 p-1 text-xs font-semibold">
            <button
              type="button"
              onClick={() => {
                setMode('single');
                setManagerError(null);
              }}
              aria-pressed={mode === 'single'}
              className={`tv-focus min-h-11 rounded-lg px-4 py-2.5 transition ${
                mode === 'single' ? 'bg-rose-600 text-white' : 'text-rose-200/75 hover:text-white'
              }`}
            >
              Enlace Individual
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('m3u');
                setManagerError(null);
              }}
              aria-pressed={mode === 'm3u'}
              className={`tv-focus min-h-11 rounded-lg px-4 py-2.5 transition ${
                mode === 'm3u' ? 'bg-rose-600 text-white' : 'text-rose-200/75 hover:text-white'
              }`}
            >
              Lista .M3U / Archivo
            </button>
          </div>
        </div>

        {managerError && (
          <p className="mt-4 rounded-xl border border-rose-400/50 bg-rose-950/70 px-4 py-2.5 text-xs font-semibold text-rose-200">
            {managerError}
          </p>
        )}
        {managerSuccess && (
          <p className="mt-4 rounded-xl border border-emerald-400/45 bg-emerald-950/50 px-4 py-2.5 text-xs font-semibold text-emerald-200">
            {managerSuccess}
          </p>
        )}

        {mode === 'single' ? (
          <form onSubmit={handleAddSingleStream} className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-12">
            <input
              type="text"
              value={streamName}
              onChange={(e) => setStreamName(e.target.value)}
              aria-label="Nombre de la señal privada"
              placeholder="Nombre de la señal (ej: Canal Privado HD)"
              className="sm:col-span-4 rounded-xl border border-rose-500/40 bg-black/50 px-3.5 py-2.5 text-sm text-white placeholder:text-rose-200/40 focus:border-rose-400 focus:outline-none"
            />
            <input
              type="url"
              value={streamUrl}
              onChange={(e) => setStreamUrl(e.target.value)}
              aria-label="URL HTTPS de la señal privada"
              placeholder="https://servidor.com/stream.m3u8"
              required
              className="sm:col-span-6 rounded-xl border border-rose-500/40 bg-black/50 px-3.5 py-2.5 text-sm text-white placeholder:text-rose-200/40 focus:border-rose-400 focus:outline-none"
            />
            <button
              type="submit"
              className="tv-focus sm:col-span-2 inline-flex items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-rose-600 to-pink-600 px-4 py-2.5 text-xs font-bold text-white hover:from-rose-500 hover:to-pink-500"
            >
              <Plus className="h-4 w-4" />
              <span>Agregar</span>
            </button>
          </form>
        ) : (
          <form onSubmit={handleImportPrivateM3u} className="mt-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <label className="text-xs font-medium text-rose-200/80">
                Pegá URL de lista .m3u o contenido #EXTM3U:
              </label>
              <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-rose-500/45 bg-rose-950/60 px-3 py-1.5 text-xs font-semibold text-rose-200 hover:text-white">
                <Upload className="h-3.5 w-3.5" />
                <span>Subir .m3u</span>
                <input
                  type="file"
                  accept=".m3u,.m3u8,.txt"
                  onChange={handleFileUpload}
                  className="hidden"
                />
              </label>
            </div>
            <textarea
              rows={4}
              value={m3uTextOrUrl}
              onChange={(e) => setM3uTextOrUrl(e.target.value)}
              placeholder={'https://mi-lista-privada.m3u\n#EXTM3U\n#EXTINF:-1,Canal Privado\nhttps://...m3u8'}
              className="w-full rounded-xl border border-rose-500/40 bg-black/50 p-3 font-mono text-xs text-white placeholder:text-rose-200/40 focus:border-rose-400 focus:outline-none"
            />
            <button
              type="submit"
              disabled={isLoadingM3u}
              className="tv-focus inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-rose-600 to-pink-600 px-5 py-2.5 text-xs font-bold text-white disabled:opacity-60"
            >
              <Plus className="h-4 w-4" />
              <span>{isLoadingM3u ? 'Cargando lista...' : 'Importar a Zona Privada'}</span>
            </button>
          </form>
        )}
      </section>
    </div>
  );
};

export default ZonaPrivadaView;
