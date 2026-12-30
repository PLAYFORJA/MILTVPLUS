import { useCallback, useEffect, useRef, useState } from 'react'
import { Capacitor } from '@capacitor/core'
import { App as NativeApp } from '@capacitor/app'
import {
  Activity, AlertCircle, ArrowLeft, AudioLines, CalendarClock, CheckCircle2, Search,
  LoaderCircle, Play, Plus, RadioTower, RefreshCw, Star, Tv2, X,
} from 'lucide-react'
import { runStartup, type StartupUpdate } from './startup/runStartup'
import { supabase } from './lib/supabase'
import PlaybackPlayer, { type PlaybackPayload } from './PlaybackPlayer'
import { findDirectionalFocusTarget, shouldPreserveNativeInputArrowKey, type TvDirection } from './lib/tvNavigation'
import PlaylistManager from './PlaylistManager'
import { getLocalEpgProgramsForPlaylist, getLocalPlaylists, setLocalChannelFavorite, type LocalPlaylist } from './lib/playlistStore'
import EPGGuide, { type EPGGuideChannel } from './EPGGuide'
import {
  VipBrand, VipHome, VipFavorites, VipLists, VipSearch, VipSettings, VipPresentation,
  VipPageHeader, type VipCatalogItem, type VipRoute,
} from './VipScreens'

type Section = 'live_tv' | 'radio' | 'music'
type Screen = 'startup' | VipRoute | Section
type CatalogItem = {
  id: string
  title: string
  description: string | null
  artwork_url: string | null
  display_number: number | null
  sourceType: 'catalog' | 'playlist'
  playlistId?: string
  streamUrl?: string
  streamType?: PlaybackPayload['streamType']
  favorite?: boolean
  category: Section
}

const initial: StartupUpdate = { percent: 0, current: 'Preparando el sistema…', completed: [] }
const modules = [
  { id: 'live_tv' as const, title: 'TV en vivo', eyebrow: 'EN DIRECTO', description: 'Canales y programación en tiempo real.', icon: Tv2, theme: 'tv' },
  { id: 'radio' as const, title: 'Radios', eyebrow: 'SONIDO EN TODAS PARTES', description: 'Emisoras para acompañar cada momento.', icon: RadioTower, theme: 'radio' },
  { id: 'music' as const, title: 'Música', eyebrow: 'TU BANDA SONORA', description: 'Una selección musical para disfrutar.', icon: AudioLines, theme: 'music' },
]
const labels: Record<Section, string> = {
  live_tv: 'TV en vivo',
  radio: 'Radios',
  music: 'Música',
}

async function playbackErrorLabel(error: unknown): Promise<string> {
  const context = (error as { context?: unknown } | null)?.context
  if (context instanceof Response) {
    try {
      const body = await context.clone().json() as { error?: string }
      switch (body.error) {
        case 'content_not_published_or_stream_unavailable':
          return 'Este contenido no está publicado o su señal no está disponible.'
        case 'provider_requires_server_side_playback_proxy':
          return 'Esta fuente necesita el servidor seguro de reproducción, que todavía no está habilitado.'
        case 'valid_publishable_api_key_required':
          return 'La aplicación no pudo validar su conexión pública con el servicio.'
        case 'playback_backend_not_configured':
          return 'El servicio de reproducción necesita configuración del backend.'
        default:
          return body.error ?? 'No se pudo iniciar la reproducción.'
      }
    } catch {
      return 'No se pudo interpretar la respuesta del servicio de reproducción.'
    }
  }
  return error instanceof Error ? error.message : 'No se pudo iniciar la reproducción.'
}

