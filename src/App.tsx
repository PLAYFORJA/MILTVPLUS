import { useCallback, useEffect, useRef, useState } from 'react'
import { Capacitor } from '@capacitor/core'
import { App as NativeApp } from '@capacitor/app'
import {
  Activity, AlertCircle, AudioLines, CalendarClock, CheckCircle2, Info, Search,
  LoaderCircle, Plus, RadioTower, RefreshCw, Tv2, X,
} from 'lucide-react'
import { runStartup, type StartupUpdate } from './startup/runStartup'
import { supabase } from './lib/supabase'
import PlaybackPlayer, { type PlaybackPayload } from './PlaybackPlayer'
import { findDirectionalFocusTarget, shouldPreserveNativeInputArrowKey, type TvDirection } from './lib/tvNavigation'
import PlaylistManager from './PlaylistManager'
import { getLocalEpgProgramsForPlaylist, getLocalPlaylists, setLocalChannelFavorite, type LocalPlaylist } from './lib/playlistStore'
import EPGGuide, { type EPGGuideChannel } from './EPGGuide'
import {
  VipAppBar, VipBrand, VipBottomNav, VipHome, VipProfile, VipFavorites, VipLists, VipSearch, VipSettings, VipPresentation,
  VipEmpty, VipRow, VipPageHeader, type VipCatalogItem, type VipRoute,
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
  country?: string | null
  category: Section
}

