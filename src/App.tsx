import { useEffect, useMemo, useRef, useState } from 'react'
import { Capacitor } from '@capacitor/core'
import { App as NativeApp } from '@capacitor/app'
import { Activity, AlertCircle, ArrowLeft, AudioLines, CalendarDays, Check, ChevronRight, CirclePlay, LoaderCircle, Play, RadioTower, RefreshCw, Search, ShieldCheck, Tv2 } from 'lucide-react'
import { runStartup, type StartupUpdate } from './startup/runStartup'
import { supabase } from './lib/supabase'
import PlaybackPlayer, { type PlaybackPayload } from './PlaybackPlayer'
import OfficialLiveTV, { officialChannels } from './OfficialLiveTV'
import EPGGuide, { type EPGGuideChannel, type EPGProgram } from './EPGGuide'

type Section = 'live_tv' | 'radio' | 'music'
type Screen = 'startup' | 'home' | Section
type CatalogItem = { id: string; title: string; description: string | null; artwork_url: string | null; display_number: number | null; is_featured: boolean; sort_order: number }
type Module = { id: Section; title: string; subtitle: string; description: string; icon: typeof Tv2; countLabel: string }
const modules: Module[] = [
  { id: 'live_tv', title: 'TV EN VIVO', subtitle: 'SEÑAL EN DIRECTO', description: 'Tu televisión, en una experiencia de nueva generación.', icon: Tv2, countLabel: 'canales' },
  { id: 'radio', title: 'RADIOS', subtitle: 'SONIDO EN VIVO', description: 'Emisoras para escuchar sin interrupciones.', icon: RadioTower, countLabel: 'emisoras' },
  { id: 'music', title: 'MÚSICA', subtitle: 'TU ESPACIO SONORO', description: 'Una selección musical siempre a mano.', icon: AudioLines, countLabel: 'señales' },
]
const labels: Record<Section, string> = { live_tv: 'TV en Vivo', radio: 'Radios', music: 'Música' }
const initialStartup: StartupUpdate = { percent: 0, current: 'Preparando MILTVPLUS', completed: [] }
const FAVORITES_KEY = 'miltvplus-favorites-v1'

function readFavorites(): string[] {
  try {
    const value: unknown = JSON.parse(window.localStorage.getItem(FAVORITES_KEY) ?? '[]')
    return Array.isArray(value) ? value.filter((id): id is string => typeof id === 'string') : []
  } catch { return [] }
}
function AnvilMark({ large = false }: { large?: boolean }) {
  return <span className={large ? 'anvil-mark anvil-mark-large' : 'anvil-mark'} aria-hidden="true"><svg viewBox="0 0 96 64" role="img" aria-hidden="true"><defs><linearGradient id="anvil-metal" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#ffffff"/><stop offset=".28" stopColor="#aeb5c8"/><stop offset=".52" stopColor="#f7f4ff"/><stop offset=".76" stopColor="#777f98"/><stop offset="1" stopColor="#e7e4f4"/></linearGradient></defs><path d="M8 15 25 7 75 7 90 15 82 25 61 25 55 34 49 47 39 54 18 54 24 44 31 37 33 27 18 27Z" fill="url(#anvil-metal)" stroke="#f6edff" strokeWidth="1.3" strokeLinejoin="round"/><path d="M18 15 73 15 84 17" stroke="#fff" strokeWidth="2" opacity=".75"/><path d="M35 28 48 31 61 25" fill="none" stroke="#555d75" strokeWidth="1.5" opacity=".7"/></svg></span>
}
async function playbackErrorLabel(error: unknown): Promise<string> {
  const context = (error as { context?: unknown } | null)?.context
  if (context instanceof Response) {
    try {
      const body = await context.clone().json() as { error?: string }
      const messages: Record<string, string> = {
        content_not_published_or_stream_unavailable: 'La señal todavía no está publicada o el proveedor no la tiene disponible.',
        provider_requires_server_side_playback_proxy: 'Esta fuente necesita un proxy seguro de reproducción todavía no configurado.',
        valid_publishable_api_key_required: 'No se pudo validar la conexión pública con MILTVPLUS.',
        playback_backend_not_configured: 'El servicio de reproducción necesita configuración.',
      }
      return body.error ? messages[body.error] ?? body.error : 'No se pudo iniciar la reproducción.'
    } catch { return 'El servicio respondió con un formato que no se pudo interpretar.' }
  }
  return error instanceof Error ? error.message : 'No se pudo iniciar la reproducción.'
}

