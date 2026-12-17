import React, { useState } from 'react';
import { CheckCircle2, Link2, Loader2, X } from 'lucide-react';
import { Channel } from '../types/tv';
import { isValidStreamUrl, parseM3uPlaylist } from '../utils/m3uParser';
import { hasApiBackend, resolveApiUrl } from '../utils/apiConfig';
import { readResponseTextBounded } from '../utils/boundedResponseText';
import { decodeUriComponentSafely } from '../utils/validation';

interface ImportM3uModalProps {
  onImportChannels: (channels: Channel[]) => void;
  onClose: () => void;
}

type ImportStage = 'idle' | 'downloading' | 'analyzing' | 'processing' | 'verifying' | 'complete';

const STAGE_LABELS: Record<Exclude<ImportStage, 'idle' | 'complete'>, string> = {
  downloading: 'Descargando la lista desde la URL…',
  analyzing: 'Analizando el formato M3U / M3U8…',
  processing: 'Procesando canales, países y categorías…',
  verifying: 'Validando HTTPS, duplicados y metadatos…',
};

async function fetchPlaylistText(url: string): Promise<string> {
  let response: Response | null = null;
  if (hasApiBackend()) {
    try {
      response = await fetch(resolveApiUrl(`/api/iptv/playlist?url=${encodeURIComponent(url)}`));
    } catch {
      // A native Capacitor/Smart TV build may not reach the proxy.
    }
    if (response && !response.ok && response.status !== 404) {
      let detail = '';
      try {
        const payload = (await response.json()) as { error?: string };
        detail = payload.error || '';
      } catch {
        // Ignore JSON parse errors.
      }
      throw new Error(detail || `El proxy rechazó la lista (HTTP ${response.status}).`);
    }
  }
  if (!response || response.status === 404) {
    response = await fetch(url);
  }
  if (!response.ok) throw new Error(`No se pudo descargar la lista (HTTP ${response.status}).`);
  return readResponseTextBounded(response);
}

function createDirectChannel(url: string): Channel {
  const parsed = new URL(url);
  const name = parsed.pathname.split('/').filter(Boolean).pop()?.replace(/\.(m3u8?|mp4|webm)$/i, '').replace(/[-_]/g, ' ') || 'Canal personalizado';
  return {
    id: `custom-${Date.now()}`,
    name: decodeUriComponentSafely(name).slice(0, 80),
    country: 'Sin país',
    group: 'Canal individual',
    logoText: name.slice(0, 8),
    streamUrl: url,
    isCustom: true,
    description: 'Señal agregada mediante URL',
  };
}

