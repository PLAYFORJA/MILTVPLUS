import React, { useEffect, useState } from 'react';
import { AudioLines, Baby, Film, Info, Music2, Play, ShieldCheck, Sparkles, Star, Trophy, Tv } from 'lucide-react';
import { Channel } from '../types/tv';
import { ChannelBrandMark } from './ChannelBrandMark';
import { TarjetaAccesoRestringido } from './TarjetaAccesoRestringido';
import cinemaBackdrop from '../assets/images/channel_cinema_backdrop_1796848328139.jpg';
import newsBackdrop from '../assets/images/channel_news_studio_1796848327868.jpg';
import sportsBackdrop from '../assets/images/hero_sports_stadium_1796848327618.jpg';

interface HomeViewProps {
  favoritesCount: number;
  recommendedChannels: Channel[];
  onPlayFeaturedChannel: (channel: Channel) => void;
  onOpenCine: () => void;
  onOpenSports: () => void;
  onOpenKids: () => void;
  onOpenMusic: () => void;
  onOpenRadio: () => void;
  parentalLockEnabled: boolean;
  isAdultUnlocked: boolean;
  privateCount: number;
  onStartWatching: () => void;
  onMoreInfo: () => void;
  onOpenFavorites: () => void;
  onOpenPrivacyControls: () => void;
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
      'Accedé directo a tus canales en vivo desde TV en Vivo, estrenos TMDB en Modo Cine, secciones temáticas y Favoritos.',
    accentGradient:
      'linear-gradient(125deg, rgba(8, 10, 14, 0.97) 0%, rgba(38, 31, 20, 0.9) 52%, rgba(10, 12, 17, 0.82) 100%)',
  },
  {
    title: 'CONTROL TOTAL',
    subtitlePrefix: 'Tu centro privado con',
    subtitleHighlight: 'datos locales',
    description:
      'Tus favoritos, el historial y las preferencias se guardan en este dispositivo. El PIN parental se verifica localmente.',
    accentGradient:
      'linear-gradient(125deg, rgba(8, 10, 14, 0.97) 0%, rgba(66, 49, 25, 0.88) 55%, rgba(13, 16, 22, 0.82) 100%)',
  },
  {
    title: 'NAVEGACIÓN CON CONTROL',
    subtitlePrefix: 'Controles preparados para',
    subtitleHighlight: 'teclado y mando',
    description:
      'Recorré las secciones con flechas del teclado o controles compatibles. La compatibilidad de cada televisor se valida por plataforma.',
    accentGradient:
      'linear-gradient(125deg, rgba(8, 10, 14, 0.97) 0%, rgba(49, 43, 33, 0.9) 55%, rgba(13, 16, 22, 0.84) 100%)',
  },
];

// Isolated rotating hero banner so 6.5s slide changes never re-render the rest of HomeView.
const HomeHeroBanner = React.memo<{
  onStartWatching: () => void;
  onMoreInfo: () => void;
}>(({ onStartWatching, onMoreInfo }) => {
  const [slideIndex, setSlideIndex] = useState(0);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setSlideIndex((prev) => (prev + 1) % HERO_SLIDES.length);
    }, 6500);
    return () => window.clearInterval(timer);
  }, []);

  const currentSlide = HERO_SLIDES[slideIndex];

  return (
    <section
      aria-label="Destacado principal"
      style={{ background: `${currentSlide.accentGradient}, url(${cinemaBackdrop}) center / cover no-repeat` }}
      className="miltv-panel relative min-h-[280px] overflow-hidden rounded-[26px] border-[#d7b56d]/35 p-6 shadow-[0_28px_72px_rgba(0,0,0,0.38)] sm:min-h-[320px] sm:p-8 lg:p-10"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#030817]/95 via-[#06132c]/75 to-[#08091d]/25"
      />

      <div className="relative z-10 max-w-xl">
        <h1 className="font-display text-4xl font-extrabold italic tracking-tight text-white sm:text-5xl">
          {currentSlide.title}
        </h1>

        <p className="mt-2 font-display text-xl font-bold italic text-white sm:text-2xl">
          {currentSlide.subtitlePrefix}{' '}
          <span style={{ color: '#e8cf98' }}>{currentSlide.subtitleHighlight}</span>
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
  );
});