const initial: StartupUpdate = { percent: 0, current: 'Preparando el sistema…', completed: [], notices: [] }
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
  const [channelTab, setChannelTab] = useState<'channel' | 'favorite'>('channel')
  const [selectedCountry, setSelectedCountry] = useState('all')
  const [epgNow, setEpgNow] = useState(() => Date.now())
  const [playlistStorageError, setPlaylistStorageError] = useState<string | null>(null)
  const [serviceNotice, setServiceNotice] = useState<string | null>(null)
  const [epgGuideOpen, setEpgGuideOpen] = useState(false)
  const [epgGuideChannels, setEpgGuideChannels] = useState<EPGGuideChannel[]>([])
  const [autoPlay, setAutoPlay] = useState(() => {
    try { return window.localStorage.getItem('miltvplus-autoplay') !== 'false' } catch { return true }
  })
  const requestSequence = useRef(0)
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
      const result = await runStartup(setStartup)
      setServiceNotice(result.notices.length ? result.notices.join(' ') : null)
      try {
        const localPlaylists = await getLocalPlaylists()
        setPlaylists(localPlaylists)
        setPlaylistStorageError(null)
      } catch (cause) {
        setPlaylistStorageError(cause instanceof Error ? cause.message : 'No se pudo abrir la biblioteca local.')
      }
      setScreen('home')
    } catch {
      // Only a required runtime failure keeps the user on the diagnostic screen.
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
    if (screen !== 'profile' && screen !== 'favorites' && screen !== 'lists' && screen !== 'search') return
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
      if (screen === 'favorites' || screen === 'lists' || screen === 'settings' || screen === 'search') {
        setScreen('profile')
        return
      }
      if (screen === 'profile' || screen === 'presentation') {
        setScreen('home')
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
    setLoading(true)

    try {
      let localPlaylists: LocalPlaylist[] = []
      try {
        localPlaylists = await getLocalPlaylists()
        if (requestId !== requestSequence.current) return
        setPlaylists(localPlaylists)
        setPlaylistStorageError(null)
        if (selectedPlaylistId !== 'all' && !localPlaylists.some(playlist => playlist.id === selectedPlaylistId)) {
          setSelectedPlaylistId('all')
        }
      } catch (cause) {
        if (requestId === requestSequence.current) {
          setPlaylistStorageError(cause instanceof Error ? cause.message : 'No se pudo abrir la biblioteca local.')
        }
      }

      const selectedLocalPlaylists = localPlaylists.filter(
        playlist => selectedPlaylistId === 'all' || playlist.id === selectedPlaylistId,
      )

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
          if (requestId === requestSequence.current) {
            setPlaylistStorageError(cause instanceof Error ? cause.message : 'No se pudo consultar la guía EPG local.')
          }
        }
      } else if (requestId === requestSequence.current) {
        setEpgGuideChannels([])
        setEpgGuideOpen(false)
      }

      const localItems: CatalogItem[] = selectedLocalPlaylists.flatMap(playlist => playlist.channels
        .filter(channel => channel.section === section)
        .map(channel => ({
          id: channel.id,
          title: channel.title,
          description: channel.groupTitle,
          artwork_url: channel.logoUrl,
          display_number: null,
          sourceType: 'playlist' as const,
          playlistId: playlist.id,
          streamUrl: channel.streamUrl,
          streamType: channel.streamType,
          favorite: channel.favorite,
          country: channel.country,
          category: channel.section,
        })))

      let catalogItems: CatalogItem[] = []
      if (supabase) {
        try {
          const category = await supabase
            .from('content_categories')
            .select('id')
            .eq('slug', section)
            .eq('is_enabled', true)
            .maybeSingle()

          if (category.error) throw category.error
          if (!category.data) throw new Error('La sección no está habilitada en el catálogo remoto.')

          const result = await supabase
            .from('content_items')
            .select('id,title,description,artwork_url,display_number')
            .eq('category_id', category.data.id)
            .eq('is_active', true)
            .order('sort_order')

          if (result.error) throw result.error
          catalogItems = (result.data ?? []).map(item => ({ ...item, sourceType: 'catalog' as const, category: section }))
        } catch (cause) {
          if (requestId === requestSequence.current) {
            const reason = cause instanceof Error ? cause.message : 'No se pudo consultar el catálogo remoto.'
            setServiceNotice(`Catálogo remoto no disponible: ${reason} Se mantienen las listas locales.`)
          }
        }
      }

      if (requestId === requestSequence.current) {
        const loadedItems = [...localItems, ...catalogItems]
        setItems(loadedItems)
        if (section === 'live_tv') {
          const availableCountries = [...new Set(loadedItems.map(item => item.country?.trim()).filter((value): value is string => Boolean(value)))]
          setSelectedCountry(current => current !== 'all' && availableCountries.includes(current)
            ? current
            : availableCountries.includes('Argentina') ? 'Argentina' : 'all')
          setChannelTab('channel')
        } else {
          setSelectedCountry('all')
          setChannelTab('channel')
        }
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
    if (!supabase) {
      setPlaybackError('Este contenido del catálogo remoto necesita una conexión de servicio. Las señales importadas se reproducen directamente desde la biblioteca local.')
      return
    }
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
      setChannelTab('channel')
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
      if (backKeys.includes(event.key) && (screen === 'favorites' || screen === 'lists' || screen === 'settings' || screen === 'search')) {
        event.preventDefault()
        setScreen('profile')
        return
      }
      if (backKeys.includes(event.key) && (screen === 'profile' || screen === 'presentation')) {
        event.preventDefault()
        setScreen('home')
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
      const modalPlayer = Boolean(playback && screen !== 'live_tv' && screen !== 'radio' && screen !== 'music')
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

  if (screen === 'home') {
    return <VipHome playlists={playlists} notice={serviceNotice} onNavigate={route => setScreen(route)} />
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

  if (screen === 'profile') return <VipProfile playlists={playlists} onNavigate={route => setScreen(route)} />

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
          onBack={() => setScreen('profile')}
          onNavigate={route => setScreen(route)}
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
        onBack={() => setScreen('profile')}
        onNavigate={route => setScreen(route)}
        onOpenSection={(section, playlistId) => {
          setSelectedPlaylistId(playlistId ?? 'all')
          setScreen(section)
        }}
        onManage={() => setPlaylistManagerOpen(true)}
      />
    )
  }

  if (screen === 'settings') {
    return (
      <VipSettings
        onBack={() => setScreen('profile')}
        onNavigate={route => setScreen(route)}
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
        <VipSearch playlists={playlists} onBack={() => setScreen('profile')} onNavigate={route => setScreen(route)} onPlay={item => void playItem(item)} />
        {playback && <PlaybackPlayer playback={playback} autoPlay={autoPlay} onClose={() => setPlayback(null)} />}
      </>
    )
  }

  if (screen === 'presentation') return <VipPresentation onBack={() => setScreen('home')} onNavigate={route => setScreen(route)} />

  const module = modules.find(entry => entry.id === screen)!
  const groups = [...new Set(items.map(item => item.description).filter((value): value is string => Boolean(value)))]
  const countries = [...new Set(items.map(item => item.country?.trim()).filter((value): value is string => Boolean(value)))]
  const visibleGroups = groups.filter(group => !countries.some(country => country.toLocaleLowerCase() === group.toLocaleLowerCase()))
  const filteredItems = items.filter(item =>
    (channelTab !== 'favorite' || item.favorite === true) &&
    (screen !== 'live_tv' || selectedCountry === 'all' || item.country?.trim() === selectedCountry) &&
    (selectedGroup === 'all' || item.description === selectedGroup) &&
    (!sectionSearch.trim() || item.title.toLocaleLowerCase().includes(sectionSearch.trim().toLocaleLowerCase())),
  )
  const isLiveTv = screen === 'live_tv'
  const primaryTabLabel = isLiveTv ? 'Channel' : screen === 'radio' ? 'Emisoras' : 'Música'
  const favoriteTabLabel = isLiveTv ? 'Favorite' : 'Favoritas'
  const CurrentIcon = module.icon

  return (
    <main className="xuper-screen xuper-live-screen">
      <VipAppBar caption={labels[screen].toLocaleUpperCase('es-AR')} onSearch={() => setScreen('search')} onProfile={() => setScreen('profile')}/>
      <div className="xuper-page-scroll">
        {serviceNotice && <div className="xuper-feedback" role="status"><Info size={18}/><p>{serviceNotice}</p></div>}
        <section className="xuper-player-stage" aria-label="Reproductor de contenido">
          {playback ? <PlaybackPlayer inline playback={playback} autoPlay={autoPlay} onClose={() => setPlayback(null)}/> :
            <div className="xuper-player-empty"><span><CurrentIcon size={44}/></span><strong>{isLiveTv?'Elegí un canal para comenzar':screen==='radio'?'Elegí una emisora para escuchar':'Elegí una fuente musical'}</strong><small>La reproducción aparecerá aquí, sin salir de la lista.</small></div>}
        </section>
        <section className="xuper-live-controls">
          <div className="xuper-live-tabs" role="tablist" aria-label="Canales y favoritos">
            <button type="button" role="tab" aria-selected={channelTab==='channel'} className={channelTab==='channel'?'active':''} onClick={()=>setChannelTab('channel')}>{primaryTabLabel}</button>
            <button type="button" role="tab" aria-selected={channelTab==='favorite'} className={channelTab==='favorite'?'active':''} onClick={()=>setChannelTab('favorite')}>{favoriteTabLabel}</button>
            <span className="xuper-live-tab-spacer"/>
            {isLiveTv&&<button type="button" className={epgGuideOpen?'xuper-tool-button active':'xuper-tool-button'} onClick={()=>setEpgGuideOpen(value=>!value)}><CalendarClock size={17}/> Guía</button>}
            <button type="button" className="xuper-tool-button" onClick={()=>setPlaylistManagerOpen(value=>!value)}>{playlistManagerOpen?<X size={17}/>:<Plus size={17}/>} Listas</button>
          </div>
          {isLiveTv&&<div className="xuper-filter-block">
            <div className="xuper-filter-heading"><strong>País</strong><span>{countries.length?'Elegí una región':'País no indicado por la lista'}</span></div>
            <div className="xuper-filter-strip" role="group" aria-label="Filtrar por país">
              <button type="button" className={selectedCountry==='all'?'active':''} onClick={()=>setSelectedCountry('all')}>Todos</button>
              {countries.map(country=><button key={country} type="button" className={selectedCountry===country?'active':''} onClick={()=>setSelectedCountry(country)}>{country}</button>)}
            </div>
          </div>}
          {visibleGroups.length>0&&<div className="xuper-filter-block">
            <div className="xuper-filter-heading"><strong>Categorías</strong><span>Según tu lista M3U</span></div>
            <div className="xuper-filter-strip" role="group" aria-label="Filtrar por categoría">
              <button type="button" className={selectedGroup==='all'?'active':''} onClick={()=>setSelectedGroup('all')}>Todas</button>
              {visibleGroups.map(group=><button key={group} type="button" className={selectedGroup===group?'active':''} onClick={()=>setSelectedGroup(group)}>{group}</button>)}
            </div>
          </div>}
          {playlists.length>1&&<div className="xuper-filter-block">
            <div className="xuper-filter-heading"><strong>Fuentes</strong><span>Listas importadas</span></div>
            <div className="xuper-filter-strip" role="group" aria-label="Filtrar por lista">
              <button type="button" className={selectedPlaylistId==='all'?'active':''} onClick={()=>setSelectedPlaylistId('all')}>Todas</button>
              {playlists.map(playlist=><button key={playlist.id} type="button" className={selectedPlaylistId===playlist.id?'active':''} onClick={()=>setSelectedPlaylistId(playlist.id)}>{playlist.name}</button>)}
            </div>
          </div>}
          <label className="xuper-search-field xuper-catalog-search"><Search size={19}/><input value={sectionSearch} onChange={event=>setSectionSearch(event.target.value)} placeholder={isLiveTv?'Buscar canales…':screen==='radio'?'Buscar emisoras…':'Buscar música…'}/>{sectionSearch&&<button type="button" onClick={()=>setSectionSearch('')} aria-label="Limpiar búsqueda"><X size={18}/></button>}</label>
        </section>
        {playlistStorageError&&<div className="xuper-feedback error" role="alert"><AlertCircle size={18}/><p>{playlistStorageError}</p></div>}
        {playlistManagerOpen&&<PlaylistManager onClose={()=>setPlaylistManagerOpen(false)} onUpdated={()=>void load(screen)}/>}
        {epgGuideOpen&&isLiveTv&&<EPGGuide channels={epgGuideChannels} onClose={()=>setEpgGuideOpen(false)}/>}
        {playbackError&&<div className="xuper-feedback error" role="alert"><AlertCircle size={20}/><p>{playbackError}</p></div>}
        {loading?<div className="xuper-feedback"><LoaderCircle className="spin" size={26}/><span>Actualizando canales…</span></div>:
         error?<div className="xuper-feedback error" role="alert"><AlertCircle size={25}/><p>{error}</p><button className="xuper-secondary-button" onClick={()=>void load(screen)}>Reintentar</button></div>:
         items.length===0?<VipEmpty icon={CurrentIcon} title={isLiveTv?'Todavía no hay canales':'Todavía no hay contenido'} description="Importá una lista M3U desde Perfil → Mi listas. MILTVPLUS no muestra señales de demostración ni canales inventados." action={<button className="xuper-primary-button" onClick={()=>setPlaylistManagerOpen(true)}><Plus size={17}/> Agregar lista M3U</button>}/>:
         filteredItems.length===0?<VipEmpty icon={Search} title={channelTab==='favorite'?'Todavía no hay favoritos':'No hay coincidencias'} description={channelTab==='favorite'?'Marcá la estrella de una señal para verla en Favorite.':'Probá otra región, categoría o texto de búsqueda.'} action={<button className="xuper-secondary-button" onClick={()=>{setChannelTab('channel');setSelectedCountry('all');setSelectedGroup('all');setSectionSearch('')}}>Restablecer filtros</button>}/>:
         <section className="xuper-channel-list" aria-label={isLiveTv?'Lista de canales':'Lista de contenido'}>
           {filteredItems.map((item,index)=>{
             const guideChannel=epgGuideChannels.find(channel=>channel.id===item.id)
             const currentProgram=guideChannel?.programs.find(program=>new Date(program.startsAt).getTime()<=epgNow&&new Date(program.endsAt).getTime()>epgNow)
             const detail=currentProgram?'AHORA · '+currentProgram.title:item.description??(item.country||labels[item.category])
             return <VipRow key={item.id} item={item} number={item.display_number??index+1} onPlay={playItem} onToggleFavorite={item.sourceType==='playlist'?toggleFavorite:undefined} detail={detail}/>
           })}
         </section>}
      </div>
      <VipBottomNav active={screen === 'live_tv' ? 'live_tv' : 'home'} onNavigate={route=>setScreen(route)}/>
    </main>
  )
}
