import React, { useEffect, useMemo, useState } from 'react';
import { AlertCircle, Film, Loader2, Radio, Search, Tv, X } from 'lucide-react';
import type { Channel, CineItem } from '../types/tv';
import type { RadioStation } from '../services/radioService';
import { fetchRadioStations } from '../services/radioService';
import { fetchTmdbCatalog } from '../services/tmdbService';
import { createChannelSearchIndex, searchChannelIndex } from '../utils/globalSearch';

interface GlobalSearchModalProps {
  channels: Channel[];
  countryCode?: string;
  countryLabel: string;
  onClose: () => void;
  onOpenChannel: (channel: Channel) => void;
  onOpenCineItem: (item: CineItem) => void;
  onOpenRadioStation: (station: RadioStation) => void;
}

const GlobalSearchModal: React.FC<GlobalSearchModalProps> = ({
  channels,
  countryCode,
  countryLabel,
  onClose,
  onOpenChannel,
  onOpenCineItem,
  onOpenRadioStation,
}) => {
  const [query, setQuery] = useState('');
  const [cineResults, setCineResults] = useState<CineItem[]>([]);
  const [radioResults, setRadioResults] = useState<RadioStation[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [cineConfigured, setCineConfigured] = useState<boolean | null>(null);
  const [cineError, setCineError] = useState<string | null>(null);
  const [radioError, setRadioError] = useState<string | null>(null);
  const channelIndex = useMemo(() => createChannelSearchIndex(channels), [channels]);
  const channelResults = useMemo(() => searchChannelIndex(channelIndex, query, 6), [channelIndex, query]);
  const normalizedQuery = query.trim();

  useEffect(() => {
    const term = query.trim();
    if (term.length < 2) {
      setCineResults([]);
      setRadioResults([]);
      setCineConfigured(null);
      setCineError(null);
      setRadioError(null);
      setIsLoading(false);
      return;
    }

    const controller = new AbortController();
    setIsLoading(true);
    setCineResults([]);
    setRadioResults([]);
    setCineConfigured(null);
    setCineError(null);
    setRadioError(null);
    const timeout = window.setTimeout(() => {
      void Promise.allSettled([
        fetchTmdbCatalog('Todo', term, 1, controller.signal, countryCode),
        fetchRadioStations({ search: term, limit: 8, signal: controller.signal, timeoutMs: 10000 }),
      ]).then(([cineResult, radioResult]) => {
        if (controller.signal.aborted) return;

        if (cineResult.status === 'fulfilled') {
          setCineConfigured(cineResult.value.configured);
          setCineError(cineResult.value.error || null);
          setCineResults(cineResult.value.items.filter((item) => !item.isAdult).slice(0, 6));
        } else {
          setCineConfigured(false);
          setCineError('No se pudo consultar el catálogo de cine.');
          setCineResults([]);
        }

        if (radioResult.status === 'fulfilled') {
          setRadioResults(radioResult.value
            .filter((station) => !(station.tags || []).some((tag) => /adult|xxx|porn|erotic/i.test(tag)))
            .slice(0, 6));
          setRadioError(null);
        } else {
          setRadioResults([]);
          setRadioError('El directorio de radios no respondió. Intentá nuevamente.');
        }
        setIsLoading(false);
      });
    }, 280);

    return () => {
      window.clearTimeout(timeout);
      controller.abort();
    };
  }, [query, countryCode]);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      const target = event.target;
      const backspaceCloses = event.key === 'Backspace' && !(target instanceof HTMLInputElement && target.value.length > 0);
      if (['Escape', 'BrowserBack', 'GoBack'].includes(event.key) || backspaceCloses) {
        event.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  const safeImage = (value?: string) => value?.startsWith('https://') ? value : undefined;

  return (
    <div className="fixed inset-0 z-[120] flex items-start justify-center overflow-y-auto bg-[#020817]/85 px-3 py-6 backdrop-blur-md sm:items-center sm:px-6" onClick={onClose}>
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="global-search-title"
        className="w-full max-w-6xl overflow-hidden rounded-[26px] border border-white/10 bg-[#07152b] shadow-[0_30px_120px_rgba(0,0,0,.65)]"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="border-b border-white/10 p-4 sm:p-5">
          <div className="flex items-center gap-3">
            <Search className="h-5 w-5 shrink-0 text-cyan-300" aria-hidden="true" />
            <label id="global-search-title" className="sr-only">Buscar en MILTVPLUS</label>
            <input
              autoFocus
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Buscar canales, películas, series y radios..."
              aria-label="Buscar en MILTVPLUS"
              className="min-w-0 flex-1 bg-transparent text-base font-semibold text-white outline-none placeholder:text-slate-500 sm:text-lg"
            />
            {query && <button type="button" onClick={() => setQuery('')} className="rounded-lg px-2 py-1 text-xs font-bold text-slate-400 hover:bg-white/10 hover:text-white">Limpiar</button>}
            <button type="button" onClick={onClose} aria-label="Cerrar búsqueda" className="tv-focus flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/5 text-slate-300 hover:bg-white/10 hover:text-white"><X className="h-5 w-5" /></button>
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-2 text-[10px] font-bold uppercase tracking-[.12em] text-slate-500">
            <span className="rounded-full bg-cyan-300/10 px-2.5 py-1 text-cyan-200">TV · Cine · Radio</span>
            <span className="rounded-full bg-white/5 px-2.5 py-1">Catálogo TV: {countryLabel}</span>
            <span className="ml-auto hidden sm:inline">Ctrl + K para abrir · Esc para cerrar</span>
          </div>
        </div>

        <div className="max-h-[72vh] overflow-y-auto p-4 sm:p-5">
          {normalizedQuery.length < 2 ? (
            <div className="flex min-h-40 flex-col items-center justify-center gap-3 text-center">
              <Search className="h-8 w-8 text-cyan-300/70" />
              <p className="text-sm font-bold text-white">Encontrá contenido en toda la aplicación</p>
              <p className="max-w-md text-xs leading-5 text-slate-400">Escribí al menos dos caracteres para buscar en los canales cargados, el catálogo de cine disponible y el directorio de radios.</p>
            </div>
          ) : (
            <>
              {isLoading && <div className="mb-4 flex items-center gap-2 text-xs font-semibold text-cyan-200"><Loader2 className="h-4 w-4 animate-spin" /> Buscando en TV, Cine y Radio...</div>}
              <div className="grid gap-5 md:grid-cols-3">
                <section aria-label="Resultados de TV en Vivo" className="min-w-0">
                  <h3 className="mb-3 flex items-center gap-2 text-xs font-black uppercase tracking-[.16em] text-cyan-200"><Tv className="h-4 w-4" /> TV en Vivo <span className="ml-auto text-slate-500">{channelResults.length}</span></h3>
                  <div className="space-y-2">
                    {channelResults.map((channel) => (
                      <button key={channel.id} type="button" onClick={() => { onOpenChannel(channel); onClose(); }} className="tv-focus flex w-full items-center gap-3 rounded-xl border border-white/5 bg-white/[.025] p-2.5 text-left transition hover:border-cyan-300/40 hover:bg-cyan-300/[.06]">
                        <span className="relative flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-white/5 text-cyan-200"><Tv className="h-5 w-5" />{safeImage(channel.logoUrl) && <img src={safeImage(channel.logoUrl)} alt="" loading="lazy" referrerPolicy="no-referrer" className="absolute inset-0 h-full w-full object-contain" onError={(event) => event.currentTarget.remove()} />}</span>
                        <span className="min-w-0 flex-1"><span className="block truncate text-xs font-extrabold text-white">{channel.name}</span><span className="mt-1 block truncate text-[10px] text-slate-400">{channel.country || 'Sin país'} · {channel.group}</span></span>
                      </button>
                    ))}
                    {!channelResults.length && <p className="rounded-xl border border-dashed border-white/10 p-3 text-[11px] leading-5 text-slate-500">Sin coincidencias en el catálogo TV cargado. Elegí «Todos los países» para ampliar la búsqueda.</p>}
                  </div>
                </section>

                <section aria-label="Resultados de Modo Cine" className="min-w-0">
                  <h3 className="mb-3 flex items-center gap-2 text-xs font-black uppercase tracking-[.16em] text-violet-200"><Film className="h-4 w-4" /> Modo Cine <span className="ml-auto text-slate-500">{cineResults.length}</span></h3>
                  <div className="space-y-2">
                    {cineResults.map((item) => (
                      <button key={item.id} type="button" onClick={() => { onOpenCineItem(item); onClose(); }} className="tv-focus flex w-full items-center gap-3 rounded-xl border border-white/5 bg-white/[.025] p-2.5 text-left transition hover:border-violet-300/40 hover:bg-violet-300/[.06]">
                        <span className="relative flex h-12 w-9 shrink-0 items-center justify-center overflow-hidden rounded-md bg-white/5 text-violet-200"><Film className="h-5 w-5" />{safeImage(item.posterUrl) && <img src={safeImage(item.posterUrl)} alt="" loading="lazy" referrerPolicy="no-referrer" className="absolute inset-0 h-full w-full object-cover" onError={(event) => event.currentTarget.remove()} />}</span>
                        <span className="min-w-0 flex-1"><span className="block truncate text-xs font-extrabold text-white">{item.title}</span><span className="mt-1 block truncate text-[10px] text-slate-400">{item.kind} · {item.year || 'Año sin dato'}</span></span>
                      </button>
                    ))}
                    {!cineResults.length && cineConfigured === false && <p className="rounded-xl border border-dashed border-white/10 p-3 text-[11px] leading-5 text-slate-500">{cineError || 'El catálogo de Modo Cine no está conectado; no se muestran resultados inventados.'}</p>}
                    {!cineResults.length && cineConfigured === true && !cineError && !isLoading && <p className="rounded-xl border border-dashed border-white/10 p-3 text-[11px] leading-5 text-slate-500">No se encontraron películas o series.</p>}
                    {cineError && cineConfigured !== false && <p className="mt-2 flex items-center gap-1.5 text-[10px] text-amber-300"><AlertCircle className="h-3.5 w-3.5" /> {cineError}</p>}
                  </div>
                </section>

                <section aria-label="Resultados de Radio" className="min-w-0">
                  <h3 className="mb-3 flex items-center gap-2 text-xs font-black uppercase tracking-[.16em] text-emerald-200"><Radio className="h-4 w-4" /> Radios <span className="ml-auto text-slate-500">{radioResults.length}</span></h3>
                  <div className="space-y-2">
                    {radioResults.map((station) => (
                      <button key={station.stationuuid} type="button" onClick={() => { onOpenRadioStation(station); onClose(); }} className="tv-focus flex w-full items-center gap-3 rounded-xl border border-white/5 bg-white/[.025] p-2.5 text-left transition hover:border-emerald-300/40 hover:bg-emerald-300/[.06]">
                        <span className="relative flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-white/5 text-emerald-200"><Radio className="h-5 w-5" />{safeImage(station.favicon) && <img src={safeImage(station.favicon)} alt="" loading="lazy" referrerPolicy="no-referrer" className="absolute inset-0 h-full w-full object-contain" onError={(event) => event.currentTarget.remove()} />}</span>
                        <span className="min-w-0 flex-1"><span className="block truncate text-xs font-extrabold text-white">{station.name}</span><span className="mt-1 block truncate text-[10px] text-slate-400">{station.country || 'Global'} · {(station.tags || []).slice(0, 2).join(', ') || 'Radio'}</span></span>
                      </button>
                    ))}
                    {!radioResults.length && radioError && <p className="rounded-xl border border-dashed border-white/10 p-3 text-[11px] leading-5 text-amber-300">{radioError}</p>}
                    {!radioResults.length && !radioError && !isLoading && <p className="rounded-xl border border-dashed border-white/10 p-3 text-[11px] leading-5 text-slate-500">No se encontraron emisoras.</p>}
                  </div>
                </section>
              </div>
              {!isLoading && !channelResults.length && !cineResults.length && !radioResults.length && !cineError && !radioError && cineConfigured !== false && <p className="mt-5 text-center text-xs text-slate-500">No hay resultados para «{normalizedQuery}».</p>}
            </>
          )}
        </div>
      </section>
    </div>
  );
};

export default GlobalSearchModal;