export default function App() {
  const [screen, setScreen] = useState<Screen>('startup')
  const [startup, setStartup] = useState<StartupUpdate>(initialStartup)
  const [starting, setStarting] = useState(false)
  const [items, setItems] = useState<CatalogItem[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [playback, setPlayback] = useState<PlaybackPayload | null>(null)
  const [playbackBusyId, setPlaybackBusyId] = useState<string | null>(null)
  const [playbackError, setPlaybackError] = useState<string | null>(null)
  const [favorites, setFavorites] = useState<string[]>(readFavorites)
  const [favoritesOnly, setFavoritesOnly] = useState(false)
  const [search, setSearch] = useState('')
  const [guideOpen, setGuideOpen] = useState(false)
  const [guideChannels, setGuideChannels] = useState<EPGGuideChannel[]>([])
  const requestSequence = useRef(0)

  async function start() {
    if (starting) return
    setStarting(true); setStartup(initialStartup); setScreen('startup')
    try { await runStartup(setStartup); setScreen('home') }
    catch { /* The diagnostic screen displays the actionable error. */ }
    finally { setStarting(false) }
  }
  useEffect(() => { void start() }, [])
  useEffect(() => { try { window.localStorage.setItem(FAVORITES_KEY, JSON.stringify(favorites)) } catch { /* optional device storage */ } }, [favorites])

  async function load(section: Section) {
    const requestId = ++requestSequence.current
    setLoading(true); setError(null); setItems([]); setGuideChannels([]); setGuideOpen(false); setPlayback(null); setPlaybackError(null)
    if (!supabase) { setError('La conexión con el catálogo no está configurada.'); setLoading(false); return }
    try {
      const category = await supabase.from('content_categories').select('id').eq('slug', section).eq('is_enabled', true).maybeSingle()
      if (category.error) throw category.error
      if (!category.data) throw new Error('Esta sección está deshabilitada en el catálogo central.')
      const result = await supabase.from('content_items')
        .select('id,title,description,artwork_url,display_number,is_featured,sort_order')
        .eq('category_id', category.data.id).eq('is_active', true)
        .order('sort_order', { ascending: true }).order('title', { ascending: true }).limit(2000)
      if (result.error) throw result.error
      const nextItems = (result.data ?? []) as CatalogItem[]
      if (requestId !== requestSequence.current) return
      setItems(nextItems)
      if (section === 'live_tv' && nextItems.length) {
        const guide = await supabase.from('epg_programs')
          .select('id,content_item_id,title,description,starts_at,ends_at')
          .in('content_item_id', nextItems.map(item => item.id))
          .gte('ends_at', new Date(Date.now() - 30 * 60_000).toISOString())
          .order('starts_at', { ascending: true }).limit(8000)
        if (guide.error) throw guide.error
        const byItem = new Map<string, EPGProgram[]>()
        for (const row of guide.data ?? []) {
          const programs = byItem.get(row.content_item_id) ?? []
          programs.push({ id: row.id, title: row.title, description: row.description, startsAt: row.starts_at, endsAt: row.ends_at })
          byItem.set(row.content_item_id, programs)
        }
        if (requestId === requestSequence.current) setGuideChannels(nextItems.map(item => ({
          id: item.id, title: item.title, logoUrl: item.artwork_url, programs: byItem.get(item.id) ?? [],
        })))
      }

    } catch (cause) {
      if (requestId === requestSequence.current) setError(cause instanceof Error ? cause.message : 'No se pudo consultar el catálogo central.')
    } finally { if (requestId === requestSequence.current) setLoading(false) }
  }
  useEffect(() => { if (screen === 'live_tv' || screen === 'radio' || screen === 'music') void load(screen) }, [screen])

  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return
    let active = true
    let removeListener: (() => void) | undefined
    void NativeApp.addListener('backButton', () => {
      if (guideOpen) { setGuideOpen(false); return }
      if (playback) { setPlayback(null); return }
      if (screen !== 'home' && screen !== 'startup') { setScreen('home'); return }
      void NativeApp.exitApp()
    }).then(handle => { removeListener = () => { void handle.remove() }; if (!active) removeListener() })
    return () => { active = false; removeListener?.() }
  }, [screen, playback, guideOpen])

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const backKeys = ['Escape', 'Backspace', 'BrowserBack', 'GoBack']
      if (backKeys.includes(event.key) && guideOpen) { event.preventDefault(); setGuideOpen(false); return }
      if (backKeys.includes(event.key) && playback) { event.preventDefault(); setPlayback(null); return }
      if (backKeys.includes(event.key) && screen !== 'home' && screen !== 'startup') { event.preventDefault(); setScreen('home'); return }
      if (playback && event.target instanceof HTMLMediaElement) return
      if (event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement || event.target instanceof HTMLSelectElement) return
      if (!['ArrowDown', 'ArrowRight', 'ArrowUp', 'ArrowLeft'].includes(event.key)) return
      const buttons = Array.from(document.querySelectorAll<HTMLElement>(playback ? '.player-overlay button:not(:disabled), .player-overlay a[href]' : 'button:not(:disabled), a[href], iframe[tabindex="0"]')).filter(node => node.offsetParent !== null)
      if (!buttons.length) return
      const current = document.activeElement as HTMLElement | null
      const currentIndex = current ? buttons.indexOf(current) : -1
      if (currentIndex < 0) { (event.key === 'ArrowDown' || event.key === 'ArrowRight' ? buttons[0] : buttons[buttons.length - 1])?.focus(); event.preventDefault(); return }
      const rect = buttons[currentIndex].getBoundingClientRect()
      const cx = rect.left + rect.width / 2, cy = rect.top + rect.height / 2
      const horizontal = event.key === 'ArrowLeft' || event.key === 'ArrowRight'
      const direction = event.key === 'ArrowRight' || event.key === 'ArrowDown' ? 1 : -1
      const candidates = buttons.filter((_, index) => index !== currentIndex).map(element => {
        const target = element.getBoundingClientRect()
        const x = target.left + target.width / 2, y = target.top + target.height / 2
        return { element, primary: (horizontal ? x - cx : y - cy) * direction, cross: horizontal ? Math.abs(y - cy) : Math.abs(x - cx) }
      })
      const forward = candidates.filter(item => item.primary > 1)
      ;(forward.length ? forward : candidates).sort((a, b) => a.primary + a.cross * 1.7 - b.primary - b.cross * 1.7)[0]?.element.focus()
      event.preventDefault()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [screen, playback, guideOpen])

  async function playItem(item: CatalogItem) {
    if (playbackBusyId || !supabase) return
    setPlaybackError(null); setPlaybackBusyId(item.id)
    try {
      const { data, error: invokeError } = await supabase.functions.invoke<PlaybackPayload>('public-playback', { body: { contentItemId: item.id } })
      if (invokeError) throw new Error(await playbackErrorLabel(invokeError))
      if (!data?.streamUrl || !data.itemId) throw new Error('El servicio no devolvió una señal válida.')
      setPlayback(data)
    } catch (cause) { setPlaybackError(await playbackErrorLabel(cause)) }
    finally { setPlaybackBusyId(null) }
  }
  function toggleFavorite(id: string) { setFavorites(current => current.includes(id) ? current.filter(value => value !== id) : [...current, id]) }

  const currentModule = screen === 'live_tv' || screen === 'radio' || screen === 'music' ? modules.find(module => module.id === screen) : null
  const visibleItems = useMemo(() => {
    const query = search.trim().toLocaleLowerCase('es-AR')
    return items.filter(item => (!query || item.title.toLocaleLowerCase('es-AR').includes(query) || (item.description ?? '').toLocaleLowerCase('es-AR').includes(query)) && (!favoritesOnly || favorites.includes(item.id)))
  }, [items, search, favoritesOnly, favorites])

  if (screen === 'startup') return (
    <main className="boot-screen"><div className="boot-grain" /><div className="boot-panel">
      <div className="brand-lockup"><AnvilMark large /><span>MILTV<span>PLUS</span></span></div><div className="boot-signal"><i/><i/><i/><i/><i/></div>
      <span className="section-overline">BROADCAST SYSTEM / 01</span><h1>{startup.error ? 'No se pudo completar el inicio' : 'Todo listo para entrar.'}</h1>
      <p>{startup.error ? 'Hay una comprobación que necesita atención.' : 'Verificamos el sistema y conectamos el catálogo central.'}</p>
      <div className="boot-progress-label"><span>{startup.error ? 'DIAGNÓSTICO DETENIDO' : startup.current}</span><strong>{startup.percent}%</strong></div>
      <div className="boot-progress"><span style={{ width: startup.percent + '%' }} /></div>
      {startup.error ? <div className="boot-error"><AlertCircle size={17}/>{startup.error}</div> : <div className="boot-checks">{['runtime','storage','configuration','backend','catalog','ready'].map((id,index)=><span className={startup.completed.includes(id)?'is-done':''} key={id}>{startup.completed.includes(id)?<Check size={13}/>:<i/>}{['Entorno','Almacenamiento','Configuración','Conexión','Catálogo','Inicio'][index]}</span>)}</div>}
      {startup.error && <button className="button button-primary boot-retry" onClick={()=>void start()} disabled={starting}><RefreshCw size={16}/> Volver a intentar</button>}
    </div><span className="boot-foot">MILTVPLUS <i/> EL CONTROL DE TU ENTRETENIMIENTO</span></main>
  )

  const navigation = <nav className="side-nav" aria-label="Navegación principal">
    <button className="brand-lockup side-brand" onClick={()=>setScreen('home')} aria-label="MILTVPLUS inicio"><AnvilMark/><span>MILTV<span>PLUS</span></span></button>
    <div className="nav-group"><span className="nav-label">PLATAFORMA</span>
      <button className={screen==='home'?'nav-link selected':'nav-link'} onClick={()=>setScreen('home')}><Activity size={18}/><span>Inicio</span></button>
      {modules.map(module=>{const Icon=module.icon;return <button key={module.id} className={screen===module.id?'nav-link selected':'nav-link'} onClick={()=>setScreen(module.id)}><Icon size={18}/><span>{module.id==='live_tv'?'TV en Vivo':module.id==='radio'?'Radios':'Música'}</span><ChevronRight className="nav-chevron" size={15}/></button>})}
    </div>
    <div className="nav-spacer"/><div className="side-nav-foot"><span className="connection-mark"/><div><strong>Catálogo central</strong><small>Conexión segura</small></div></div><span className="side-version">MILTVPLUS WEB · 1.0</span>
  </nav>

  return <main className="app-frame">{navigation}<section className="app-workspace">
    <header className="workspace-topbar"><div className="topbar-context"><span className="topbar-square"><Activity size={16}/></span><span>{screen==='home'?'PANEL PRINCIPAL':'BIBLIOTECA CENTRAL'}</span><i/></div>
      <div className="topbar-actions"><span className="topbar-live"><span/> SISTEMA OPERATIVO</span><a className="admin-shortcut" href="/admin"><ShieldCheck size={15}/> Administración</a></div>
    </header>
    {screen==='home' ? <div className="home-content">
      <section className="home-hero"><div className="hero-geometry"><i/><i/><i/><i/></div>
        <div className="hero-copy"><span className="section-overline">MILTVPLUS / EXPERIENCIA DIGITAL</span><h1>El entretenimiento<br/><em>toma otra forma.</em></h1><p>Una plataforma. Tres formas de disfrutar.<br/>Todo organizado en un solo lugar.</p><button className="button button-primary hero-cta" onClick={()=>setScreen('live_tv')}><CirclePlay size={18}/> Entrar a TV en Vivo</button></div>
        <div className="hero-display"><div className="display-frame"><div className="display-corner display-corner-a"/><div className="display-corner display-corner-b"/><div className="display-center-mark"><AnvilMark large/><span>ON AIR</span></div><div className="display-sweep"/><span className="display-code">M / 001 · LIVE</span><span className="display-status"><i/> SIGNAL READY</span></div><div className="display-caption"><span>01 — BROADCAST</span><span>FULL EXPERIENCE</span></div></div><div className="hero-index">01<span>/</span>03</div>
      </section>
      <section className="module-section"><div className="section-title-row"><div><span className="section-overline">TUS ESPACIOS</span><h2>Elegí qué disfrutar.</h2></div><span className="section-side-note">UN SOLO CATÁLOGO · ACTUALIZACIÓN CENTRAL</span></div>
        <div className="module-deck">{modules.map((module,index)=>{const Icon=module.icon;return <button key={module.id} className={'module-tile module-'+module.id} onClick={()=>setScreen(module.id)}><div className="tile-topline"><span>0{index+1} / MODULE</span><Icon size={19}/></div><div className="tile-art"><div className="tile-art-lines"/><div className="tile-art-core"><Icon size={46} strokeWidth={1.15}/></div><span className="tile-art-index">M{index+1}</span></div><div className="tile-copy"><span>{module.subtitle}</span><strong>{module.title}</strong><small>{module.description}</small></div><div className="tile-bottom"><span>EXPLORAR SECCIÓN</span><ChevronRight size={17}/></div></button>})}</div>
      </section>
      <section className="home-featured-channels">
        <div className="home-featured-heading"><div><span className="section-overline">SEÑALES ARGENTINAS</span><h2>Canales oficiales en vivo.</h2></div><button className="home-featured-all" onClick={()=>setScreen('live_tv')}>VER TODOS <ChevronRight size={15}/></button></div>
        <div className="home-featured-grid">{officialChannels.map(channel=><button key={channel.id} className="home-featured-channel" onClick={()=>setScreen('live_tv')}><span className="home-featured-logo"><img src={channel.logo} alt="" onError={event=>{event.currentTarget.style.display='none'}}/><b>{channel.name}</b></span><span className="home-featured-name">{channel.name}</span><span className="home-featured-live"><i/> OFICIAL</span></button>)}</div>
      </section><footer className="workspace-footer"><span>MILTVPLUS © 2026</span><span>HECHO PARA DISFRUTAR EN PANTALLA GRANDE</span><span>WEB EXPERIENCE / 01</span></footer>
    </div> : screen === 'live_tv' ? <div className="live-tv-page-shell">
      <div className="live-tv-page-actions"><button className={guideOpen ? 'live-tv-guide-toggle active' : 'live-tv-guide-toggle'} onClick={() => setGuideOpen(value => !value)}><CalendarDays size={16}/> Guía de programación</button></div>
      <OfficialLiveTV />
      {guideOpen && <EPGGuide channels={guideChannels} onClose={() => setGuideOpen(false)} />}
    </div> : currentModule ? <div className={'catalog-content catalog-'+screen}>
      <section className="catalog-masthead"><div className="catalog-heading-copy"><button className="breadcrumb-back" onClick={()=>setScreen('home')}><ArrowLeft size={15}/> INICIO <span>/</span> {currentModule.title}</button><span className="section-overline">{currentModule.subtitle} / MILTVPLUS</span><h1>{labels[screen]}</h1><p>{currentModule.description}</p></div>
        <div className="catalog-art-panel"><div className="catalog-art-orbit"/><div className="catalog-art-center"><currentModule.icon size={50} strokeWidth={1.1}/></div><span className="catalog-art-number">{screen==='radio'?'02':'03'}</span><span className="catalog-art-signature">MILTV / SIGNAL</span></div>
      </section>
      <section className="catalog-control-strip"><div className="catalog-count"><strong>{items.length.toString().padStart(2,'0')}</strong><span>{currentModule.countLabel} disponibles en el catálogo central</span></div>
        <div className="catalog-tools"><label className="search-field"><Search size={17}/><input value={search} onChange={event=>setSearch(event.target.value)} placeholder="Buscar en esta sección" aria-label="Buscar en esta sección"/><kbd>⌕</kbd></label><button className={favoritesOnly?'tool-button active':'tool-button'} onClick={()=>setFavoritesOnly(value=>!value)}><Activity size={16}/> Favoritos</button><button className="tool-icon-button" onClick={()=>void load(screen)} disabled={loading} aria-label="Actualizar catálogo" title="Actualizar catálogo"><RefreshCw className={loading?'icon-spin':''} size={17}/></button></div>
      </section>
      {playbackError&&<div className="notice notice-error" role="alert"><AlertCircle size={18}/>{playbackError}</div>}
      
      {loading?<div className="catalog-state"><LoaderCircle className="icon-spin" size={30}/><strong>Conectando con la biblioteca…</strong><span>Consultando las señales publicadas.</span></div>
      :error?<div className="catalog-state catalog-state-error"><AlertCircle size={30}/><strong>No se pudo cargar la sección</strong><span>{error}</span><button className="button button-outline" onClick={()=>void load(screen)}><RefreshCw size={16}/> Reintentar</button></div>
      :visibleItems.length===0?<div className="empty-library"><div className="empty-orbit"><currentModule.icon size={36} strokeWidth={1.2}/></div><span className="section-overline">{favoritesOnly?'TU COLECCIÓN':'BIBLIOTECA CENTRAL'}</span><h2>{favoritesOnly?'Todavía no guardaste favoritos.':'Esta sección todavía no tiene señales publicadas.'}</h2><p>{favoritesOnly?'Marcá tus canales y emisoras preferidas para encontrarlos acá.':'El catálogo está conectado, pero aún no se registraron fuentes autorizadas con contenido disponible. Cuando se sincronice una fuente, los elementos se van a clasificar y ordenar automáticamente.'}</p><a className="button button-outline" href="/admin"><ShieldCheck size={16}/> Revisar administración central</a><small>NO SE MUESTRAN CANALES DE RELLENO NI ENLACES INVENTADOS</small></div>
      :<section className="signal-grid" aria-label={labels[screen]}>{visibleItems.map((item,index)=><article className="signal-card" key={item.id}><button className="signal-play" onClick={()=>void playItem(item)} disabled={playbackBusyId!==null} aria-label={'Reproducir '+item.title}><div className="signal-art">{item.artwork_url?<img src={item.artwork_url} alt="" loading="lazy" onError={event=>{event.currentTarget.style.opacity='0'}}/>:<div className="signal-art-placeholder"><currentModule.icon size={30} strokeWidth={1.1}/></div>}<span className="signal-index">{String(item.display_number??index+1).padStart(2,'0')}</span><span className="signal-play-overlay"><Play size={24} fill="currentColor"/></span></div><div className="signal-copy"><span>{item.is_featured?'DESTACADO':currentModule.subtitle}</span><strong>{item.title}</strong>{item.description&&<small>{item.description}</small>}</div></button><button className={favorites.includes(item.id)?'signal-favorite active':'signal-favorite'} onClick={()=>toggleFavorite(item.id)} aria-label={favorites.includes(item.id)?'Quitar favorito':'Agregar favorito'} title={favorites.includes(item.id)?'Quitar favorito':'Agregar favorito'}>✦</button></article>)}</section>}
      <footer className="workspace-footer"><span>MILTVPLUS © 2026</span><span>CONTENIDO ORGANIZADO AUTOMÁTICAMENTE</span><span>{labels[screen].toUpperCase()} / LIVE</span></footer>
    </div>:null}
  </section>{playback&&<PlaybackPlayer playback={playback} onClose={()=>setPlayback(null)}/>}</main>
}