export const ImportM3uModal: React.FC<ImportM3uModalProps> = ({ onImportChannels, onClose }) => {
  const [remoteUrl, setRemoteUrl] = useState('');
  const [stage, setStage] = useState<ImportStage>('idle');
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [importedCount, setImportedCount] = useState(0);

  const handleImport = async (event: React.FormEvent) => {
    event.preventDefault();
    const cleaned = remoteUrl.trim();
    if (!isValidStreamUrl(cleaned) || new URL(cleaned).protocol !== 'https:') {
      setError('Ingresá una URL HTTPS válida para evitar bloqueos de contenido mixto.');
      return;
    }

    setError(null);
    setProgress(8);
    setStage('downloading');

    try {
      const content = await fetchPlaylistText(cleaned);
      setProgress(38);
      setStage('analyzing');

      const hasChannelEntries = /#EXTINF:/i.test(content);
      const looksLikeM3u = /^\s*#EXTM3U/i.test(content) || hasChannelEntries;
      if (!looksLikeM3u) {
        throw new Error('La URL no devolvió una lista M3U/M3U8 ni un manifiesto de video reconocido.');
      }

      setProgress(55);
      setStage('processing');

      let channels: Channel[];
      if (hasChannelEntries) {
        channels = parseM3uPlaylist(content, 'Otros', 'Sin país').map((channel) => ({
          ...channel,
          isCustom: true,
        }));
      } else if (/\.m3u8?(?:[?#]|$)/i.test(cleaned) || /#EXT-X-(?:STREAM-INF|TARGETDURATION|MEDIA-SEQUENCE)/i.test(content)) {
        channels = [createDirectChannel(cleaned)];
      } else {
        throw new Error('La lista no contiene entradas #EXTINF con canales válidos.');
      }

      setProgress(82);
      setStage('verifying');

      const seen = new Set<string>();
      const verified = channels.filter((channel) => {
        if (!isValidStreamUrl(channel.streamUrl)) return false;
        const url = new URL(channel.streamUrl);
        if (url.protocol !== 'https:') return false;
        url.hash = '';
        const key = url.toString();
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      });

      if (verified.length === 0) {
        throw new Error('No se encontraron canales con enlaces HTTPS compatibles. Revisá que la lista tenga direcciones reproducibles.');
      }

      setProgress(100);
      onImportChannels(verified);
      setImportedCount(verified.length);
      setStage('complete');
    } catch (cause) {
      setStage('idle');
      setProgress(0);
      setError(cause instanceof Error ? cause.message : 'No se pudo procesar la lista. Verificá la URL e intentá nuevamente.');
    }
  };

  const isBusy = stage !== 'idle' && stage !== 'complete';

  return (
    <div role="dialog" aria-modal="true" aria-labelledby="import-m3u-title" onKeyDown={(event) => {
    if (event.key === 'Escape' || event.key === 'BrowserBack' || event.key === 'GoBack') {
      event.preventDefault();
      event.stopPropagation();
      if (!isBusy) onClose();
    }
  }} className="m3u-premium-overlay fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm">
      <div className="m3u-premium-dialog miltv-panel w-full max-w-lg rounded-2xl p-6">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 id="import-m3u-title" className="font-display text-lg font-bold text-white">Cargar listas M3U / M3U8</h2>
            <p className="mt-1 text-xs leading-relaxed text-[var(--text-secondary)]">Pegá la URL de tu lista. MILTVPLUS analiza el formato y los metadatos y valida HTTPS y duplicados antes de agregar los canales.</p>
          </div>
          <button type="button" onClick={onClose} aria-label="Cerrar" disabled={isBusy} className="rounded-lg p-1.5 text-slate-300 hover:bg-white/10 disabled:opacity-40"><X className="h-4 w-4" /></button>
        </div>

        {stage === 'complete' ? (
          <div className="mt-6 space-y-4 text-center">
            <CheckCircle2 className="mx-auto h-12 w-12 text-emerald-400" />
            <div>
              <h3 className="font-display text-base font-bold text-white">Importación completada</h3>
              <p className="mt-1 text-sm text-slate-300">{importedCount.toLocaleString('es-AR')} canales agregados. Se validaron el formato M3U, los enlaces HTTPS y los duplicados; esto no garantiza que cada señal esté emitiendo ni que pueda reproducirse en todos los dispositivos.</p>
            </div>
            <div className="h-2 overflow-hidden rounded-full bg-slate-800"><div className="h-full w-full rounded-full bg-gradient-to-r from-[#2589FF] to-[#00E5FF]" /></div>
            <button type="button" onClick={onClose} className="w-full rounded-xl miltv-active-btn px-5 py-3 text-sm font-semibold text-white">Listo</button>
          </div>
        ) : (
          <form onSubmit={handleImport} className="mt-5 space-y-4">
            <div>
              <label htmlFor="m3u-url" className="block text-xs font-medium text-slate-200">URL de la lista</label>
              <div className="mt-1.5 flex items-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[#07111D] px-3 py-3">
                <Link2 className="h-4 w-4 shrink-0 text-[var(--accent-cyan)]" />
                <input id="m3u-url" type="url" value={remoteUrl} onChange={(event) => setRemoteUrl(event.target.value)} placeholder="https://servidor.com/lista.m3u" disabled={isBusy} autoFocus required className="w-full bg-transparent text-sm text-white placeholder:text-slate-500 focus:outline-none disabled:opacity-60" />
              </div>
              <p className="mt-2 text-[10px] leading-relaxed text-slate-400">Acepta listas M3U y M3U8 accesibles por HTTPS. Los canales se separan según los metadatos de país y categoría incluidos en la lista.</p>
            </div>

            {isBusy && (
              <div className="space-y-2 rounded-xl border border-[var(--border-neon)]/50 bg-[#06132e]/70 p-3" aria-live="polite">
                <div className="flex items-center justify-between gap-3 text-xs text-slate-200">
                  <span className="inline-flex items-center gap-2"><Loader2 className="h-3.5 w-3.5 animate-spin text-[var(--accent-cyan)]" />{STAGE_LABELS[stage as keyof typeof STAGE_LABELS]}</span>
                  <span className="font-mono tabular-nums">{progress}%</span>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-slate-800"><div className="h-full rounded-full bg-gradient-to-r from-[#2589FF] to-[#00E5FF] transition-[width] duration-300" style={{ width: `${progress}%` }} /></div>
              </div>
            )}

            {error && <p role="alert" className="text-xs font-semibold text-red-400">{error}</p>}

            <div className="flex justify-end gap-3">
              <button type="button" onClick={onClose} disabled={isBusy} className="rounded-xl border border-[var(--border-subtle)] px-4 py-2 text-xs font-semibold text-slate-300 disabled:opacity-40">Cancelar</button>
              <button type="submit" disabled={isBusy || !remoteUrl.trim()} className="inline-flex items-center gap-2 rounded-xl miltv-active-btn px-5 py-2.5 text-xs font-semibold text-white disabled:opacity-50">
                {isBusy && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                <span>{isBusy ? 'Procesando lista…' : 'Analizar e importar'}</span>
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
