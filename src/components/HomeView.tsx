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
      'linear-gradient(125deg, rgba(6, 22, 62, 0.94) 0%, rgba(18, 42, 112, 0.86) 48%, rgba(88, 28, 135, 0.74) 100%)',
  },
  {
    title: 'CONTROL TOTAL',
    subtitlePrefix: 'Tu centro privado con',
    subtitleHighlight: 'sincronización real',
    description:
      'Cuando iniciás sesión y la sincronización está disponible, podés guardar favoritos, historial y preferencias en tu cuenta. El PIN parental se valida mediante el servicio configurado.',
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
      className="miltv-panel relative min-h-[250px] overflow-hidden rounded-2xl p-6 shadow-[0_0_24px_rgba(0,163,255,0.16)] sm:min-h-[275px] sm:p-8 lg:p-9"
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
              tone: 'from-cyan-950/95 via-blue-950/85 to-slate-950/95',
              accent: 'text-cyan-200',
              glow: 'group-hover:shadow-cyan-500/20',
            },
            {
              label: 'MODO CINE',
              detail: 'Películas, series y descubrimientos',
              actionLabel: 'Explorar catálogo',
              icon: Film,
              action: onOpenCine,
              image: cinemaBackdrop,
              tone: 'from-violet-950/95 via-fuchsia-950/80 to-slate-950/95',
              accent: 'text-violet-200',
              glow: 'group-hover:shadow-violet-500/25',
            },
            {
              label: 'DEPORTES',
              detail: 'Competencias y canales deportivos',
              actionLabel: 'Ver deportes',
              icon: Trophy,
              action: onOpenSports,
              image: sportsBackdrop,
              tone: 'from-emerald-950/95 via-green-950/85 to-slate-950/95',
              accent: 'text-emerald-200',
              glow: 'group-hover:shadow-emerald-500/20',
            },
            {
              label: 'INFANTIL',
              detail: 'Contenido familiar y para chicos',
              actionLabel: 'Entrar a infantil',
              icon: Baby,
              action: onOpenKids,
              image: null,
              tone: 'from-amber-950/95 via-orange-950/85 to-rose-950/95',
              accent: 'text-amber-200',
              glow: 'group-hover:shadow-amber-500/20',
            },
            {
              label: 'MÚSICA',
              detail: 'Canales musicales y entretenimiento',
              actionLabel: 'Escuchar música',
              icon: Music2,
              action: onOpenMusic,
              image: null,
              tone: 'from-fuchsia-950/95 via-purple-950/85 to-indigo-950/95',
              accent: 'text-fuchsia-200',
              glow: 'group-hover:shadow-fuchsia-500/20',
            },
            {
              label: 'RADIOS',
              detail: 'Emisoras en directo de todo el mundo',
              actionLabel: 'Escuchar emisoras',
              icon: AudioLines,
              action: onOpenRadio,
              image: null,
              tone: 'from-indigo-950/95 via-blue-950/85 to-slate-950/95',
              accent: 'text-indigo-200',
              glow: 'group-hover:shadow-indigo-500/20',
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
                data-category={item.label.toLowerCase().replaceAll(" ", "-")}
                className={`home-category-card tv-focus group relative isolate flex min-h-[178px] flex-col justify-between overflow-hidden rounded-2xl border border-white/15 bg-gradient-to-br ${item.tone} p-4 text-left shadow-lg transition duration-200 hover:-translate-y-1 hover:border-white/40 hover:shadow-xl ${item.glow} sm:min-h-[190px]`}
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

      {/* Quick account and library actions */}
      <section aria-label="Accesos de cuenta" className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <button type="button" onClick={onOpenFavorites} className="tv-focus miltv-card flex items-center gap-3 rounded-xl p-3 text-left">
          <Star className="h-5 w-5 text-amber-300" />
          <span><strong className="block text-sm text-white">Tus Favoritos</strong><span className="text-xs text-[var(--text-secondary)] tabular-nums">{favoritesCount} señales guardadas</span></span>
        </button>
        <button type="button" onClick={onOpenPrivacyControls} className="tv-focus miltv-card flex items-center gap-3 rounded-xl p-3 text-left">
          <ShieldCheck className="h-5 w-5 text-emerald-300" />
          <span><strong className="block text-sm text-white">Privacidad y PIN</strong><span className="text-xs text-[var(--text-secondary)]">{parentalLockEnabled ? 'Bloqueo parental activo' : 'Control parental desactivado'}</span></span>
        </button>
      </section>

      {/* Tarjeta destacada Acceso Restringido +18 con PIN conectado a Supabase */}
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
