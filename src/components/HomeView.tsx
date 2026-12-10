import React, { useEffect, useState } from 'react';
import { Baby, Clock3, Film, Info, Music2, Play, ShieldCheck, Sparkles, Star, Trophy, Tv } from 'lucide-react';
import { Channel } from '../types/tv';
import { ChannelBrandMark } from './ChannelBrandMark';
import { TarjetaAccesoRestringido } from './TarjetaAccesoRestringido';
import cinemaBackdrop from '../assets/images/channel_cinema_backdrop_1796848328139.jpg';

interface HomeViewProps {
  favoritesCount: number;
  featuredChannels: Channel[];
  recentChannels: Channel[];
  recommendedChannels: Channel[];
  onPlayFeaturedChannel: (channel: Channel) => void;
  onOpenCine: () => void;
  onOpenSports: () => void;
  onOpenKids: () => void;
  onOpenMusic: () => void;
  onVerifyPin: (pin: string) => Promise<{ valid: boolean; error?: string }>;
  parentalLockEnabled: boolean;
  isAdultUnlocked: boolean;
  privateCount: number;
  onStartWatching: () => void;
  onMoreInfo: () => void;
  onOpenFavorites: () => void;
  onOpenImportModal: () => void;
  onOpenPrivacyControls: () => void;
  onUnlockAndOpenZonaPrivada: () => void;
  onOpenZonaPrivada: () => void;
  onLockAdultSession: () => void;
}

interface HeroSlide {
  title: string;
  subtitlePrefix: string;
  subtitleHighlight: string;
  description: string;
  accentGradient: string;
}

const HERO_SLIDES: HeroSlide[] = [
  {
    title: 'MILTVPLUS',
    subtitlePrefix: 'TV en Vivo · Modo Cine ·',
    subtitleHighlight: 'Zona Privada',
    description:
      'Accedé directo a tus canales en vivo desde TV en Vivo, estrenos TMDB en Modo Cine y listas guardadas en Favoritos.',
    accentGradient:
      'linear-gradient(125deg, rgba(6, 22, 62, 0.94) 0%, rgba(18, 42, 112, 0.86) 48%, rgba(88, 28, 135, 0.74) 100%)',
  },
  {
    title: 'CONTROL TOTAL',
    subtitlePrefix: 'Tu centro privado con',
    subtitleHighlight: 'sincronización real',
    description:
      'Guardá tus canales favoritos, historial de reproducción y bloqueo parental con PIN directamente en tu cuenta.',
    accentGradient:
      'linear-gradient(125deg, rgba(4, 24, 68, 0.94) 0%, rgba(0, 112, 204, 0.76) 55%, rgba(14, 116, 144, 0.78) 100%)',
  },
  {
    title: 'NAVEGACIÓN CON CONTROL',
    subtitlePrefix: 'Controles preparados para',
    subtitleHighlight: 'teclado y mando',
    description:
      'Recorré las secciones con flechas del teclado o controles compatibles. La compatibilidad de cada televisor se valida por plataforma.',
    accentGradient:
      'linear-gradient(125deg, rgba(24, 10, 56, 0.94) 0%, rgba(107, 33, 168, 0.78) 55%, rgba(30, 58, 138, 0.82) 100%)',
  },
];