export default function App() {
  const [screen, setScreen] = useState<Screen>('startup')
  const [startup, setStartup] = useState(initial)
  const [busy, setBusy] = useState(false)
  const [items, setItems] = useState<CatalogItem[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [playback, setPlayback] = useState<PlaybackPayload | null>(null)
  const [playbackBusyItemId, setPlaybackBusyItemId] = useState<string | null>(null)
  const [playbackError, setPlaybackError] = useState<string | null>(null)
  const [playlists, setPlaylists] = useState<LocalPlaylist[]>([])
  const [playlistManagerOpen, setPlaylistManagerOpen] = useState(false)
  const [selectedPlaylistId, setSelectedPlaylistId] = useState('all')
  const [sectionSearch, setSectionSearch] = useState('')
  const [selectedGroup, setSelectedGroup] = useState('all')
  const [epgNow, setEpgNow] = useState(() => Date.now())
  const [playlistStorageError, setPlaylistStorageError] = useState<string | null>(null)
  const [epgGuideOpen, setEpgGuideOpen] = useState(false)
  const [epgGuideChannels, setEpgGuideChannels] = useState<EPGGuideChannel[]>([])
  const [autoPlay, setAutoPlay] = useState(() => {
    try { return window.localStorage.getItem('miltvplus-autoplay') !== 'false' } catch { return true }
  })
  const requestSequence = useRef(0)
  const backButtonRef = useRef<HTMLButtonElement | null>(null)
  const settingsBackHandler = useRef<(() => boolean) | null>(null)
  const registerSettingsBackHandler = useCallback((handler: (() => boolean) | null) => {
    settingsBackHandler.current = handler
  }, [])

  async function start() {
    if (busy) return
    setBusy(true)
    setStartup(initial)
    setScreen('startup')
    try {
      await runStartup(setStartup)
      setScreen('home')
    } catch {
      // The startup runner reports the exact error in its visible state.
    } finally {
      setBusy(false)
    }
  }

  useEffect(() => {
    void start()
  }, [])

  useEffect(() => {
    try { window.localStorage.setItem('miltvplus-autoplay', String(autoPlay)) } catch { /* storage can be disabled */ }
  }, [autoPlay])

  useEffect(() => {
    if (screen !== 'favorites' && screen !== 'lists' && screen !== 'search') return
    let active = true
    void getLocalPlaylists().then(value => {
      if (active) {
        setPlaylists(value)
        setPlaylistStorageError(null)
      }
    }).catch(cause => {
      if (active) setPlaylistStorageError(cause instanceof Error ? cause.message : 'No se pudo leer la biblioteca local.')
    })
    return () => { active = false }
  }, [screen])

  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return

    let active = true
    let removeListener: (() => void) | undefined

    void NativeApp.addListener('backButton', () => {
      if (epgGuideOpen) {
        setEpgGuideOpen(false)
        return
      }
      if (screen === 'settings' && settingsBackHandler.current?.()) return
      if (playlistManagerOpen) {
        setPlaylistManagerOpen(false)
        return
      }
      if (playback) {
        setPlayback(null)
        return
      }
      if (screen !== 'home' && screen !== 'startup') {
        setScreen('home')
        return
      }
      void NativeApp.exitApp()
    }).then(handle => {
      removeListener = () => { void handle.remove() }
      if (!active) removeListener()
    })

    return () => {
      active = false
      removeListener?.()
    }
  }, [screen, playback, playlistManagerOpen, epgGuideOpen])

  async function load(section: Section) {
    const requestId = ++requestSequence.current
    setPlayback(null)
    setPlaybackError(null)
    setItems([])
    setError(null)
    if (!supabase) {
      setError('Falta configurar la conexión con Supabase.')
      return
    }

    setLoading(true)
    try {
      const category = await supabase
        .from('content_categories')
        .select('id')
        .eq('slug', section)
        .eq('is_enabled', true)
        .maybeSingle()

      if (category.error) throw category.error
      if (!category.data) throw new Error('Esta sección no está habilitada en el catálogo.')

      const result = await supabase
        .from('content_items')
        .select('id,title,description,artwork_url,display_number')
        .eq('category_id', category.data.id)
        .eq('is_active', true)
        .order('sort_order')

      if (result.error) throw result.error
      let localPlaylists: LocalPlaylist[] = []
      try {
        localPlaylists = await getLocalPlaylists()
        setPlaylists(localPlaylists)
        if (selectedPlaylistId !== 'all' && !localPlaylists.some(playlist => playlist.id === selectedPlaylistId)) setSelectedPlaylistId('all')
        setPlaylistStorageError(null)
      } catch (cause) {
        setPlaylistStorageError(cause instanceof Error ? cause.message : 'No se pudo abrir la biblioteca local de listas.')
      }
      const selectedLocalPlaylists = localPlaylists.filter(playlist => selectedPlaylistId === 'all' || playlist.id === selectedPlaylistId)
      if (section === 'live_tv') {
        try {
          const epgByPlaylist = await Promise.all(selectedLocalPlaylists.map(async playlist => ({
            playlistId: playlist.id,
            programs: await getLocalEpgProgramsForPlaylist(playlist.id),
          })))
          const programsByPlaylist = new Map(epgByPlaylist.map(entry => [entry.playlistId, entry.programs] as const))
          const guideChannels: EPGGuideChannel[] = selectedLocalPlaylists.flatMap(playlist => playlist.channels
            .filter(channel => channel.section === 'live_tv')
            .map(channel => ({
              id: channel.id,
              title: channel.title,
              logoUrl: channel.logoUrl,
              programs: programsByPlaylist.get(playlist.id)?.filter(program => program.channelId === channel.id) ?? [],
            })))
          if (requestId === requestSequence.current) setEpgGuideChannels(guideChannels)
        } catch (cause) {
          if (requestId === requestSequence.current) setPlaylistStorageError(cause instanceof Error ? cause.message : 'No se pudo consultar la guía EPG local.')
        }
      } else if (requestId === requestSequence.current) {
        setEpgGuideChannels([])
        setEpgGuideOpen(false)
      }

      const localItems: CatalogItem[] = selectedLocalPlaylists
        .filter(playlist => selectedPlaylistId === 'all' || playlist.id === selectedPlaylistId)
        .flatMap(playlist => playlist.channels
          .filter(channel => channel.section === section)
          .map(channel => ({
            id: channel.id, title: channel.title, description: channel.groupTitle,
            artwork_url: channel.logoUrl, display_number: null,
            sourceType: 'playlist' as const, playlistId: playlist.id,
            streamUrl: channel.streamUrl, streamType: channel.streamType, favorite: channel.favorite,
            category: channel.section,
          })))
      const catalogItems: CatalogItem[] = (result.data ?? []).map(item => ({ ...item, sourceType: 'catalog' as const, category: section }))
      if (requestId === requestSequence.current) setItems([...localItems, ...catalogItems])
    } catch (cause) {
      if (requestId === requestSequence.current) {
        setError(cause instanceof Error ? cause.message : 'No se pudo consultar el catálogo.')
      }
    } finally {
      if (requestId === requestSequence.current) setLoading(false)
    }
  }

  async function playItem(item: CatalogItem) {
    if (playbackBusyItemId) return
    setPlaybackError(null)
    if (item.sourceType === 'playlist' && item.streamUrl) {
      setPlayback({
        itemId: item.id, title: item.title, category: item.category,
        description: item.description, artworkUrl: item.artwork_url,
        streamType: item.streamType ?? 'direct', streamUrl: item.streamUrl,
      })
      return
    }
    if (!supabase) return
    setPlaybackBusyItemId(item.id)
    try {
      const { data, error } = await supabase.functions.invoke<PlaybackPayload>('public-playback', {
        body: { contentItemId: item.id },
      })
      if (error) throw new Error(await playbackErrorLabel(error))
      if (!data || !data.streamUrl || !data.itemId) {
        throw new Error('El servicio no devolvió una señal de reproducción válida.')
      }
      setPlayback(data)
    } catch (cause) {
      setPlaybackError(await playbackErrorLabel(cause))
    } finally {
      setPlaybackBusyItemId(null)
    }
  }

  async function toggleFavorite(item: CatalogItem | VipCatalogItem) {
    if (!item.playlistId) return
    try {
      await setLocalChannelFavorite(item.playlistId, item.id, !item.favorite)
      const updated = await getLocalPlaylists()
      setPlaylists(updated)
      if (screen === item.category) await load(item.category)
    } catch (cause) {
      setPlaylistStorageError(cause instanceof Error ? cause.message : 'No se pudo guardar el favorito.')
    }
  }

  async function clearLocalFavorites() {
    try {
      const favoriteChannels = playlists.flatMap(playlist =>
        playlist.channels.filter(channel => channel.favorite).map(channel => ({ playlistId: playlist.id, id: channel.id })),
      )
      for (const item of favoriteChannels) {
        await setLocalChannelFavorite(item.playlistId, item.id, false)
      }
      setPlaylists(await getLocalPlaylists())
      if (screen === 'live_tv' || screen === 'radio' || screen === 'music') await load(screen)
    } catch (cause) {
      setPlaylistStorageError(cause instanceof Error ? cause.message : 'No se pudieron limpiar los favoritos.')
    }
  }

  useEffect(() => {
    if (screen !== 'live_tv') return
    const timer = window.setInterval(() => setEpgNow(Date.now()), 30_000)
    return () => window.clearInterval(timer)
  }, [screen])

  useEffect(() => {
    if (screen === 'live_tv' || screen === 'radio' || screen === 'music') {
      setSectionSearch('')
      setSelectedGroup('all')
      void load(screen)
    }
  }, [screen, selectedPlaylistId])

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const backKeys = ['Escape', 'Backspace', 'BrowserBack', 'GoBack']
      if (playback && backKeys.includes(event.key)) {
        event.preventDefault()
        setPlayback(null)
        return
      }
      if (backKeys.includes(event.key) && epgGuideOpen) {
        event.preventDefault()
        setEpgGuideOpen(false)
        return
      }
      if (backKeys.includes(event.key) && playlistManagerOpen) {
        event.preventDefault()
        setPlaylistManagerOpen(false)
        return
      }
      if (backKeys.includes(event.key) && screen !== 'home' && screen !== 'startup') {
        event.preventDefault()
        setScreen('home')
        return
      }

      // Let native media and form controls consume their own arrow keys.
      if (event.target instanceof HTMLMediaElement) return
      if (event.target instanceof HTMLTextAreaElement || event.target instanceof HTMLSelectElement) return
      if (event.target instanceof HTMLInputElement) {
        const inputType = event.target.type
        const inputDirections: Record<string, TvDirection> = {
          ArrowLeft: 'left',
          ArrowRight: 'right',
          ArrowUp: 'up',
          ArrowDown: 'down',
        }
        const inputDirection = inputDirections[event.key]
        if (inputDirection && shouldPreserveNativeInputArrowKey(inputType, inputDirection)) return
      }
      if ((event.target as HTMLElement | null)?.isContentEditable) return

      const directions: Record<string, TvDirection> = {
        ArrowLeft: 'left',
        ArrowRight: 'right',
        ArrowUp: 'up',
        ArrowDown: 'down',
      }
      const direction = directions[event.key]
      if (!direction) return

      // Full-screen playback is a modal focus region. Inline live TV keeps
      // the channel list navigable below the player, like a TV guide layout.
      const modalPlayer = Boolean(playback && screen !== 'live_tv')
      const playerRoot = modalPlayer
        ? document.querySelector<HTMLElement>('.player-overlay:not(.vip-inline-player)')
        : null
      const scope: ParentNode = playerRoot ?? document
      const selector = [
        'button:not(:disabled)',
        'a[href]',
        'input:not([type="hidden"]):not(:disabled)',
        'select:not(:disabled)',
        'textarea:not(:disabled)',
        '[role="button"]:not([aria-disabled="true"])',
        '[tabindex]:not([tabindex="-1"])',
      ].join(',')
      const focusable = Array.from(scope.querySelectorAll<HTMLElement>(selector)).filter(element => {
        if (element.getAttribute('aria-disabled') === 'true' ||
          element.closest('[hidden], [aria-hidden="true"], [inert]')) return false
        const style = window.getComputedStyle(element)
        const rect = element.getBoundingClientRect()
        // Do not use offsetParent here: Android WebView reports null for
        // fixed-position player controls even when they are visible.
        return style.display !== 'none' && style.visibility !== 'hidden' &&
          rect.width > 0 && rect.height > 0 && element.getClientRects().length > 0
      })
      if (!focusable.length) return

      const active = document.activeElement as HTMLElement | null
      const currentIndex = active
        ? focusable.findIndex(element => element === active || element.contains(active))
        : -1
      if (currentIndex < 0) {
        const first = ['ArrowDown', 'ArrowRight'].includes(event.key)
          ? focusable[0]
          : focusable[focusable.length - 1]
        first?.focus()
        first?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
        event.preventDefault()
        return
      }

      const current = focusable[currentIndex]
      const next = findDirectionalFocusTarget(
        current.getBoundingClientRect(),
        focusable
          .filter((_, index) => index !== currentIndex)
          .map(element => ({ value: element, rect: element.getBoundingClientRect() })),
        direction,
      )
      if (next) {
        next.focus()
        next.scrollIntoView({ block: 'nearest', inline: 'nearest' })
      }
      // Prevent arrow-key page scrolling at the edge of a navigation region.
      event.preventDefault()
    }

    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [screen, playback, playlistManagerOpen, epgGuideOpen])

  useEffect(() => {
    if (!playback && screen !== 'home' && screen !== 'startup') {
      backButtonRef.current?.focus()
    }
  }, [screen, playback])

  if (screen === 'home') {
    return <VipHome onNavigate={route => setScreen(route)} />
  }

  if (screen === 'startup') {
    return (
      <main className="startup-screen">
        <div className="ambient ambient-one" />
        <div className="ambient ambient-two" />
        <section className="startup-panel">
          <VipBrand />
          <div className="vip-splash-light" aria-hidden="true"><span /></div>
          <div className="vip-splash-caption">MILTVPLUS · SMART TV EXPERIENCE</div>
          <div className="eyebrow">SISTEMA DE INICIO INTELIGENTE</div>
          <h1>{startup.error ? 'No pudimos completar el inicio' : 'Una experiencia extraordinaria'}</h1>
          <p className="startup-copy">
            {startup.error
              ? 'Revisá la configuración o la conexión y volvé a intentarlo.'
              : 'Estamos verificando los servicios y preparando tu entretenimiento.'}
          </p>
          <div className="progress-meta">
            <span>{startup.error ? 'ARRANQUE INTERRUMPIDO' : 'PREPARANDO MILTVPLUS'}</span>
            <strong>{startup.percent}%</strong>
          </div>
          <div className="progress-track">
            <div className="progress-fill" style={{ width: startup.percent + '%' }} />
          </div>
          <div className="current-step">
            {busy
              ? <LoaderCircle className="spin" size={16} />
              : startup.error ? <AlertCircle size={16} /> : <CheckCircle2 size={16} />}
            <span>{startup.error ? 'ERROR · ' + startup.error : startup.current}</span>
          </div>
          <div className="steps">
            {[
              ['runtime', 'Inicializando aplicación'],
              ['configuration', 'Cargando configuración'],
              ['backend', 'Conectando con el servidor'],
              ['storage', 'Preparando almacenamiento'],
              ['playlists', 'Cargando listas guardadas'],
              ['channels', 'Procesando canales'],
              ['epg', 'Cargando programación EPG'],
              ['player', 'Preparando reproductor'],
              ['catalog', 'Comprobando contenido disponible'],
              ['ready', 'Carga completada'],
            ].map(([id, label]) => (
              <div className={'step ' + (startup.completed.includes(id) ? 'done' : '')} key={id}>
                <span className="step-dot">{startup.completed.includes(id) ? '✓' : '·'}</span>
                {label}
              </div>
            ))}
          </div>
          {startup.error && (
            <button className="retry" onClick={() => void start()} disabled={busy}>
              <RefreshCw size={16} /> Reintentar arranque
            </button>
          )}
          <div className="secure-note">
            <Activity size={13} /> El progreso avanza únicamente cuando cada comprobación termina correctamente.
          </div>
        </section>
        <div className="bottom-note">MILTVPLUS <span>·</span> ENTRETENIMIENTO SIN LÍMITES</div>
      </main>
    )
  }

  if (screen === 'favorites') {
    const favoriteItems: CatalogItem[] = playlists.flatMap(playlist => playlist.channels
      .filter(channel => channel.favorite)
      .map(channel => ({
        id: channel.id, title: channel.title, description: channel.groupTitle,
        artwork_url: channel.logoUrl, display_number: null,
        sourceType: 'playlist' as const, playlistId: playlist.id,
        streamUrl: channel.streamUrl, streamType: channel.streamType,
        favorite: true, category: channel.section,
      })))
    return (
      <>
        <VipFavorites
          items={favoriteItems}
          onBack={() => setScreen('home')}
          onPlay={item => void playItem(item)}
          onToggle={item => void toggleFavorite(item)}
          onClear={() => void clearLocalFavorites()}
        />
        {playback && <PlaybackPlayer playback={playback} autoPlay={autoPlay} onClose={() => setPlayback(null)} />}
      </>
    )
  }

  if (screen === 'lists') {
    if (playlistManagerOpen) {
      return (
        <main className="vip-page vip-texture">
          <VipPageHeader title="ADMINISTRAR LISTAS" subtitle="Importar, actualizar y configurar fuentes" onBack={() => setPlaylistManagerOpen(false)} />
          <PlaylistManager onClose={() => setPlaylistManagerOpen(false)} onUpdated={() => {
            void getLocalPlaylists().then(setPlaylists)
          }} />
        </main>
      )
    }
    return (
      <VipLists
        playlists={playlists}
        onBack={() => setScreen('home')}
        onOpenSection={section => setScreen(section)}
        onManage={() => setPlaylistManagerOpen(true)}
      />
    )
  }

  if (screen === 'settings') {
    return (
      <VipSettings
        onBack={() => setScreen('home')}
        registerBackHandler={registerSettingsBackHandler}
        onPresentation={() => setScreen('presentation')}
        autoPlay={autoPlay}
        setAutoPlay={setAutoPlay}
      />
    )
  }

  if (screen === 'search') {
    return (
      <>
        <VipSearch playlists={playlists} onBack={() => setScreen('home')} onPlay={item => void playItem(item)} />
        {playback && <PlaybackPlayer playback={playback} autoPlay={autoPlay} onClose={() => setPlayback(null)} />}
      </>
    )
  }

  if (screen === 'presentation') return <VipPresentation onBack={() => setScreen('home')} />

  const module = modules.find(entry => entry.id === screen)!
  const Icon = module.icon
  const groups = [...new Set(items.map(item => item.description).filter((value): value is string => Boolean(value)))]
  const filteredItems = items.filter(item =>
    (selectedGroup === 'all' || item.description === selectedGroup) &&
    (!sectionSearch.trim() || item.title.toLocaleLowerCase().includes(sectionSearch.trim().toLocaleLowerCase())),
  )

  return (
    <main className="section-shell">
      <header className="section-topbar">
        <button ref={backButtonRef} className="back-button" onClick={() => setScreen('home')}>
          <ArrowLeft size={19} /> Inicio
        </button>
        <VipBrand />
      </header>

      <section className="section-heading">
        <span className="module-icon large"><Icon /></span>
        <div>
          <div className="eyebrow">MILTVPLUS · CATÁLOGO</div>
          <h1>{labels[screen]}</h1>
        </div>
      </section>

      {playback && screen === 'live_tv' && (
        <PlaybackPlayer inline playback={playback} autoPlay={autoPlay} onClose={() => setPlayback(null)} />
      )}

      <section className="playlist-toolbar" aria-label="Filtros de listas">
        <div className="vip-playlist-tabs" role="group" aria-label="Filtrar por lista">
          <button type="button" className={selectedPlaylistId === 'all' ? 'active' : ''} onClick={() => setSelectedPlaylistId('all')}>Todas las listas</button>
          {playlists.map(playlist => (
            <button type="button" key={playlist.id} className={selectedPlaylistId === playlist.id ? 'active' : ''} onClick={() => setSelectedPlaylistId(playlist.id)}>{playlist.name}</button>
          ))}
        </div>
        {screen === 'live_tv' && (
          <button type="button" className={epgGuideOpen ? 'playlist-filter-action active' : 'playlist-filter-action'} onClick={() => setEpgGuideOpen(value => { if (!value) setPlaylistManagerOpen(false); return !value })}>
            <CalendarClock size={16} /> {epgGuideOpen ? 'Cerrar guía' : 'Guía EPG'}
          </button>
        )}
        <button type="button" className="playlist-manage-action" onClick={() => setPlaylistManagerOpen(value => { if (!value) setEpgGuideOpen(false); return !value })}>
          {playlistManagerOpen ? <X size={16} /> : <Plus size={16} />}
          {playlistManagerOpen ? 'Cerrar listas' : 'Administrar listas'}
        </button>
      </section>

      <section className="vip-list-tools" aria-label="Buscar y filtrar contenido">
        <label className="vip-search-field">
          <Search size={19} />
          <input value={sectionSearch} onChange={event => setSectionSearch(event.target.value)} placeholder={screen === 'live_tv' ? 'Buscar canales…' : 'Buscar emisoras…'} />
        </label>
        <div className="vip-category-chips">
          <button type="button" className={selectedGroup === 'all' ? 'active' : ''} onClick={() => setSelectedGroup('all')}>Todos</button>
          {groups.map(group => <button type="button" key={group} className={selectedGroup === group ? 'active' : ''} onClick={() => setSelectedGroup(group)}>{group}</button>)}
        </div>
      </section>

      {playlistStorageError && <div className="catalog-state error-state playlist-storage-warning" role="alert"><AlertCircle size={18} /><p>{playlistStorageError}</p></div>}
      {playlistManagerOpen && <PlaylistManager onClose={() => setPlaylistManagerOpen(false)} onUpdated={() => void load(screen as Section)} />}
      {epgGuideOpen && screen === 'live_tv' && <EPGGuide channels={epgGuideChannels} onClose={() => setEpgGuideOpen(false)} />}

      {playbackError && (
        <div className="catalog-state error-state playback-error" role="alert">
          <AlertCircle size={24} />
          <p>{playbackError}</p>
        </div>
      )}

      {loading ? (
        <div className="catalog-state"><LoaderCircle className="spin" size={28} /><p>Consultando el catálogo…</p></div>
      ) : error ? (
        <div className="catalog-state error-state">
          <AlertCircle size={28} />
          <p>{error}</p>
          <button className="retry" onClick={() => void load(screen)}>
            <RefreshCw size={16} /> Reintentar
          </button>
        </div>
      ) : items.length === 0 ? (
        <div className="catalog-empty">
          <div className="empty-orbit"><Icon size={34} /></div>
          <h2>Estamos preparando esta sección</h2>
          <p>Todavía no hay canales importados ni contenido publicado en {labels[screen]}. Agregá una lista compatible desde Mi Listas.</p>
          <button className="retry" onClick={() => playlistManagerOpen ? void load(screen) : setPlaylistManagerOpen(true)}>
            {playlistManagerOpen ? <RefreshCw size={16} /> : <Plus size={16} />} {playlistManagerOpen ? 'Actualizar catálogo' : 'Agregar una lista M3U'}
          </button>
        </div>
      ) : filteredItems.length === 0 ? (
        <div className="catalog-empty vip-no-results">
          <Search size={28} />
          <h2>Sin coincidencias</h2>
          <p>No encontramos contenido que coincida con la búsqueda o categoría seleccionada.</p>
          <button className="retry" onClick={() => { setSectionSearch(''); setSelectedGroup('all') }}>Limpiar filtros</button>
        </div>
      ) : (
        <section className="vip-catalog-list">
          {filteredItems.map((item, index) => {
            const guideChannel = epgGuideChannels.find(channel => channel.id === item.id)
            const currentProgram = guideChannel?.programs.find(program =>
              new Date(program.startsAt).getTime() <= epgNow &&
              new Date(program.endsAt).getTime() > epgNow,
            )
            const channelNumber = item.display_number ?? index + 1
            return (
            <article className="vip-catalog-row" key={item.id}>
              <button
                type="button"
                className="catalog-play-button vip-catalog-play-button"
                onClick={() => void playItem(item)}
                disabled={playbackBusyItemId !== null}
                aria-label={'Reproducir ' + item.title}
              >
                <span className="vip-channel-number">{String(channelNumber).padStart(3, '0')}</span>
                <span className="vip-catalog-art">
                  {item.artwork_url ? <img src={item.artwork_url} alt="" loading="lazy" /> : <Icon size={27} />}
                </span>
                <span className="vip-catalog-row-copy">
                  <strong>{item.title}</strong>
                  <small>{currentProgram ? 'AHORA · ' + currentProgram.title : item.description ?? labels[item.category]}</small>
                  <span className="catalog-play-cta">
                    {playbackBusyItemId === item.id
                      ? <><LoaderCircle className="spin" size={15} /> Conectando…</>
                      : <><Play size={15} fill="currentColor" /> Reproducir</>}
                  </span>
                </span>
              </button>
              {item.sourceType === 'playlist' && (
                <button type="button" className={item.favorite ? 'catalog-favorite-button active' : 'catalog-favorite-button'} onClick={() => void toggleFavorite(item)} aria-label={item.favorite ? 'Quitar de favoritos' : 'Agregar a favoritos'} title={item.favorite ? 'Quitar de favoritos' : 'Agregar a favoritos'}>
                  <Star size={18} fill={item.favorite ? 'currentColor' : 'none'} />
                </button>
              )}
            </article>
            )
          })}
        </section>
      )}
      {playback && screen !== 'live_tv' && (
        <PlaybackPlayer playback={playback} autoPlay={autoPlay} onClose={() => setPlayback(null)} />
      )}
    </main>
  )
}
