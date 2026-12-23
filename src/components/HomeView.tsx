import React from 'react';
import { AlertTriangle, ArrowRight, Baby, Film, Info, Loader2, LockKeyhole, Music2, Radio, RefreshCw, ShieldCheck, Sparkles, Star, Trophy, Tv } from 'lucide-react';
import { Channel } from '../types/tv';
import type { PlaylistDirectoryStatus } from '../utils/playlistLoadStatus';
import { BrandLogo } from './BrandLogo';
import { ChannelBrandMark } from './ChannelBrandMark';
import { TarjetaAccesoRestringido } from './TarjetaAccesoRestringido';
import cinemaBackdrop from '../assets/images/channel_cinema_backdrop_1796848328139.jpg';
import newsBackdrop from '../assets/images/channel_news_studio_1796848327868.jpg';
import sportsBackdrop from '../assets/images/hero_sports_stadium_1796848327618.jpg';
import kidsBackdrop from '../assets/images/kids_category_backdrop.svg';
import radioBackdrop from '../assets/images/radio_category_backdrop.svg';
import musicBackdrop from '../assets/images/music_category_backdrop.svg';
import adultBackdrop from '../assets/images/adult_category_backdrop.svg';
import homeHeroBackdrop from '../assets/images/home_hero_neon_backdrop.svg';

interface HomeViewProps {
  favoritesCount: number;
  recommendedChannels: Channel[];
  availableChannels: Channel[];
  selectedCountryName: string;
  countryDirectoryChannelCount: number;
  countryDirectoryStatus: PlaylistDirectoryStatus;
  countryDirectoryError: string | null;
  onRetryCountryDirectory: () => void;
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
  onMoreInfo: () => void;
}> = ({ channels, onPlayChannel, onStartWatching, onMoreInfo }) => (
  <header className="home-v5-hero home-v6-hero home-v7-hero" aria-label="Portada de MILTVPLUS">
    <img className="home-v7-hero-art" src={homeHeroBackdrop} alt="" aria-hidden="true" decoding="async" />
    <div className="home-v6-hero-glow home-v7-hero-glow" aria-hidden="true" />
    <div className="home-v6-hero-top home-v7-hero-top">
      <div className="home-v6-brand-lockup home-v7-brand-lockup">
        <BrandLogo />
        <div className="home-v6-brand-copy home-v7-brand-copy">
          <p>Tu entretenimiento sin límites</p>
          <span>TV EN VIVO · CINE · DEPORTES · MÚSICA · RADIOS</span>
        </div>
      </div>
    </div>
    <div className="home-v7-hero-main">
      <span className="home-v7-eyebrow"><span aria-hidden="true" /> MILTVPLUS · ENTRETENIMIENTO</span>
      <h2>Todo lo que te gusta, en un solo lugar.</h2>
      <p>Explorá canales, deportes, música y mucho más desde una experiencia simple y rápida.</p>
      <div className="home-v6-hero-actions home-v7-hero-actions">
        <button type="button" onClick={onStartWatching} className="home-v6-primary-action home-v7-primary-action tv-focus">
          <Tv aria-hidden="true" />Empezar a ver<ArrowRight aria-hidden="true" />
        </button>
        <button type="button" onClick={onMoreInfo} className="home-v6-secondary-action home-v7-secondary-action tv-focus">
          <Info aria-hidden="true" />Más información
        </button>
      </div>
    </div>
    <div className="home-v6-hero-bottom home-v7-hero-bottom">
      <span><span className="home-v6-status-dot home-v7-status-dot" aria-hidden="true" />TU ESPACIO DE ENTRETENIMIENTO</span>
      <strong>Una experiencia para disfrutar en cada pantalla.</strong>
    </div>
    {channels.length > 0 && (
      <div className="home-v5-spotlight-list home-v6-featured-strip home-v7-featured-strip" aria-label="Canales destacados">
        <span className="home-v6-featured-label">ACCESO RÁPIDO</span>
        {channels.slice(0, 4).map((channel) => (
          <button key={channel.id} type="button" onClick={() => onPlayChannel(channel)} className="home-v5-spotlight-item home-v6-featured-channel tv-focus">
            <ChannelBrandMark channel={channel} />
            <span>{channel.name}</span>
            <ArrowRight aria-hidden="true" />
          </button>
        ))}
      </div>
    )}
  </header>
);



