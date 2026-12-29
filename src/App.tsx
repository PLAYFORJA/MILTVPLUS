import { useEffect, useState } from 'react'
import { Activity, AlertCircle, ArrowLeft, AudioLines, CheckCircle2, LoaderCircle, RadioTower, RefreshCw, Tv2 } from 'lucide-react'
import { runStartup, type StartupUpdate } from './startup/runStartup'
import { supabase } from './lib/supabase'

type Section = 'live_tv' | 'radio' | 'music'
type Screen = 'startup' | 'home' | Section
type CatalogItem = { id: string; title: string; description: string | null; artwork_url: string | null; display_number: number | null }
const initial: StartupUpdate = { percent: 0, current: 'Preparando el sistema…', completed: [] }
const modules = [
  { id: 'live_tv' as const, title: 'TV en vivo', eyebrow: 'EN DIRECTO', description: 'Canales y programación en tiempo real.', icon: Tv2, theme: 'tv' },
  { id: 'radio' as const, title: 'Radios', eyebrow: 'SONIDO EN TODAS PARTES', description: 'Emisoras para acompañar cada momento.', icon: RadioTower, theme: 'radio' },
  { id: 'music' as const, title: 'Música', eyebrow: 'TU BANDA SONORA', description: 'Una selección musical para disfrutar.', icon: AudioLines, theme: 'music' },
]
const labels: Record<Section, string> = { live_tv: 'TV en vivo', radio: 'Radios', music: 'Música' }

