import React from 'react';
import { ArrowRight, AudioLines, Baby, Film, Info, Music2, Play, Radio, ShieldCheck, Sparkles, Star, Trophy, Tv } from 'lucide-react';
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

const HomeHero: React.FC<{
  channels: Channel[];
  onPlayChannel: (channel: Channel) => void;
  onStartWatching: () => void;
  onOpenFavorites: () => void;
}> = ({ channels, onPlayChannel, onStartWatching, onOpenFavorites }) => (
  <section className="home-hero relative isolate overflow-hidden rounded-[28px] border p-6 sm:p-8 lg:min-h-[390px] lg:p-10" aria-label="Bienvenida a MILTVPLUS">
    <img src={newsBackdrop} alt="" aria-hidden="true" className="absolute inset-0 -z-30 h-full w-full object-cover object-center" />
    <div aria-hidden="true" className="absolute inset-0 -z-20 bg-[linear-gradient(100deg,rgba(4,12,22,.98)_0%,rgba(4,14,25,.88)_48%,rgba(5,16,27,.35)_100%)]" />
    <div aria-hidden="true" className="absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_82%_35%,rgba(54,218,200,.22),transparent_38%),linear-gradient(0deg,rgba(4,11,20,.62),transparent_50%)]" />
    <div className="grid min-h-[300px] items-center gap-8 lg:grid-cols-[minmax(0,1.3fr)_minmax(260px,.7fr)]">
      <div className="max-w-2xl">
        <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-[rgba(94,235,216,.34)] bg-[#0b302f]/70 px-3 py-1.5 text-[10px] font-extrabold uppercase tracking-[.2em] text-[#a8fff0] shadow-lg">
          <span className="h-2 w-2 rounded-full bg-[#4ce0ca] shadow-[0_0_12px_#4ce0ca]" /> MILTVPLUS · TELEVISIÓN EN VIVO
        </div>
        <p className="mb-2 text-xs font-bold uppercase tracking-[.28em] text-[#8deee0]">CANALES, CULTURA Y ENTRETENIMIENTO</p>
        <h1 className="max-w-xl font-display text-4xl font-black leading-[.98] tracking-[-.055em] text-white sm:text-5xl lg:text-6xl">Tu televisión.<span className="block text-[#72e6d5]">A tu manera.</span></h1>
        <p className="mt-5 max-w-lg text-sm leading-6 text-slate-200 sm:text-base">Canales en directo, radios y colecciones para descubrir. Una experiencia visual creada alrededor de MILTVPLUS y de lo que realmente podés reproducir.</p>
        <div className="mt-7 flex flex-wrap gap-3">
          <button type="button" onClick={onStartWatching} className="tv-focus miltv-active-btn inline-flex min-h-12 items-center gap-2 rounded-xl px-5 py-3 text-sm font-extrabold"><Play className="h-4 w-4 fill-current" /> Explorar TV en Vivo <ArrowRight className="h-4 w-4" /></button>
          <button type="button" onClick={onOpenFavorites} className="tv-focus inline-flex min-h-12 items-center gap-2 rounded-xl border border-white/25 bg-white/[.08] px-5 py-3 text-sm font-bold text-white backdrop-blur-sm transition hover:bg-white/[.14]"><Star className="h-4 w-4" /> Mis favoritos</button>
        </div>
      </div>
      <aside className="home-hero-preview rounded-2xl border border-white/15 bg-[#071522]/75 p-4 shadow-2xl backdrop-blur-md sm:p-5" aria-label="Señales destacadas">
        <div className="mb-4 flex items-center justify-between gap-3"><div><p className="text-[9px] font-extrabold uppercase tracking-[.22em] text-[#7ce5d7]">EN VIVO · DESTACADOS</p><h2 className="mt-1 font-display text-lg font-bold text-white">Elegí una señal</h2></div><span className="rounded-lg border border-[#4ce0ca]/25 bg-[#4ce0ca]/10 px-2 py-1 text-[9px] font-bold text-[#a8fff0]">MILTVPLUS</span></div>
        {channels.length > 0 ? (
          <div className="space-y-2">
            {channels.slice(0,3).map((channel,index) => (
              <button key={channel.id} type="button" onClick={() => onPlayChannel(channel)} className="tv-focus flex w-full items-center gap-3 rounded-xl border border-white/[.08] bg-white/[.045] p-3 text-left transition hover:border-[#4ce0ca]/45 hover:bg-white/[.08]">
                <span className="flex h-11 w-14 shrink-0 items-center justify-center rounded-lg bg-[#030a12] p-1.5"><ChannelBrandMark channel={channel} /></span>
                <span className="min-w-0 flex-1"><strong className="block truncate text-xs text-white">{channel.name}</strong><span className="mt-1 block truncate text-[10px] text-slate-400">{channel.country || channel.group}</span></span>
                <span className="text-[10px] font-bold text-[#8deee0]">0{index+1}</span>
              </button>
            ))}
            <p className="pt-1 text-[10px] leading-4 text-slate-400">Selección de canales configurados en MILTVPLUS.</p>
          </div>
        ) : (
          <div className="rounded-xl border border-dashed border-white/15 px-4 py-8 text-center"><Tv className="mx-auto mb-2 h-7 w-7 text-[#78e5d7]" /><p className="text-xs font-semibold text-white">Tu selección te espera</p><p className="mt-1 text-[10px] text-slate-400">Entrá a TV en Vivo para explorar las listas disponibles.</p></div>
        )}
      </aside>
    </div>
  </section>
);

export const HomeView: React.FC<HomeViewProps> = React.memo(({
  favoritesCount, recommendedChannels, onPlayFeaturedChannel, onOpenCine, onOpenSports, onOpenKids, onOpenMusic, onOpenRadio,
  parentalLockEnabled, isAdultUnlocked, privateCount, onStartWatching, onMoreInfo, onOpenFavorites, onOpenPrivacyControls,
  onOpenZonaPrivada, onLockAdultSession,
}) => {
  const categories = [
    { label: 'TV EN VIVO', detail: 'Canales y señales para explorar', icon: Tv, action: onStartWatching, image: newsBackdrop, tone: 'from-[#073f47]/90 via-[#071b2b]/75 to-[#07111c]' },
    { label: 'MODO CINE', detail: 'Fichas, películas y series para descubrir', icon: Film, action: onOpenCine, image: cinemaBackdrop, tone: 'from-[#42243b]/90 via-[#1c1830]/78 to-[#07111c]' },
    { label: 'DEPORTES', detail: 'Señales y categorías deportivas', icon: Trophy, action: onOpenSports, image: sportsBackdrop, tone: 'from-[#25432e]/90 via-[#15251f]/80 to-[#07111c]' },
    { label: 'INFANTIL', detail: 'Una sección para el público familiar', icon: Baby, action: onOpenKids, image: null, tone: 'from-[#173d57] via-[#14283b] to-[#07111c]' },
    { label: 'MÚSICA', detail: 'Canales musicales y sonidos', icon: Music2, action: onOpenMusic, image: null, tone: 'from-[#3c2858] via-[#211d3a] to-[#07111c]' },
    { label: 'RADIOS', detail: 'Emisoras de distintos lugares', icon: AudioLines, action: onOpenRadio, image: null, tone: 'from-[#5a3426] via-[#2a2026] to-[#07111c]' },
  ];
  return (
    <div className="home-experience-v3 home-v2 space-y-8 pb-24 md:space-y-10 md:pb-8">
      <HomeHero channels={recommendedChannels} onPlayChannel={onPlayFeaturedChannel} onStartWatching={onStartWatching} onOpenFavorites={onOpenFavorites} />
      <section aria-label="Canales para descubrir" className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-3"><div><p className="section-eyebrow"><Sparkles className="h-3.5 w-3.5" /> SELECCIÓN MILTVPLUS</p><h2 className="section-heading">Canales para descubrir</h2><p className="section-description">Entrá directamente a una de las señales públicas destacadas.</p></div><button type="button" onClick={onStartWatching} className="tv-focus inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[.04] px-4 py-2 text-xs font-bold text-slate-200 transition hover:border-[#4ce0ca]/40 hover:text-white">Ver todos <ArrowRight className="h-3.5 w-3.5" /></button></div>
        {recommendedChannels.length > 0 ? (
          <div className="home-channel-rail" role="region" aria-label="Señales destacadas">
            {recommendedChannels.slice(0,5).map(channel => (
              <button key={channel.id} type="button" onClick={() => onPlayFeaturedChannel(channel)} className="home-channel-card tv-focus group rounded-[22px] border p-3 text-left transition duration-300">
                <span className="home-channel-logo mb-3 flex aspect-video w-full items-center justify-center overflow-hidden rounded-[16px] p-4"><ChannelBrandMark channel={channel} /></span>
                <strong className="block truncate text-xs font-extrabold text-white">{channel.name}</strong><span className="mt-1 block truncate text-[10px] text-slate-400">{channel.country || channel.group}</span><span className="mt-3 inline-flex items-center gap-1 text-[10px] font-bold text-[#8deee0]">Abrir señal <ArrowRight className="h-3 w-3" /></span>
              </button>
            ))}
          </div>
        ) : (
          <div className="home-empty-state rounded-2xl border border-dashed p-6 text-center"><Tv className="mx-auto mb-2 h-6 w-6 text-[#78e5d7]" /><p className="text-sm font-bold text-white">Todavía no hay señales sugeridas</p><p className="mt-1 text-xs text-slate-400">Entrá a TV en Vivo para cargar y explorar las listas disponibles.</p></div>
        )}
      </section>
      <section aria-label="Explorar secciones" className="space-y-4">
        <div><p className="section-eyebrow"><Radio className="h-3.5 w-3.5" /> EXPLORÁ MILTVPLUS</p><h2 className="section-heading">Encontrá tu próximo destino</h2><p className="section-description">TV, cine, deportes, infantil, música y radio en espacios propios.</p></div>
        <div className="home-category-rail" role="region" aria-label="Categorías para explorar">
          {categories.map((item,index) => {
            const Icon=item.icon;
            return (
              <button key={item.label} type="button" onClick={item.action} aria-label={`Abrir ${item.label}: ${item.detail}`} data-category={item.label.toLowerCase().replaceAll(' ', '-')} className={`home-category-card home-category-v2 tv-focus group relative isolate flex min-h-[235px] min-w-[240px] overflow-hidden rounded-[24px] border p-5 text-left transition duration-200 hover:-translate-y-1 sm:min-h-[250px] sm:min-w-[280px] ${item.image ? '' : `bg-gradient-to-br ${item.tone}`}`}>
                {item.image && <img src={item.image} alt="" aria-hidden="true" loading="lazy" className="absolute inset-0 -z-20 h-full w-full object-cover transition duration-500 group-hover:scale-105" />}
                <span aria-hidden="true" className={`absolute inset-0 -z-10 bg-gradient-to-br ${item.tone} opacity-90`} /><span aria-hidden="true" className="absolute -right-8 -top-10 -z-10 h-40 w-40 rounded-full border border-white/10 bg-white/[.04]" />
                <span className="flex w-full flex-col justify-between gap-8"><span className="flex items-start justify-between"><span className="home-category-icon flex h-12 w-12 items-center justify-center rounded-xl border text-[#a8fff0]"><Icon className="h-6 w-6" /></span><span className="rounded-full border border-white/15 bg-black/20 px-2.5 py-1 text-[9px] font-extrabold uppercase tracking-[.15em] text-white/80">0{index+1}</span></span><span><strong className="block font-display text-lg font-extrabold tracking-tight text-white">{item.label}</strong><span className="mt-1 block text-xs text-slate-200/85">{item.detail}</span><span className="mt-4 inline-flex items-center gap-2 text-[11px] font-extrabold text-[#a8fff0]">Explorar <ArrowRight className="h-3.5 w-3.5 transition group-hover:translate-x-1" /></span></span></span>
              </button>
            );
          })}
        </div>
      </section>
      <section aria-label="Tu biblioteca y privacidad" className="grid grid-cols-1 gap-3 lg:grid-cols-2">
        <button type="button" onClick={onOpenFavorites} className="home-library-card tv-focus flex items-center gap-4 rounded-2xl border p-5 text-left transition hover:-translate-y-0.5"><span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[#4ce0ca]/10 text-[#8deee0]"><Star className="h-6 w-6" /></span><span className="min-w-0 flex-1"><strong className="block font-display text-base font-extrabold text-white">Tu biblioteca</strong><span className="mt-1 block text-xs text-slate-400">{favoritesCount} señales y títulos guardados en este dispositivo.</span></span><ArrowRight className="h-5 w-5 shrink-0 text-[#8deee0]" /></button>
        <button type="button" onClick={onOpenPrivacyControls} className="home-library-card tv-focus flex items-center gap-4 rounded-2xl border p-5 text-left transition hover:-translate-y-0.5"><span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[#4ce0ca]/10 text-[#8deee0]"><ShieldCheck className="h-6 w-6" /></span><span className="min-w-0 flex-1"><strong className="block font-display text-base font-extrabold text-white">Privacidad y control parental</strong><span className="mt-1 block text-xs text-slate-400">Administrá el PIN local y las opciones de privacidad.</span></span><ArrowRight className="h-5 w-5 shrink-0 text-[#8deee0]" /></button>
      </section>
      <section aria-label="Acceso restringido mayores de 18"><TarjetaAccesoRestringido parentalLockEnabled={parentalLockEnabled} isUnlocked={isAdultUnlocked} privateCount={privateCount} onEntrarZonaPrivada={onOpenZonaPrivada} onBloquear={onLockAdultSession} /></section>
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/[.07] pt-5"><p className="text-[10px] text-slate-500">MILTVPLUS · Tu entretenimiento, a tu manera.</p><button type="button" onClick={onMoreInfo} className="tv-focus inline-flex items-center gap-2 rounded-lg px-3 py-2 text-[11px] font-semibold text-slate-400 transition hover:text-white"><Info className="h-3.5 w-3.5" /> Acerca de MILTVPLUS</button></div>
    </div>
  );
});
