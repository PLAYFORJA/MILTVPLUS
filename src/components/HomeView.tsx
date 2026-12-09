import React, { useEffect, useState } from 'react';
import { Info, ListPlus, Play, ShieldCheck, Star } from 'lucide-react';
import { TarjetaAccesoRestringido } from './TarjetaAccesoRestringido';

interface HomeViewProps {
  favoritesCount: number;
  parentalPin: string;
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
    subtitlePrefix: 'Todo el entretenimiento en un',
    subtitleHighlight: 'solo lugar',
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
    title: 'SMART TV READY',
    subtitlePrefix: 'Navegación fluida para',
    subtitleHighlight: 'control remoto',
    description:
      'Usá las flechas del teclado o control remoto Android TV para recorrer cada sección sin elementos duplicados.',
    accentGradient:
      'linear-gradient(125deg, rgba(24, 10, 56, 0.94) 0%, rgba(107, 33, 168, 0.78) 55%, rgba(30, 58, 138, 0.82) 100%)',
  },
];

export const HomeView: React.FC<HomeViewProps> = ({
  favoritesCount,
  parentalPin,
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
        style={{ background: currentSlide.accentGradient }}
        className="miltv-panel relative overflow-hidden rounded-2xl p-6 sm:p-8 lg:p-9"
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 right-0 hidden w-1/2 overflow-hidden lg:block"
        >
          <div className="absolute -top-4 right-4 flex gap-3 opacity-35">
            <div className="h-52 w-28 rounded-xl border border-cyan-400/50 bg-gradient-to-b from-blue-900 to-slate-950" />
            <div className="h-56 w-32 rounded-xl border border-purple-400/50 bg-gradient-to-b from-purple-900 to-slate-950" />
            <div className="h-52 w-28 rounded-xl border border-rose-400/50 bg-gradient-to-b from-rose-900 to-slate-950" />
          </div>

          <svg viewBox="0 0 420 240" className="relative z-10 h-full w-full">
            <path d="M30 205 Q170 155 290 215" fill="none" stroke="#0f172a" strokeWidth="36" />
            <path
              d="M30 205 Q170 155 290 215"
              fill="none"
              stroke="#60a5fa"
              strokeWidth="2"
              strokeDasharray="10 8"
            />
            <polygon
              points="155,90 230,90 216,198 169,198"
              fill="#dc2626"
              stroke="#ffffff"
              strokeWidth="2.5"
            />
            <polygon points="171,90 185,90 182,198 174,198" fill="#ffffff" />
            <polygon points="199,90 213,90 207,198 197,198" fill="#ffffff" />
            <circle cx="172" cy="82" r="14" fill="#fef08a" />
            <circle cx="192" cy="74" r="17" fill="#fef9c3" />
            <circle cx="212" cy="82" r="14" fill="#fde047" />
            <circle cx="182" cy="64" r="13" fill="#fef08a" />
            <circle cx="204" cy="66" r="13" fill="#fef9c3" />
            <rect
              x="245"
              y="135"
              width="94"
              height="62"
              rx="6"
              fill="#0f172a"
              stroke="#e2e8f0"
              strokeWidth="2.5"
            />
            <path
              d="M245 135 L335 112 L339 124 L249 147 Z"
              fill="#1e293b"
              stroke="#e2e8f0"
              strokeWidth="2"
            />
            <circle cx="332" cy="175" r="44" fill="#cbd5e1" stroke="#f8fafc" strokeWidth="3" />
            <circle cx="332" cy="175" r="10" fill="#1e293b" />
            <circle cx="332" cy="147" r="9" fill="#1e293b" />
            <circle cx="358" cy="166" r="9" fill="#1e293b" />
            <circle cx="348" cy="198" r="9" fill="#1e293b" />
            <circle cx="316" cy="198" r="9" fill="#1e293b" />
            <circle cx="306" cy="166" r="9" fill="#1e293b" />
          </svg>
        </div>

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

      {/* Clean Direct Shortcuts (Zero Repetition of TV en Vivo / Modo Cine / Deportes cards) */}
      <section aria-label="Accesos directos">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <button
            type="button"
            onClick={onOpenFavorites}
            className="tv-focus miltv-card group flex items-center gap-4 rounded-2xl p-4 text-left transition hover:-translate-y-0.5"
          >
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-amber-400/50 bg-amber-500/15 text-amber-300 shadow-[0_0_18px_rgba(251,191,36,0.2)]">
              <Star className="h-6 w-6 fill-amber-400/80" />
            </div>
            <div className="min-w-0">
              <div className="font-display text-sm font-bold text-white">Tus Favoritos</div>
              <div className="mt-0.5 truncate text-xs text-[var(--text-secondary)]">
                {favoritesCount === 1
                  ? '1 señal guardada en tu cuenta'
                  : `${favoritesCount} señales guardadas`}
              </div>
            </div>
          </button>

          <button
            type="button"
            onClick={onOpenImportModal}
            className="tv-focus miltv-card group flex items-center gap-4 rounded-2xl p-4 text-left transition hover:-translate-y-0.5"
          >
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-[var(--border-neon)]/60 bg-sky-500/15 text-[var(--accent-cyan)] shadow-[0_0_18px_rgba(0,163,255,0.22)]">
              <ListPlus className="h-6 w-6" />
            </div>
            <div className="min-w-0">
              <div className="font-display text-sm font-bold text-white">Importar Lista .M3U</div>
              <div className="mt-0.5 truncate text-xs text-[var(--text-secondary)]">
                Cargá URL o archivos .m3u/.m3u8 propios
              </div>
            </div>
          </button>

          <button
            type="button"
            onClick={onOpenPrivacyControls}
            className="tv-focus miltv-card group flex items-center gap-4 rounded-2xl p-4 text-left transition hover:-translate-y-0.5"
          >
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-emerald-400/50 bg-emerald-500/15 text-emerald-300 shadow-[0_0_18px_rgba(16,185,129,0.2)]">
              <ShieldCheck className="h-6 w-6" />
            </div>
            <div className="min-w-0">
              <div className="font-display text-sm font-bold text-white">Privacidad y PIN</div>
              <div className="mt-0.5 truncate text-xs text-[var(--text-secondary)]">
                {parentalLockEnabled ? 'Bloqueo parental activo' : 'Control parental desactivado'}
              </div>
            </div>
          </button>
        </div>
      </section>

      {/* Tarjeta destacada Acceso Restringido +18 con PIN conectado a Supabase */}
      <section aria-label="Acceso restringido mayores de 18">
        <TarjetaAccesoRestringido
          expectedPin={parentalPin}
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