export default function App() {
  const [screen, setScreen] = useState<Screen>('startup')
  const [startup, setStartup] = useState(initial)
  const [busy, setBusy] = useState(false)
  const [items, setItems] = useState<CatalogItem[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function start() {
    if (busy) return
    setBusy(true); setStartup(initial); setScreen('startup')
    try { await runStartup(setStartup); setScreen('home') }
    catch { /* The startup runner reports the exact error in its state. */ }
    finally { setBusy(false) }
  }

  useEffect(() => { void start() }, [])

  async function load(section: Section) {
    if (!supabase) { setError('Falta configurar la conexión con Supabase.'); return }
    setLoading(true); setError(null); setItems([])
    try {
      const category = await supabase.from('content_categories').select('id').eq('slug', section).eq('is_enabled', true).maybeSingle()
      if (category.error) throw category.error
      if (!category.data) throw new Error('Esta sección no está habilitada en el catálogo.')
      const result = await supabase.from('content_items').select('id,title,description,artwork_url,display_number').eq('category_id', category.data.id).eq('is_active', true).order('sort_order')
      if (result.error) throw result.error
      setItems(result.data ?? [])
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'No se pudo consultar el catálogo.') }
    finally { setLoading(false) }
  }

  useEffect(() => {
    if (screen === 'live_tv' || screen === 'radio' || screen === 'music') void load(screen)
  }, [screen])

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (['Escape', 'Backspace'].includes(event.key) && screen !== 'home' && screen !== 'startup') {
        event.preventDefault(); setScreen('home'); return
      }
      if (!['ArrowDown', 'ArrowRight', 'ArrowUp', 'ArrowLeft'].includes(event.key)) return
      const buttons = Array.from(document.querySelectorAll<HTMLElement>('button:not(:disabled)')).filter(el => el.offsetParent !== null)
      const index = buttons.indexOf(document.activeElement as HTMLElement)
      if (!buttons.length) return
      const direction = ['ArrowDown', 'ArrowRight'].includes(event.key) ? 1 : -1
      buttons[(index + direction + buttons.length) % buttons.length]?.focus()
      event.preventDefault()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [screen])

  if (screen === 'home') return <main className="home-shell">
    <header className="topbar"><div className="brand"><span className="brand-mark">M</span><span>MILTV<span className="gold">PLUS</span></span></div><span className="live-pill"><i /> SISTEMA EN LÍNEA</span></header>
    <section className="hero"><div className="eyebrow">TU ENTRETENIMIENTO · UNA EXPERIENCIA</div><h1>Todo lo que te gusta.<br /><em>En un solo lugar.</em></h1><p>Una experiencia premium para televisión, radio y música.</p></section>
    <section className="modules" aria-label="Secciones principales">{modules.map(({ id, title, eyebrow, description, icon: Icon, theme }) => <button key={id} className={`module-card ${theme}`} onClick={() => setScreen(id)}><span className="module-icon"><Icon /></span><span className="module-card-copy"><span className="card-kicker">{eyebrow}</span><span className="module-title">{title}</span><span className="module-description">{description}</span></span><span className="arrow">↗</span></button>)}</section>
    <footer className="footer"><span>MILTVPLUS</span><span>Experiencia premium de entretenimiento</span></footer>
  </main>

  if (screen !== 'startup') {
    const module = modules.find(entry => entry.id === screen)!
    const Icon = module.icon
    return <main className="section-shell">
      <header className="section-topbar"><button className="back-button" onClick={() => setScreen('home')}><ArrowLeft size={19} /> Inicio</button><div className="brand"><span className="brand-mark">M</span><span>MILTV<span className="gold">PLUS</span></span></div></header>
      <section className="section-heading"><span className="module-icon large"><Icon /></span><div><div className="eyebrow">MILTVPLUS · CATÁLOGO</div><h1>{labels[screen]}</h1></div></section>
      {loading ? <div className="catalog-state"><LoaderCircle className="spin" size={28} /><p>Consultando el catálogo…</p></div> : error ? <div className="catalog-state error-state"><AlertCircle size={28} /><p>{error}</p><button className="retry" onClick={() => void load(screen)}><RefreshCw size={16} /> Reintentar</button></div> : items.length === 0 ? <div className="catalog-empty"><div className="empty-orbit"><Icon size={34} /></div><h2>Estamos preparando esta sección</h2><p>El catálogo de {labels[screen]} todavía no tiene contenido publicado.</p><button className="retry" onClick={() => void load(screen)}><RefreshCw size={16} /> Actualizar catálogo</button></div> : <section className="catalog-grid">{items.map(item => <article className="catalog-card" key={item.id}>{item.artwork_url ? <img src={item.artwork_url} alt="" loading="lazy" /> : <div className="catalog-art"><Icon size={30} /></div>}<div><h2>{item.display_number ? `${item.display_number}. ` : ''}{item.title}</h2>{item.description && <p>{item.description}</p>}</div></article>)}</section>}
    </main>
  }

  return <main className="startup-screen"><div className="ambient ambient-one" /><div className="ambient ambient-two" /><section className="startup-panel">
    <div className="brand startup-brand"><span className="brand-mark">M</span><span>MILTV<span className="gold">PLUS</span></span></div><div className="loader-orbit"><div className="orbit-ring" /><div className="orbit-core"><AudioLines size={34} /></div></div>
    <div className="eyebrow">SISTEMA DE INICIO INTELIGENTE</div><h1>{startup.error ? 'No pudimos completar el inicio' : 'Una experiencia extraordinaria'}</h1><p className="startup-copy">{startup.error ? 'Revisá la configuración o la conexión y volvé a intentarlo.' : 'Estamos verificando los servicios y preparando tu entretenimiento.'}</p>
    <div className="progress-meta"><span>{startup.error ? 'ARRANQUE INTERRUMPIDO' : 'PREPARANDO MILTVPLUS'}</span><strong>{startup.percent}%</strong></div><div className="progress-track"><div className="progress-fill" style={{ width: `${startup.percent}%` }} /></div>
    <div className="current-step">{busy ? <LoaderCircle className="spin" size={16} /> : startup.error ? <AlertCircle size={16} /> : <CheckCircle2 size={16} />}<span>{startup.error ?? startup.current}</span></div>
    <div className="steps">{[['runtime','Entorno y compatibilidad'],['storage','Almacenamiento local'],['configuration','Configuración de servicios'],['backend','Conexión segura al backend'],['catalog','Módulos y catálogo'],['ready','Preparación final']].map(([id,label]) => <div className={`step ${startup.completed.includes(id) ? 'done' : ''}`} key={id}><span className="step-dot">{startup.completed.includes(id) ? '✓' : '·'}</span>{label}</div>)}</div>
    {startup.error && <button className="retry" onClick={() => void start()} disabled={busy}><RefreshCw size={16} /> Reintentar arranque</button>}
    <div className="secure-note"><Activity size={13} /> El progreso avanza únicamente cuando cada comprobación termina correctamente.</div>
  </section><div className="bottom-note">MILTVPLUS <span>·</span> ENTRETENIMIENTO SIN LÍMITES</div></main>
}