export const HomeView: React.FC<HomeViewProps> = ({
  favoritesCount,
  featuredChannels,
  recentChannels,
  recommendedChannels,
  onPlayFeaturedChannel,
  onOpenCine,
  onOpenSports,
  onOpenKids,
  onOpenMusic,
  onVerifyPin,
  parentalLockEnabled,
  isAdultUnlocked,
  privateCount,
  onStartWatching,
  onMoreInfo,
  onOpenFavorites,
  onOpenImportModal,
  onOpenPrivacyControls,
  onUnlockAndOpenZonaPrivada,
  onOpenZonaPrivada,
  onLockAdultSession,
}) => {
  const [slideIndex, setSlideIndex] = useState(0);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setSlideIndex((prev) => (prev + 1) % HERO_SLIDES.length);
    }, 6500);
    return () => window.clearInterval(timer);
  }, []);

  const currentSlide = HERO_SLIDES[slideIndex];

  return (
    <div className="space-y-6 pb-20 md:pb-6">
      {/* Main Hero Banner */}
      <section
        aria-label="Destacado principal"
        style={{ background: `${currentSlide.accentGradient}, url(${cinemaBackdrop}) center / cover no-repeat` }}
        className="miltv-panel relative min-h-[260px] overflow-hidden rounded-2xl p-6 shadow-[0_0_32px_rgba(0,163,255,0.18)] sm:min-h-[285px] sm:p-8 lg:p-9"
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#030817]/95 via-[#06132c]/75 to-[#08091d]/25"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-16 -top-24 h-72 w-72 rounded-full bg-cyan-400/10 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-24 right-1/4 h-64 w-64 rounded-full bg-violet-500/15 blur-3xl"
        />

        <div className="relative z-10 max-w-xl">
          <h1 className="font-display text-4xl font-extrabold italic tracking-tight text-white sm:text-5xl">
            {currentSlide.title}
          </h1>

          <p className="mt-2 font-display text-xl font-bold italic text-white sm:text-2xl">
            {currentSlide.subtitlePrefix}{' '}
            <span style={{ color: 'var(--accent-cyan)' }}>{currentSlide.subtitleHighlight}</span>
          </p>

          <p className="mt-2.5 max-w-md text-sm text-slate-200/90">{currentSlide.description}</p>

          <div className="mt-6 flex flex-wrap items-center gap-3.5">
            <button
              type="button"
              onClick={onStartWatching}
              className="tv-focus inline-flex items-center gap-2 rounded-full px-6 py-2.5 text-sm font-semibold text-white miltv-active-btn transition hover:scale-[1.02]"
            >
              <Play className="h-4 w-4 fill-white" />
              <span>Empezar a ver</span>
            </button>

            <button
              type="button"
              onClick={onMoreInfo}
              className="tv-focus inline-flex items-center gap-2 rounded-full border border-white/45 bg-white/5 px-5 py-2.5 text-sm font-medium text-white transition hover:bg-white/15"
            >
              <Info className="h-4 w-4" />
              <span>Más información</span>
            </button>
          </div>
        </div>

        <div className="relative z-10 mt-6 flex items-center justify-end gap-2 lg:mt-0">
          {HERO_SLIDES.map((slide, idx) => (
            <button
              key={slide.title}
              type="button"
              onClick={() => setSlideIndex(idx)}
              aria-label={`Diapositiva ${idx + 1}: ${slide.title}`}
              className={`h-2.5 rounded-full transition-all ${
                idx === slideIndex
                  ? 'w-5 bg-[var(--accent-cyan)] shadow-[0_0_10px_var(--accent-cyan)]'
                  : 'w-2.5 bg-white/35 hover:bg-white/60'
              }`}
            />
          ))}
        </div>
      </section>

      {/* Shortcuts matching the MILTVPLUS reference screen */}
      <section aria-label="Accesos principales" className="space-y-4">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-5">
          {[
            { label: 'TV EN VIVO', detail: 'Canales en directo', icon: Tv, action: onStartWatching, tone: 'border-cyan-400/50 from-cyan-500/20 to-blue-950/80' },
            { label: 'MODO CINE', detail: 'Películas y series', icon: Film, action: onOpenCine, tone: 'border-violet-400/50 from-violet-500/20 to-indigo-950/80' },
            { label: 'DEPORTES', detail: 'Todo el deporte', icon: Trophy, action: onOpenSports, tone: 'border-emerald-400/50 from-emerald-500/20 to-emerald-950/80' },
            { label: 'INFANTIL', detail: 'Diversión para niños', icon: Baby, action: onOpenKids, tone: 'border-amber-400/50 from-amber-500/20 to-orange-950/80' },
            { label: 'MÚSICA', detail: 'Siempre con vos', icon: Music2, action: onOpenMusic, tone: 'border-fuchsia-400/50 from-fuchsia-500/20 to-purple-950/80' },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.label}
                type="button"
                onClick={item.action}
                className={`tv-focus group relative min-h-28 overflow-hidden rounded-2xl border bg-gradient-to-br ${item.tone} p-4 text-left shadow-[0_0_18px_rgba(0,163,255,0.12)] transition hover:-translate-y-1 hover:shadow-[0_0_24px_rgba(0,163,255,0.24)]`}
              >
                <Icon className="mb-3 h-7 w-7 text-white drop-shadow-[0_0_8px_currentColor]" />
                <span className="block font-display text-sm font-extrabold tracking-wide text-white">{item.label}</span>
                <span className="mt-0.5 block text-[11px] text-slate-300">{item.detail}</span>
              </button>
            );
          })}
        </div>
      </section>

      {recentChannels.length > 0 && (
        <section aria-label="Canales vistos recientemente" className="miltv-panel rounded-2xl p-4 sm:p-5">
          <div className="mb-3 flex items-center gap-2">
            <Clock3 className="h-4 w-4 text-[var(--accent-cyan)]" />
            <div>
              <h2 className="font-display text-base font-bold text-white">Volvé a tus canales</h2>
              <p className="text-[11px] text-[var(--text-secondary)]">Tus señales reproducidas más recientemente</p>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
            {recentChannels.map((channel) => (
              <button key={channel.id} type="button" onClick={() => onPlayFeaturedChannel(channel)} className="tv-focus miltv-card flex min-h-20 items-center gap-3 rounded-xl p-3 text-left">
                <span className="flex h-10 w-12 shrink-0 items-center justify-center"><ChannelBrandMark channel={channel} /></span>
                <span className="min-w-0"><strong className="block truncate text-xs text-white">{channel.name}</strong><span className="mt-1 block truncate text-[10px] text-[var(--text-secondary)]">{channel.country || channel.group}</span></span>
              </button>
            ))}
          </div>
        </section>
      )}

      {recommendedChannels.length > 0 && (
        <section aria-label="Señales recomendadas" className="miltv-panel rounded-2xl p-4 sm:p-5">
          <div className="mb-3 flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-[var(--accent-cyan)]" />
            <div>
              <h2 className="font-display text-base font-bold text-white">{favoritesCount > 0 ? 'Descubrí señales para vos' : 'Descubrí nuevas señales'}</h2>
              <p className="text-[11px] text-[var(--text-secondary)]">{favoritesCount > 0 ? 'Sugerencias relacionadas con tus favoritos' : 'Una selección para empezar a explorar'}</p>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
            {recommendedChannels.map((channel) => (
              <button key={channel.id} type="button" onClick={() => onPlayFeaturedChannel(channel)} className="tv-focus miltv-card flex min-h-20 items-center gap-3 rounded-xl p-3 text-left">
                <span className="flex h-10 w-12 shrink-0 items-center justify-center"><ChannelBrandMark channel={channel} /></span>
                <span className="min-w-0"><strong className="block truncate text-xs text-white">{channel.name}</strong><span className="mt-1 block truncate text-[10px] text-[var(--text-secondary)]">{channel.country || channel.group}</span></span>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Channel strip: logo tiles and quick playback, as in the reference */}
      <section aria-label="Canales en vivo" className="miltv-panel rounded-2xl p-4 sm:p-5">
        <div className="mb-3 flex items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-base font-bold text-white">Canales en Vivo</h2>
            <p className="text-[11px] text-[var(--text-secondary)]">Acceso rápido a tus señales disponibles</p>
          </div>
          <button type="button" onClick={onStartWatching} className="tv-focus rounded-full border border-[var(--border-neon)] px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-white/10">Ver todos ›</button>
        </div>
        {featuredChannels.length > 0 ? (
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
            {featuredChannels.slice(0, 5).map((channel) => (
              <button key={channel.id} type="button" onClick={() => onPlayFeaturedChannel(channel)} className="tv-focus flex min-h-16 items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[#050d20]/85 p-3 transition hover:border-[var(--accent-cyan)] hover:bg-blue-950/60" aria-label={`Reproducir ${channel.name}`}>
                <ChannelBrandMark channel={channel} />
              </button>
            ))}
          </div>
        ) : (
          <button type="button" onClick={onOpenImportModal} className="tv-focus w-full rounded-xl border border-dashed border-[var(--border-neon)] p-4 text-xs text-[var(--text-secondary)]">Importá una lista M3U para ver tus canales aquí</button>
        )}
      </section>

      {/* Quick account and library actions */}
      <section aria-label="Accesos de cuenta" className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <button type="button" onClick={onOpenFavorites} className="tv-focus miltv-card flex items-center gap-3 rounded-xl p-3 text-left">
          <Star className="h-5 w-5 text-amber-300" />
          <span><strong className="block text-sm text-white">Tus Favoritos</strong><span className="text-xs text-[var(--text-secondary)]">{favoritesCount} señales guardadas</span></span>
        </button>
        <button type="button" onClick={onOpenPrivacyControls} className="tv-focus miltv-card flex items-center gap-3 rounded-xl p-3 text-left">
          <ShieldCheck className="h-5 w-5 text-emerald-300" />
          <span><strong className="block text-sm text-white">Privacidad y PIN</strong><span className="text-xs text-[var(--text-secondary)]">{parentalLockEnabled ? 'Bloqueo parental activo' : 'Control parental desactivado'}</span></span>
        </button>
      </section>

      {/* Tarjeta destacada Acceso Restringido +18 con PIN conectado a Supabase */}
      <section aria-label="Acceso restringido mayores de 18">
        <TarjetaAccesoRestringido
          onVerifyPin={onVerifyPin}
          parentalLockEnabled={parentalLockEnabled}
          isUnlocked={isAdultUnlocked}
          privateCount={privateCount}
          onDesbloquear={onUnlockAndOpenZonaPrivada}
          onEntrarZonaPrivada={onOpenZonaPrivada}
          onBloquear={onLockAdultSession}
        />
      </section>
    </div>
  );
};
