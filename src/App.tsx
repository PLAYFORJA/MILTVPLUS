import { useCallback, useEffect, useMemo, useState } from 'react';
import { Globe, Lock, Search, Shield, Tv } from 'lucide-react';
import { ChannelCard } from './components/ChannelCard';
import { ImportM3uModal } from './components/ImportM3uModal';
import { PinGateModal } from './components/PinGateModal';
import { SportsSection } from './components/SportsSection';
import { TopBar } from './components/TopBar';
import { VideoPlayer } from './components/VideoPlayer';
import { COUNTRIES, INITIAL_CHANNELS, SPORT_EVENTS } from './data/channels';
import { Channel, ChannelCategory, SectionId } from './types/tv';

const FAVORITES_KEY = 'miltvplus_favorites';
const CUSTOM_CHANNELS_KEY = 'miltvplus_custom_channels';
const ADULT_PIN_KEY = 'miltvplus_adult_pin';

const LIVE_CATEGORIES: ChannelCategory[] = [
  'Todas',
  'Noticias',
  'Entretenimiento',
  'Cine',
  'Deportes',
  'Documentales',
  'Música',
  'Infantil',
];

function readStoredList<T>(key: string, fallback: T[]): T[] {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : fallback;
  } catch {
    return fallback;
  }
}