const HomeChannelDirectory: React.FC<{
  spotlightChannels: Channel[];
  availableChannels: Channel[];
  selectedCountryName: string;
  channelCount: number;
  status: PlaylistDirectoryStatus;
  error: string | null;
  onRetry: () => void;
  onPlayChannel: (channel: Channel) => void;
  onOpenAll: () => void;
}> = ({ spotlightChannels, availableChannels, selectedCountryName, channelCount, status, error, onRetry, onPlayChannel, onOpenAll }) => {
  const spotlightIds = new Set(spotlightChannels.slice(0, 4).map((channel) => channel.id));
  const additionalChannels = availableChannels
    .filter((channel) => !channel.isAdult && !spotlightIds.has(channel.id))
    .slice(0, 8);
  const directoryLabel = selectedCountryName === 'Todos los países' ? 'del mundo' : 'de ' + selectedCountryName;

  return (
    <section className="home-v6-channel-section" aria-label={'Más canales ' + directoryLabel}>
      <div className="home-v6-channel-heading">
        <div>
          <span className="home-v6-section-kicker">DIRECTORIO EN VIVO</span>
          <h2>Más señales {directoryLabel}</h2>
          <p>{channelCount} señales de directorio cargadas · {availableChannels.length} señales visibles en total.</p>
        </div>
        <button type="button" onClick={onOpenAll} className="home-v6-channel-all tv-focus">Ver catálogo completo <ArrowRight aria-hidden="true" /></button>
      </div>

      {status === 'loading' && (
        <div className="home-v6-directory-status" role="status" aria-live="polite">
          <Loader2 className="animate-spin" aria-hidden="true" />
          <span>Consultando las listas de {selectedCountryName}…</span>
        </div>
      )}

      {(status === 'partial' || status === 'empty' || status === 'error') && (
        <div className="home-v6-directory-status home-v6-directory-warning" role="status" aria-live="polite">
          <AlertTriangle aria-hidden="true" />
          <span>{error || 'No se pudo completar el directorio de ' + selectedCountryName + '.'}</span>
          <button type="button" onClick={onRetry} className="tv-focus"><RefreshCw aria-hidden="true" />Reintentar</button>
        </div>
      )}

      {additionalChannels.length > 0 ? (
        <div className="home-v5-channel-rail home-v6-channel-rail" role="region" aria-label={'Canales adicionales ' + directoryLabel}>
          {additionalChannels.map((channel) => (
            <button key={channel.id} type="button" onClick={() => onPlayChannel(channel)} className="home-v6-channel-card tv-focus">
              <span className="home-v6-channel-mark"><ChannelBrandMark channel={channel} /></span>
              <span className="home-v6-channel-copy"><strong>{channel.name}</strong><span>{channel.country || channel.group || 'Señal en vivo'}</span></span>
              <ArrowRight className="home-v6-channel-arrow" aria-hidden="true" />
            </button>
          ))}
        </div>
      ) : status === 'ready' ? (
        <div className="home-v6-channel-empty"><Tv aria-hidden="true" /><span>Estas son todas las señales compatibles cargadas para esta selección.</span></div>
      ) : null}
    </section>
  );
};

