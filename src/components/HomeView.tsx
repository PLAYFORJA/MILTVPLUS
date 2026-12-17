import React from 'react';
import { AlertTriangle, ArrowRight, AudioLines, Baby, ChevronRight, Film, Info, Loader2, Music2, Play, Radio, RefreshCw, ShieldCheck, Sparkles, Star, Trophy, Tv } from 'lucide-react';
import { Channel } from '../types/tv';
import type { PlaylistDirectoryStatus } from '../utils/playlistLoadStatus';
import { ChannelBrandMark } from './ChannelBrandMark';
import { TarjetaAccesoRestringido } from './TarjetaAccesoRestringido';
import cinemaBackdrop from '../assets/images/channel_cinema_backdrop_1796848328139.jpg';
import newsBackdrop from '../assets/images/channel_news_studio_1796848327868.jpg';
import sportsBackdrop from '../assets/images/hero_sports_stadium_1796848327618.jpg';
import kidsBackdrop from '../assets/images/kids_category_backdrop.svg';
import musicBackdrop from '../assets/images/music_category_backdrop.svg';
import radioBackdrop from '../assets/images/radio_category_backdrop.svg';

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
  onOpenFavorites: () => void;
}> = ({ channels, onPlayChannel, onStartWatching, onOpenFavorites }) => (
  <section className="home-v5-hero" aria-label="Portada de MILTVPLUS">
    <div className="home-v5-hero-shade" aria-hidden="true" />
    <div className="home-v5-hero-grid">
      <div className="home-v5-hero-copy">
        <span className="home-v5-kicker"><span className="home-v5-kicker-mark" aria-hidden="true" />MILTVPLUS OFICIAL</span>
        <p className="home-v5-overline">TU PANTALLA PRINCIPAL</p>
        <h1>Lo que querés ver. <span>Más cerca.</span></h1>
        <p className="home-v5-intro">Entrá a TV en Vivo, explorá radios y descubrí los catálogos disponibles. Todo organizado para llegar rápido a lo que te interesa.</p>
        <div className="home-v5-actions">
          <button type="button" onClick={onStartWatching} className="home-v5-primary-action tv-focus"><Play className="h-4 w-4 fill-current" aria-hidden="true" />Ir a TV en Vivo<ArrowRight className="h-4 w-4" aria-hidden="true" /></button>
          <button type="button" onClick={onOpenFavorites} className="home-v5-secondary-action tv-focus"><Star className="h-4 w-4" aria-hidden="true" />Mis favoritos</button>
        </div>
        <div className="home-v5-feature-points" aria-label="Secciones disponibles"><span><Tv aria-hidden="true" />Televisión</span><span><Radio aria-hidden="true" />Radio</span><span><Film aria-hidden="true" />Catálogos</span></div>
      </div>
      <aside className="home-v5-spotlight" aria-label="Señales destacadas">
        <div className="home-v5-spotlight-heading"><div><span className="home-v5-section-kicker">ACCESO DIRECTO</span><h2>Señales destacadas</h2></div><span className="home-v5-spotlight-count">{Math.min(channels.length, 4)}</span></div>
        {channels.length > 0 ? (
          <div className="home-v5-spotlight-list">
            {channels.slice(0, 4).map((channel, index) => (
              <button key={channel.id} type="button" onClick={() => onPlayChannel(channel)} className="home-v5-spotlight-item tv-focus">
                <span className="home-v5-spotlight-mark"><ChannelBrandMark channel={channel} /></span>
                <span className="home-v5-spotlight-copy"><strong>{channel.name}</strong><span>{channel.country || channel.group || 'Canal configurado'}</span></span>
                <span className="home-v5-spotlight-number">{String(index + 1).padStart(2, '0')}</span><ChevronRight className="home-v5-spotlight-arrow" aria-hidden="true" />
              </button>
            ))}
          </div>
        ) : <div className="home-v5-spotlight-empty"><Tv aria-hidden="true" /><strong>Tu selección está por comenzar</strong><span>Entrá a TV en Vivo para explorar las listas disponibles.</span></div>}
        <button type="button" onClick={onStartWatching} className="home-v5-spotlight-footer tv-focus">Explorar todas las señales <ArrowRight aria-hidden="true" /></button>
      </aside>
    </div>
  </section>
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
  const directoryLabel = selectedCountryName === 'Todos los países' ? 'del mundo' : `de ${selectedCountryName}`;

  return (
    <section className="home-v5-channel-section" aria-label={`Más canales ${directoryLabel}`}>
      <div className="home-v5-channel-heading">
        <div>
          <span className="home-v5-section-kicker">DIRECTORIO EN VIVO</span>
          <h2>Más señales {directoryLabel}</h2>
          <p>{channelCount} señales de directorio cargadas · {availableChannels.length} señales visibles en total.</p>
        </div>
        <button type="button" onClick={onOpenAll} className="home-v5-channel-all tv-focus">Ver catálogo completo <ArrowRight aria-hidden="true" /></button>
      </div>

      {status === 'loading' && (
        <div className="home-v5-directory-status" role="status" aria-live="polite">
          <Loader2 className="animate-spin" aria-hidden="true" />
          <span>Consultando las listas de {selectedCountryName}…</span>
        </div>
      )}

      {(status === 'partial' || status === 'empty' || status === 'error') && (
        <div className="home-v5-directory-status home-v5-directory-warning" role="status" aria-live="polite">
          <AlertTriangle aria-hidden="true" />
          <span>{error || `No se pudo completar el directorio de ${selectedCountryName}.`}</span>
          <button type="button" onClick={onRetry} className="tv-focus"><RefreshCw aria-hidden="true" />Reintentar</button>
        </div>
      )}

      {additionalChannels.length > 0 ? (
        <div className="home-v5-channel-rail" role="region" aria-label={`Más señales disponibles ${directoryLabel}`}>
          {additionalChannels.map((channel) => (
            <button key={channel.id} type="button" onClick={() => onPlayChannel(channel)} className="home-v5-channel-card tv-focus">
              <span className="home-v5-channel-mark"><ChannelBrandMark channel={channel} /></span>
              <span className="home-v5-channel-copy"><strong>{channel.name}</strong><span>{channel.country || channel.group || 'Señal en vivo'}</span></span>
              <ArrowRight className="home-v5-channel-arrow" aria-hidden="true" />
            </button>
          ))}
        </div>
      ) : status === 'ready' ? (
        <div className="home-v5-channel-empty"><Tv aria-hidden="true" /><span>Estas son todas las señales compatibles cargadas para esta selección.</span></div>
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
    { label: 'TV EN VIVO', detail: 'Señales, países y categorías', icon: Tv, action: onStartWatching, image: newsBackdrop },
    { label: 'MODO CINE', detail: 'Películas y series para descubrir', icon: Film, action: onOpenCine, image: cinemaBackdrop },
    { label: 'DEPORTES', detail: 'Señales y contenido deportivo', icon: Trophy, action: onOpenSports, image: sportsBackdrop },
    { label: 'INFANTIL', detail: 'Un espacio para toda la familia', icon: Baby, action: onOpenKids, image: kidsBackdrop },
    { label: 'MÚSICA', detail: 'Canales y sonidos', icon: Music2, action: onOpenMusic, image: musicBackdrop },
    { label: 'RADIOS', detail: 'Emisoras para escuchar', icon: AudioLines, action: onOpenRadio, image: radioBackdrop },
  ];
  return (
    <div className="home-experience-v5">
      <HomeHero channels={recommendedChannels} onPlayChannel={onPlayFeaturedChannel} onStartWatching={onStartWatching} onOpenFavorites={onOpenFavorites} />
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
      <section className="home-v5-section" aria-label="Explorar secciones">
        <div className="home-v5-section-heading"><div><span className="home-v5-section-kicker"><Sparkles aria-hidden="true" />DESCUBRÍ MILTVPLUS</span><h2>Explorá por categoría</h2><p>Entrá directamente a cada espacio de entretenimiento.</p></div></div>
        <div className="home-v5-category-rail" role="region" aria-label="Categorías de MILTVPLUS">
          {categories.map((item) => {
            const Icon = item.icon;
            return (
              <button key={item.label} type="button" onClick={item.action} aria-label={'Abrir ' + item.label + ': ' + item.detail} data-category={item.label.toLowerCase().replaceAll(' ', '-')} className="home-v5-category-card tv-focus">
                {item.image && <img className="home-v5-category-image" src={item.image} alt="" aria-hidden="true" loading="lazy" decoding="async" />}
                <span className="home-v5-category-shade" aria-hidden="true" />
                <span className="home-v5-category-art" data-art={item.label.toLowerCase().replaceAll(' ', '-')} aria-hidden="true" />
                <span className="home-v5-category-top"><span className="home-v5-category-icon"><Icon aria-hidden="true" /></span><ArrowRight className="home-v5-category-arrow" aria-hidden="true" /></span>
                <span className="home-v5-category-copy"><strong>{item.label}</strong><span>{item.detail}</span><em>Explorar sección</em></span>
              </button>
            );
          })}
        </div>
      </section>
      <section className="home-v5-library-grid" aria-label="Biblioteca y privacidad">
        <button type="button" onClick={onOpenFavorites} className="home-v5-library-card tv-focus"><span className="home-v5-library-icon"><Star aria-hidden="true" /></span><span className="home-v5-library-copy"><strong>Tu biblioteca</strong><span>{favoritesCount} elementos guardados en este dispositivo.</span></span><ArrowRight className="home-v5-library-arrow" aria-hidden="true" /></button>
        <button type="button" onClick={onOpenPrivacyControls} className="home-v5-library-card tv-focus"><span className="home-v5-library-icon"><ShieldCheck aria-hidden="true" /></span><span className="home-v5-library-copy"><strong>Privacidad y control parental</strong><span>Administrá el PIN local y las opciones de privacidad.</span></span><ArrowRight className="home-v5-library-arrow" aria-hidden="true" /></button>
      </section>
      <section className="home-v5-parental-section" aria-label="Acceso restringido mayores de 18">
        <TarjetaAccesoRestringido parentalLockEnabled={parentalLockEnabled} isUnlocked={isAdultUnlocked} privateCount={privateCount} onEntrarZonaPrivada={onOpenZonaPrivada} onBloquear={onLockAdultSession} />
      </section>
      <footer className="home-v5-footer"><span>MILTVPLUS OFICIAL · Tu televisión, a tu manera.</span><button type="button" onClick={onMoreInfo} className="tv-focus"><Info aria-hidden="true" />Acerca de MILTVPLUS</button></footer>
    </div>
  );
});