export function App() {
  const [activeSection, setActiveSection] = useState<SectionId>('live');
  const [selectedCountry, setSelectedCountry] = useState<string>('ALL');
  const [selectedCategory, setSelectedCategory] = useState<ChannelCategory>('Todas');
  const [searchQuery, setSearchQuery] = useState('');

  const [customChannels, setCustomChannels] = useState<Channel[]>(() =>
    readStoredList<Channel>(CUSTOM_CHANNELS_KEY, [])
  );
  const [favorites, setFavorites] = useState<string[]>(() =>
    readStoredList<string>(FAVORITES_KEY, ['es-24h-global', 'es-deportes-1'])
  );

  const [adultPin, setAdultPin] = useState<string>(() => {
    try {
      return window.localStorage.getItem(ADULT_PIN_KEY) || '1818';
    } catch {
      return '1818';
    }
  });
  const [isAdultUnlocked, setIsAdultUnlocked] = useState(false);
  const [showPinGate, setShowPinGate] = useState(false);
  const [showImportModal, setShowImportModal] = useState(false);
  const [newPinDraft, setNewPinDraft] = useState('');
  const [pinSavedNotice, setPinSavedNotice] = useState(false);

  const allChannels = useMemo(
    () => [...customChannels, ...INITIAL_CHANNELS],
    [customChannels]
  );

  const [activeChannelId, setActiveChannelId] = useState<string>(
    () => INITIAL_CHANNELS[0]?.id ?? ''
  );

  useEffect(() => {
    try {
      window.localStorage.setItem(FAVORITES_KEY, JSON.stringify(favorites));
    } catch {
      // Ignore storage quota errors
    }
  }, [favorites]);

  useEffect(() => {
    try {
      window.localStorage.setItem(CUSTOM_CHANNELS_KEY, JSON.stringify(customChannels));
    } catch {
      // Ignore storage quota errors
    }
  }, [customChannels]);

  const visibleChannels = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();

    if (activeSection === 'adult') {
      if (!isAdultUnlocked) return [];
      return allChannels.filter(
        (ch) =>
          ch.isAdult &&
          (!query ||
            ch.name.toLowerCase().includes(query) ||
            ch.countryName.toLowerCase().includes(query))
      );
    }

    if (activeSection === 'favorites') {
      return allChannels.filter((ch) => {
        if (ch.isAdult && !isAdultUnlocked) return false;
        if (!favorites.includes(ch.id)) return false;
        if (!query) return true;
        return (
          ch.name.toLowerCase().includes(query) ||
          ch.countryName.toLowerCase().includes(query) ||
          ch.currentProgram.title.toLowerCase().includes(query)
        );
      });
    }

    return allChannels.filter((ch) => {
      if (ch.isAdult) return false;
      if (selectedCountry !== 'ALL' && ch.countryCode !== selectedCountry) return false;
      if (selectedCategory !== 'Todas' && ch.category !== selectedCategory) return false;
      if (!query) return true;
      return (
        ch.name.toLowerCase().includes(query) ||
        ch.countryName.toLowerCase().includes(query) ||
        ch.currentProgram.title.toLowerCase().includes(query)
      );
    });
  }, [
    activeSection,
    allChannels,
    favorites,
    isAdultUnlocked,
    searchQuery,
    selectedCategory,
    selectedCountry,
  ]);

  const activeChannel = useMemo(
    () => allChannels.find((ch) => ch.id === activeChannelId) ?? visibleChannels[0] ?? null,
    [activeChannelId, allChannels, visibleChannels]
  );

  const handleSelectSection = (section: SectionId) => {
    if (section === 'adult' && !isAdultUnlocked) {
      setShowPinGate(true);
      return;
    }
    setActiveSection(section);
  };

  const handleToggleFavorite = useCallback((channelId: string) => {
    setFavorites((prev) =>
      prev.includes(channelId) ? prev.filter((id) => id !== channelId) : [...prev, channelId]
    );
  }, []);

  const handleRemoveCustomChannel = useCallback((channelId: string) => {
    setCustomChannels((prev) => prev.filter((ch) => ch.id !== channelId));
  }, []);

  const handleStepChannel = useCallback(
    (direction: -1 | 1) => {
      if (visibleChannels.length === 0) return;
      const idx = visibleChannels.findIndex((ch) => ch.id === activeChannelId);
      const nextIdx =
        idx === -1
          ? 0
          : (idx + direction + visibleChannels.length) % visibleChannels.length;
      setActiveChannelId(visibleChannels[nextIdx].id);
    },
    [activeChannelId, visibleChannels]
  );

  // Smart TV D-Pad / Keyboard navigation support
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName?.toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select') return;
      if (showPinGate || showImportModal) {
        if (e.key === 'Escape') {
          setShowPinGate(false);
          setShowImportModal(false);
        }
        return;
      }

      if (e.key === 'ChannelUp' || e.key === 'PageUp') {
        e.preventDefault();
        handleStepChannel(-1);
      } else if (e.key === 'ChannelDown' || e.key === 'PageDown') {
        e.preventDefault();
        handleStepChannel(1);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [handleStepChannel, showImportModal, showPinGate]);

  const handleWatchSportChannel = (channelId: string) => {
    setActiveChannelId(channelId);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleImportChannels = (imported: Channel[]) => {
    setCustomChannels((prev) => [...imported, ...prev]);
    if (imported[0]) {
      setActiveChannelId(imported[0].id);
      if (imported[0].isAdult && !isAdultUnlocked) {
        setShowPinGate(true);
      } else {
        setActiveSection(imported[0].isAdult ? 'adult' : 'live');
      }
    }
  };

  const handleSaveNewPin = (e: React.FormEvent) => {
    e.preventDefault();
    if (!/^\d{4}$/.test(newPinDraft)) return;
    setAdultPin(newPinDraft);
    try {
      window.localStorage.setItem(ADULT_PIN_KEY, newPinDraft);
    } catch {
      // Ignore storage errors
    }
    setNewPinDraft('');
    setPinSavedNotice(true);
    window.setTimeout(() => setPinSavedNotice(false), 2500);
  };

  return (
    <div className="flex min-h-screen flex-col bg-[#0B0E14] text-slate-100">
      <TopBar
        activeSection={activeSection}
        onSelectSection={handleSelectSection}
        onOpenImport={() => setShowImportModal(true)}
      />

      <main className="mx-auto w-full max-w-[1440px] flex-1 px-4 py-6 sm:px-6 lg:px-8">
        {/* Main Player always available when watching Live, Sports, Favorites, or unlocked +18 */}
        <div className="mb-8">
          <VideoPlayer
            channel={activeChannel}
            isFavorite={activeChannel ? favorites.includes(activeChannel.id) : false}
            onToggleFavorite={handleToggleFavorite}
            onPrevChannel={() => handleStepChannel(-1)}
            onNextChannel={() => handleStepChannel(1)}
          />
        </div>

        {activeSection === 'sports' ? (
          <SportsSection
            events={SPORT_EVENTS}
            activeChannelId={activeChannelId}
            onWatchChannel={handleWatchSportChannel}
          />
        ) : (
          <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
            {/* Country Sidebar (shown in TV en Vivo) */}
            {activeSection === 'live' && (
              <aside aria-label="Canales por país" className="lg:col-span-3">
                <div className="rounded-xl border border-slate-800/80 bg-[#131822] p-4">
                  <div className="mb-3 flex items-center gap-2 text-xs font-semibold text-slate-300">
                    <Globe className="h-4 w-4 text-blue-400" />
                    <span>Canales por País</span>
                  </div>

                  <div className="flex flex-row gap-1.5 overflow-x-auto pb-1 lg:flex-col lg:overflow-visible lg:pb-0">
                    {COUNTRIES.map((country) => {
                      const active = selectedCountry === country.code;
                      const count =
                        country.code === 'ALL'
                          ? allChannels.filter((c) => !c.isAdult).length
                          : allChannels.filter(
                              (c) => !c.isAdult && c.countryCode === country.code
                            ).length;

                      return (
                        <button
                          key={country.code}
                          type="button"
                          onClick={() => setSelectedCountry(country.code)}
                          className={`flex items-center justify-between gap-3 rounded-lg px-3 py-2 text-left text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                            active
                              ? 'bg-blue-600 text-white'
                              : 'text-slate-300 hover:bg-slate-800/80 hover:text-white'
                          }`}
                        >
                          <span className="truncate">{country.name}</span>
                          <span
                            className={`font-mono tabular-nums ${
                              active ? 'text-blue-100' : 'text-slate-500'
                            }`}
                          >
                            {count}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </aside>
            )}

            {/* Main Guide & Filters */}
            <section
              aria-label="Guía de canales"
              className={activeSection === 'live' ? 'lg:col-span-9' : 'lg:col-span-12'}
            >
              {/* Adult Section Header Controls */}
              {activeSection === 'adult' && isAdultUnlocked && (
                <div className="mb-6 flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-800 bg-[#131822] p-4">
                  <div className="flex items-center gap-3">
                    <Shield className="h-5 w-5 text-blue-400" />
                    <div>
                      <h2 className="font-display text-base font-semibold text-white">
                        Sección +18 Desbloqueada
                      </h2>
                      <p className="text-xs text-slate-400">
                        Acceso protegido por control parental. Puedes bloquear la sección en cualquier momento.
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-3">
                    <form onSubmit={handleSaveNewPin} className="flex items-center gap-2">
                      <input
                        type="password"
                        inputMode="numeric"
                        maxLength={4}
                        value={newPinDraft}
                        onChange={(e) =>
                          setNewPinDraft(e.target.value.replace(/\D/g, '').slice(0, 4))
                        }
                        placeholder="Nuevo PIN"
                        aria-label="Nuevo PIN de 4 dígitos"
                        className="w-28 rounded-lg border border-slate-700 bg-[#0B0E14] px-3 py-1.5 font-mono text-xs text-white placeholder:text-slate-500 focus:border-blue-500 focus:outline-none"
                      />
                      <button
                        type="submit"
                        disabled={newPinDraft.length !== 4}
                        className="rounded-lg border border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-800 disabled:opacity-40"
                      >
                        {pinSavedNotice ? 'PIN guardado' : 'Cambiar PIN'}
                      </button>
                    </form>

                    <button
                      type="button"
                      onClick={() => {
                        setIsAdultUnlocked(false);
                        setActiveSection('live');
                        if (activeChannel?.isAdult && INITIAL_CHANNELS[0]) {
                          setActiveChannelId(INITIAL_CHANNELS[0].id);
                        }
                      }}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-slate-800 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-slate-700"
                    >
                      <Lock className="h-3.5 w-3.5" />
                      <span>Bloquear sección</span>
                    </button>
                  </div>
                </div>
              )}

              {/* Search & Category Filter Toolbar */}
              <div className="mb-5 flex flex-col gap-4 border-b border-slate-800 pb-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="relative w-full sm:max-w-xs">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
                  <input
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Buscar canal, país o programa..."
                    aria-label="Buscar canal"
                    className="w-full rounded-lg border border-slate-800 bg-[#131822] py-2 pl-9 pr-3 text-sm text-white placeholder:text-slate-500 focus:border-blue-500 focus:outline-none"
                  />
                </div>

                {activeSection === 'live' && (
                  <div className="flex items-center gap-1 overflow-x-auto rounded-lg bg-[#131822] p-1">
                    {LIVE_CATEGORIES.map((category) => {
                      const active = selectedCategory === category;
                      return (
                        <button
                          key={category}
                          type="button"
                          onClick={() => setSelectedCategory(category)}
                          className={`rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                            active
                              ? 'bg-blue-600 text-white'
                              : 'text-slate-400 hover:text-slate-100'
                          }`}
                        >
                          {category}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Channel Grid */}
              {visibleChannels.length === 0 ? (
                <div className="flex flex-col items-center justify-center rounded-xl border border-slate-800 bg-[#131822] p-12 text-center">
                  <Tv className="mb-3 h-8 w-8 text-slate-500" />
                  <p className="font-display text-base font-semibold text-white">
                    {activeSection === 'favorites'
                      ? 'Aún no tienes canales en favoritos'
                      : 'No hay canales que coincidan con tu filtro'}
                  </p>
                  <p className="mt-1 text-xs text-slate-400">
                    {activeSection === 'favorites'
                      ? 'Pulsa el icono de estrella en cualquier canal para guardarlo aquí.'
                      : 'Prueba otro país, categoría o limpia la búsqueda actual.'}
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedCountry('ALL');
                      setSelectedCategory('Todas');
                      setSearchQuery('');
                      if (activeSection === 'favorites') setActiveSection('live');
                    }}
                    className="mt-4 rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-500"
                  >
                    {activeSection === 'favorites' ? 'Explorar canales' : 'Restablecer filtros'}
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
                  {visibleChannels.map((channel) => (
                    <ChannelCard
                      key={channel.id}
                      channel={channel}
                      isSelected={activeChannel?.id === channel.id}
                      isFavorite={favorites.includes(channel.id)}
                      onSelect={(ch) => setActiveChannelId(ch.id)}
                      onToggleFavorite={handleToggleFavorite}
                      onRemoveCustom={handleRemoveCustomChannel}
                    />
                  ))}
                </div>
              )}
            </section>
          </div>
        )}
      </main>

      <footer className="border-t border-slate-800/80 bg-[#0B0E14] py-5 text-center text-xs text-slate-500">
        MILTVPLUS · Entretenimiento global para Smart TV, Android TV Box, móvil y escritorio
      </footer>

      {showPinGate && (
        <PinGateModal
          expectedPin={adultPin}
          onUnlock={() => {
            setIsAdultUnlocked(true);
            setShowPinGate(false);
            setActiveSection('adult');
            const firstAdult = allChannels.find((ch) => ch.isAdult);
            if (firstAdult) setActiveChannelId(firstAdult.id);
          }}
          onCancel={() => setShowPinGate(false)}
        />
      )}

      {showImportModal && (
        <ImportM3uModal
          onImportChannels={handleImportChannels}
          onClose={() => setShowImportModal(false)}
        />
      )}
    </div>
  );
}

export default App;