export const HomeView: React.FC<HomeViewProps> = React.memo(({
  favoritesCount, recommendedChannels, availableChannels, selectedCountryName, countryDirectoryChannelCount,
  countryDirectoryStatus, countryDirectoryError, onRetryCountryDirectory,
  onPlayFeaturedChannel, onOpenCine, onOpenSports, onOpenKids, onOpenMusic, onOpenRadio,
  parentalLockEnabled, isAdultUnlocked, privateCount, onStartWatching, onMoreInfo, onOpenFavorites, onOpenPrivacyControls,
  onOpenZonaPrivada, onLockAdultSession,
}) => {
  const categories = [
    { id: 'tv-en-vivo', label: 'TV EN VIVO', displayLabel: 'CANALES EN VIVO', detail: 'Tus señales favoritas en directo', icon: Tv, action: onStartWatching, image: newsBackdrop },
    { id: 'modo-cine', label: 'MODO CINE', displayLabel: 'MODO CINE', detail: 'Películas y series para descubrir', icon: Film, action: onOpenCine, image: cinemaBackdrop },
    { id: 'deportes', label: 'DEPORTES', displayLabel: 'DEPORTES', detail: 'Viví cada competencia', icon: Trophy, action: onOpenSports, image: sportsBackdrop },
    { id: 'infantil', label: 'INFANTIL', displayLabel: 'INFANTIL', detail: 'Diversión para toda la familia', icon: Baby, action: onOpenKids, image: kidsBackdrop },
    { id: 'radios', label: 'RADIOS', displayLabel: 'RADIOS', detail: 'Escuchá tus emisoras favoritas', icon: Radio, action: onOpenRadio, image: radioBackdrop },
    { id: 'solo-adultos', label: 'SOLO ADULTOS', displayLabel: 'SOLO ADULTOS', detail: 'Acceso protegido · Mayores de 18', icon: LockKeyhole, action: onOpenZonaPrivada, image: adultBackdrop },
  ];

  return (
    <div className="home-experience-v5 home-experience-v6 home-experience-v7">
      <HomeHero channels={recommendedChannels} onPlayChannel={onPlayFeaturedChannel} onStartWatching={onStartWatching} onOpenFavorites={onOpenFavorites} />

      <section className="home-v6-category-section" aria-label="Secciones principales de MILTVPLUS">
        <div className="home-v6-section-heading">
          <div>
            <span className="home-v6-section-kicker"><Sparkles aria-hidden="true" />EXPLORÁ MILTVPLUS</span>
            <h1>Todo tu entretenimiento, en un solo lugar</h1>
          </div>
          <span className="home-v6-section-note">SELECCIONÁ UNA CATEGORÍA</span>
        </div>
        <div className="home-v5-category-rail home-v6-category-grid home-v7-category-grid" role="group" aria-label="Categorías principales">
          {categories.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={item.action}
                aria-label={'Abrir ' + item.label + ': ' + item.detail}
                data-category={item.label.toLowerCase().replaceAll(' ', '-')}
                className="home-v5-category-card home-v6-category-card home-v7-category-card tv-focus"
              >
                {item.image && <img className="home-v6-category-image" src={item.image} alt="" aria-hidden="true" loading="lazy" decoding="async" />}
                <span className="home-v6-category-shade" aria-hidden="true" />
                <span className="home-v5-category-art home-v6-category-art home-v7-category-art" data-art={item.label.toLowerCase().replaceAll(' ', '-')} aria-hidden="true" />
                <span className="home-v6-category-top">
                  <span className="home-v6-category-icon"><Icon aria-hidden="true" /></span>
                  <ArrowRight className="home-v6-category-arrow" aria-hidden="true" />
                </span>
                <span className="home-v6-category-copy"><strong>{item.displayLabel}</strong><span>{item.detail}</span><em>Explorar sección</em></span>
              </button>
            );
          })}
        </div>
      </section>

      <HomeChannelDirectory
        spotlightChannels={recommendedChannels}
        availableChannels={availableChannels}
        selectedCountryName={selectedCountryName}
        channelCount={countryDirectoryChannelCount}
        status={countryDirectoryStatus}
        error={countryDirectoryError}
        onRetry={onRetryCountryDirectory}
        onPlayChannel={onPlayFeaturedChannel}
        onOpenAll={onStartWatching}
      />

      <section className="home-v6-quick-links" aria-label="Accesos personales">
        <button type="button" onClick={onOpenFavorites} className="home-v6-quick-card tv-focus">
          <span className="home-v6-quick-icon"><Star aria-hidden="true" /></span>
          <span><strong>Mi biblioteca</strong><small>{favoritesCount} elementos guardados en este dispositivo.</small></span>
          <ArrowRight aria-hidden="true" />
        </button>
        <button type="button" onClick={onOpenMusic} className="home-v6-quick-card tv-focus">
          <span className="home-v6-quick-icon home-v6-music-art"><img src={musicBackdrop} alt="" aria-hidden="true" loading="lazy" decoding="async" /><Music2 aria-hidden="true" /></span>
          <span><strong>Música</strong><small>Canales musicales y sonidos.</small></span>
          <ArrowRight aria-hidden="true" />
        </button>
        <button type="button" onClick={onOpenPrivacyControls} className="home-v6-quick-card tv-focus">
          <span className="home-v6-quick-icon"><ShieldCheck aria-hidden="true" /></span>
          <span><strong>Privacidad y control parental</strong><small>Administrá el PIN local y las opciones de privacidad.</small></span>
          <ArrowRight aria-hidden="true" />
        </button>
        <button type="button" onClick={onMoreInfo} className="home-v6-quick-card tv-focus">
          <span className="home-v6-quick-icon"><Info aria-hidden="true" /></span>
          <span><strong>Información</strong><small>Novedades, ayuda y contacto.</small></span>
          <ArrowRight aria-hidden="true" />
        </button>
      </section>

      <section className="home-v6-parental-section" aria-label="Control de acceso para mayores de 18">
        <TarjetaAccesoRestringido
          parentalLockEnabled={parentalLockEnabled}
          isUnlocked={isAdultUnlocked}
          privateCount={privateCount}
          onEntrarZonaPrivada={onOpenZonaPrivada}
          onBloquear={onLockAdultSession}
        />
      </section>

      <footer className="home-v6-footer">
        <span>MILTVPLUS OFICIAL · Tu entretenimiento sin límites.</span>
        <span>Experiencia optimizada para TV, Android y Windows.</span>
      </footer>
    </div>
  );
});