export const HomeView: React.FC<HomeViewProps> = React.memo(({
  favoritesCount,
  recommendedChannels,
  onPlayFeaturedChannel,
  onOpenCine,
  onOpenSports,
  onOpenKids,
  onOpenMusic,
  onOpenRadio,
  parentalLockEnabled,
  isAdultUnlocked,
  privateCount,
  onStartWatching,
  onMoreInfo,
  onOpenFavorites,
  onOpenPrivacyControls,
  onOpenZonaPrivada,
  onLockAdultSession,
}) => {
  return (
    <div className="space-y-6 pb-20 md:pb-6">
      <HomeHeroBanner onStartWatching={onStartWatching} onMoreInfo={onMoreInfo} />

      {/* Primary entertainment shortcuts: every tile keeps a real destination and a distinct visual identity. */}
      <section aria-label="Explorá el entretenimiento" className="space-y-3">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.24em] text-[var(--accent-cyan)]">Tu entretenimiento</p>
            <h2 className="font-display text-xl font-extrabold text-white sm:text-2xl">¿Qué querés disfrutar hoy?</h2>
          </div>
          <span className="rounded-full border border-white/15 bg-white/5 px-3 py-1 text-[10px] font-semibold text-slate-300">Elegí una sección para empezar</span>
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-6">
          {[
            {
              label: 'TV EN VIVO',
              detail: 'Canales y señales de todo el mundo',
              actionLabel: 'Ver canales',
              icon: Tv,
              action: onStartWatching,
              image: newsBackdrop,
              tone: 'from-[#282219]/95 via-[#17191e]/90 to-[#090b10]/98',
              accent: 'text-[#e8cf98]',
              glow: 'group-hover:shadow-amber-300/10',
            },
            {
              label: 'MODO CINE',
              detail: 'Películas, series y descubrimientos',
              actionLabel: 'Explorar catálogo',
              icon: Film,
              action: onOpenCine,
              image: cinemaBackdrop,
              tone: 'from-[#33291a]/95 via-[#191a20]/90 to-[#090b10]/98',
              accent: 'text-[#e8cf98]',
              glow: 'group-hover:shadow-amber-300/10',
            },
            {
              label: 'DEPORTES',
              detail: 'Competencias y canales deportivos',
              actionLabel: 'Ver deportes',
              icon: Trophy,
              action: onOpenSports,
              image: sportsBackdrop,
              tone: 'from-[#28261d]/95 via-[#171a1d]/90 to-[#090b10]/98',
              accent: 'text-[#e8cf98]',
              glow: 'group-hover:shadow-amber-300/10',
            },
            {
              label: 'INFANTIL',
              detail: 'Contenido familiar y para chicos',
              actionLabel: 'Entrar a infantil',
              icon: Baby,
              action: onOpenKids,
              image: null,
              tone: 'from-[#302719]/95 via-[#1a1917]/90 to-[#090b10]/98',
              accent: 'text-[#e8cf98]',
              glow: 'group-hover:shadow-amber-300/10',
            },
            {
              label: 'MÚSICA',
              detail: 'Canales musicales y entretenimiento',
              actionLabel: 'Escuchar música',
              icon: Music2,
              action: onOpenMusic,
              image: null,
              tone: 'from-[#30271d]/95 via-[#1b191e]/90 to-[#090b10]/98',
              accent: 'text-[#e8cf98]',
              glow: 'group-hover:shadow-amber-300/10',
            },
            {
              label: 'RADIOS',
              detail: 'Emisoras en directo de todo el mundo',
              actionLabel: 'Escuchar emisoras',
              icon: AudioLines,
              action: onOpenRadio,
              image: null,
              tone: 'from-[#28251e]/95 via-[#17191e]/90 to-[#090b10]/98',
              accent: 'text-[#e8cf98]',
              glow: 'group-hover:shadow-amber-300/10',
            },
          ].map((item) => {
            const Icon = item.icon;
            const backgroundImage = item.image ? `url(${item.image})` : undefined;
            return (
              <button
                key={item.label}
                type="button"
                onClick={item.action}
                aria-label={`${item.label}: ${item.detail}`}
                data-category={item.label.toLowerCase().replaceAll(' ', '-')}
                className={`home-category-card tv-focus group relative isolate flex min-h-[178px] flex-col justify-between overflow-hidden rounded-2xl border border-[#d7b56d]/25 bg-gradient-to-br ${item.tone} p-4 text-left shadow-lg transition duration-200 hover:-translate-y-1 hover:border-white/40 hover:shadow-xl ${item.glow} sm:min-h-[190px]`}
              >
                {backgroundImage && (
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 -z-20 bg-cover bg-center opacity-45 transition duration-500 group-hover:scale-105 group-hover:opacity-60"
                    style={{ backgroundImage }}
                  />
                )}
                <span aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 bg-gradient-to-br from-black/45 via-black/35 to-black/80" />
                <span aria-hidden="true" className={`pointer-events-none absolute -right-5 -top-6 h-28 w-28 rounded-full border border-white/10 bg-white/5 blur-[1px] ${item.accent}`} />
                <span className="flex items-start justify-between gap-3">
                  <span className={`flex h-12 w-12 items-center justify-center rounded-2xl border border-white/20 bg-black/30 shadow-inner backdrop-blur-sm ${item.accent}`}>
                    <Icon className="h-7 w-7 drop-shadow-[0_0_10px_currentColor]" aria-hidden="true" />
                  </span>
                  <span className="rounded-full border border-white/20 bg-black/35 px-2.5 py-1 text-[9px] font-bold uppercase tracking-wider text-white/90">Explorar</span>
                </span>
                <span className="mt-5 block">
                  <strong className="block font-display text-base font-extrabold tracking-wide text-white">{item.label}</strong>
                  <span className="mt-1 block min-h-8 text-[11px] leading-relaxed text-slate-200">{item.detail}</span>
                  <span className={`mt-3 inline-flex items-center gap-1.5 text-[11px] font-bold ${item.accent}`}>
                    {item.actionLabel}<span aria-hidden="true">→</span>
                  </span>
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {recommendedChannels.length > 0 && (
        <section aria-label="Señales recomendadas" className="miltv-panel rounded-2xl p-4 sm:p-5">
          <div className="mb-3 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-[var(--accent-cyan)]" />
              <div>
                <h2 className="font-display text-base font-bold text-white">{favoritesCount > 0 ? 'Descubrí señales para vos' : 'Descubrí nuevas señales'}</h2>
                <p className="text-[11px] text-[var(--text-secondary)]">{favoritesCount > 0 ? 'Sugerencias relacionadas con tus favoritos' : 'Señales disponibles para empezar a explorar'}</p>
              </div>
            </div>
            <button type="button" onClick={onStartWatching} className="tv-focus rounded-full border border-[var(--border-neon)] px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-white/10">Ver TV en Vivo ›</button>
          </div>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
            {recommendedChannels.map((channel) => (
              <button key={channel.id} type="button" onClick={() => onPlayFeaturedChannel(channel)} className="tv-focus miltv-card flex min-h-20 items-center gap-3 rounded-xl p-3 text-left">
                <span className="flex h-10 w-12 shrink-0 items-center justify-center overflow-hidden [&>img]:!max-h-9 [&>img]:!max-w-full"><ChannelBrandMark channel={channel} /></span>
                <span className="min-w-0"><strong className="block truncate text-xs text-white">{channel.name}</strong><span className="mt-1 block truncate text-[10px] text-[var(--text-secondary)]">{channel.country || channel.group}</span></span>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Quick access to local favorites and privacy controls */}
      <section aria-label="Accesos rápidos" className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <button type="button" onClick={onOpenFavorites} className="tv-focus miltv-card flex items-center gap-3 rounded-xl p-3 text-left">
          <Star className="h-5 w-5 text-amber-300" />
          <span><strong className="block text-sm text-white">Tus Favoritos</strong><span className="text-xs text-[var(--text-secondary)] tabular-nums">{favoritesCount} señales guardadas</span></span>
        </button>
        <button type="button" onClick={onOpenPrivacyControls} className="tv-focus miltv-card flex items-center gap-3 rounded-xl p-3 text-left">
          <ShieldCheck className="h-5 w-5 text-emerald-300" />
          <span><strong className="block text-sm text-white">Privacidad y PIN</strong><span className="text-xs text-[var(--text-secondary)]">{parentalLockEnabled ? 'Bloqueo parental activo' : 'Control parental desactivado'}</span></span>
        </button>
      </section>

      {/* Tarjeta destacada Acceso Restringido +18 con PIN local */}
      <section aria-label="Acceso restringido mayores de 18">
        <TarjetaAccesoRestringido
          parentalLockEnabled={parentalLockEnabled}
          isUnlocked={isAdultUnlocked}
          privateCount={privateCount}
          onEntrarZonaPrivada={onOpenZonaPrivada}
          onBloquear={onLockAdultSession}
        />
      </section>
    </div>
  );
});
