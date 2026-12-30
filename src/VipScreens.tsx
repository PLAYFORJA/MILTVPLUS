import { useEffect, useMemo, useRef, useState } from 'react'
import { ArrowLeft, AudioLines, Bell, ChevronRight, Folder, Home, Info, MonitorPlay, Play, RadioTower, Search, Settings, SlidersHorizontal, Sparkles, Star, Tv2, Volume2, X, Check, CircleHelp } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import type { LocalPlaylist } from './lib/playlistStore'
import type { PlaybackPayload } from './PlaybackPlayer'

export type VipRoute = 'home' | 'live_tv' | 'radio' | 'music' | 'favorites' | 'lists' | 'settings' | 'search' | 'presentation'
export type VipCatalogItem = {
  id: string; title: string; description: string | null; artwork_url: string | null
  display_number: number | null; sourceType: 'catalog' | 'playlist'; playlistId?: string
  streamUrl?: string; streamType?: PlaybackPayload['streamType']; favorite?: boolean
  category: 'live_tv' | 'radio' | 'music'
}
type IconType = LucideIcon
export type VipMetalIconName = 'tv' | 'radio' | 'star' | 'folder'

export function VipMetalIcon({name,size=46}:{name:VipMetalIconName;size?:number}) {
  return <svg width={size} height={size} viewBox="0 0 80 80" className="vip-metal-icon" aria-hidden="true">
    <defs>
      <linearGradient id={'metalFace-'+name} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#fff"/><stop offset=".38" stopColor="#b6c9e6"/><stop offset=".7" stopColor="#f2f7ff"/><stop offset="1" stopColor="#438ce8"/></linearGradient>
      <linearGradient id={'metalPurple-'+name} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#b9dcff"/><stop offset=".5" stopColor="#2f8cff"/><stop offset="1" stopColor="#123b9b"/></linearGradient>
    </defs>
    {name==='tv'&&<g stroke={'url(#metalFace-'+name+')'} strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M30 18 19 8M50 18 62 8" fill="none"/>
      <rect x="9" y="20" width="62" height="48" rx="9" fill="#09162f"/>
      <rect x="14" y="25" width="52" height="38" rx="5" fill={'url(#metalPurple-'+name+')'} stroke="#80baff" strokeWidth="1.6"/>
      <path d="m34 33 19 11-19 11z" fill="#fff" stroke="#b3d7ff" strokeWidth="1.4"/>
      <path d="M27 73h26" fill="none"/>
    </g>}
    {name==='radio'&&<g stroke={'url(#metalFace-'+name+')'} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
      <rect x="9" y="19" width="62" height="49" rx="8" fill="#09162f"/>
      <path d="m21 19 24-11" fill="none"/>
      <rect x="16" y="26" width="35" height="10" rx="3" fill={'url(#metalPurple-'+name+')'} stroke="#75b4ff" strokeWidth="1.2"/>
      <path d="M17 45h30M17 54h30" fill="none"/>
      <circle cx="59" cy="34" r="6" fill={'url(#metalPurple-'+name+')'}/>
      <circle cx="59" cy="54" r="4" fill={'url(#metalPurple-'+name+')'}/>
    </g>}
    {name==='star'&&<g stroke={'url(#metalFace-'+name+')'} strokeWidth="2.8" strokeLinejoin="round">
      <path d="m40 6 10 22 24 2-18 16 5 25-21-13-21 13 5-25L6 30l24-2z" fill={'url(#metalPurple-'+name+')'}/>
      <path d="m40 18 6 15 16 2-12 10 3 16-13-8-13 8 3-16-12-10 16-2z" fill="none" stroke="#edf5ff" strokeWidth="1.3"/>
    </g>}
    {name==='folder'&&<g stroke={'url(#metalFace-'+name+')'} strokeWidth="2.8" strokeLinejoin="round">
      <path d="M7 24q0-7 7-7h21l9 9h22q7 0 7 7v31q0 7-7 7H14q-7 0-7-7z" fill="#102e65"/>
      <path d="M7 35q0-7 8-7h50q8 0 8 7v27q0 8-8 8H15q-8 0-8-8z" fill={'url(#metalPurple-'+name+')'}/>
      <path d="m33 39 19 11-19 11z" fill="#08172e" stroke="#c5e1ff" strokeWidth="1.5"/>
    </g>}
  </svg>
}

export function VipBrand({compact=false}:{compact?:boolean}) {
  return <div className={compact ? 'vip-brand compact':'vip-brand'} aria-label="MILTVPLUS">
    <span className="vip-brand-emblem" aria-hidden="true"><svg viewBox="0 0 72 62">
      <defs>
        <linearGradient id="vipChrome" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#fff"/><stop offset=".38" stopColor="#c6d5ec"/><stop offset=".72" stopColor="#f5f9ff"/><stop offset="1" stopColor="#397ccf"/></linearGradient>
        <linearGradient id="vipBlue" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#e8f4ff"/><stop offset=".5" stopColor="#3e92ff"/><stop offset="1" stopColor="#12429a"/></linearGradient>
      </defs>
      <path d="M23 16 15 6M49 16 58 6" fill="none" stroke="url(#vipChrome)" strokeWidth="3" strokeLinecap="round"/>
      <path d="M9 20Q9 14 16 14H56Q63 14 63 21V39Q63 46 56 46H43L49 56H23L29 46H16Q9 46 9 39Z" fill="url(#vipBlue)" stroke="url(#vipChrome)" strokeWidth="2.2" strokeLinejoin="round"/>
      <path d="M16 21Q16 19 19 19H53Q56 19 56 22V37Q56 40 53 40H19Q16 40 16 37Z" fill="#07142b" stroke="#87bdff" strokeWidth="1.2"/>
      <path d="m29 23 17 7.5L29 38z" fill="url(#vipChrome)" stroke="#fff" strokeWidth=".8" strokeLinejoin="round"/>
      <path d="M25 49H47L44 54H28z" fill="url(#vipChrome)" stroke="#438ce8" strokeWidth="1"/>
    </svg></span><span className="vip-brand-word">MILTV<span>PLUS</span></span>
  </div>
}

export function VipBottomNav({active,onNavigate}:{active:VipRoute;onNavigate:(route:VipRoute)=>void}) {
  const links:[VipRoute,string,IconType][]=[['home','Inicio',Home],['search','Buscar',Search],['favorites','Favoritos',Star],['settings','Ajustes',Settings]]
  return <nav className="vip-bottom-nav" aria-label="Navegación principal">{links.map(([route,label,Icon])=>
    <button key={route} type="button" className={active===route?'active':''} onClick={()=>onNavigate(route)}><Icon size={21}/><span>{label}</span></button>)}</nav>
}

export function VipPageHeader({title,subtitle,icon:Icon,onBack}:{title:string;subtitle?:string;icon?:IconType;onBack:()=>void}) {
  const backRef = useRef<HTMLButtonElement>(null)
  useEffect(() => { backRef.current?.focus() }, [title])
  return <header className="vip-page-header"><button ref={backRef} type="button" className="vip-back" onClick={onBack} aria-label="Volver"><ArrowLeft size={22}/></button>
    <div className="vip-page-heading"><h1>{title}</h1>{subtitle&&<p>{subtitle}</p>}</div>
    {Icon?<span className="vip-page-heading-icon"><Icon size={24}/></span>:<span className="vip-page-heading-spacer"/>}</header>
}

export function VipHome({onNavigate}:{onNavigate:(route:VipRoute)=>void}) {
  const featuredActionRef = useRef<HTMLButtonElement>(null)
  useEffect(() => { featuredActionRef.current?.focus() }, [])
  const cards:[VipRoute,string,string,VipMetalIconName,string][]=[
    ['live_tv','TV EN VIVO','Canales en directo','tv','television'],
    ['radio','RADIOS','Música y más','radio','radio'],
    ['favorites','FAVORITOS','Tus favoritos aquí','star','favorites'],
    ['lists','MI LISTAS','Tus listas personalizadas','folder','lists']
  ]
  return <main className="vip-home vip-texture">
    <header className="vip-home-header"><VipBrand/><div className="vip-header-shortcuts">
      <button type="button" aria-label="Buscar" onClick={()=>onNavigate('search')}><Search/></button>
      <button type="button" aria-label="Ajustes" onClick={()=>onNavigate('settings')}><Settings/></button>
      <span className="vip-status-mark" aria-hidden="true"><span/></span>
    </div></header>
    <section className="vip-featured-hero">
      <div className="vip-featured-copy">
        <span className="vip-kicker">MILTVPLUS · EXPERIENCIA EN VIVO</span>
        <h1>Todo lo que querés ver,<br/><em>en un solo lugar.</em></h1>
        <p>Accedé a televisión en directo, emisoras y tus listas personales.</p>
        <button ref={featuredActionRef} type="button" className="vip-featured-action" onClick={()=>onNavigate('live_tv')}><Play size={17} fill="currentColor"/> Abrir TV en vivo</button>
      </div>
      <div className="vip-featured-screen" aria-hidden="true"><div className="vip-featured-screen-glow"/><Tv2 size={76}/><span>EN VIVO</span></div>
    </section>
    <section className="vip-main-section">
      <div className="vip-main-section-heading"><h2>Explorar MILTVPLUS</h2><span>4 módulos</span></div>
      <section className="vip-main-cards" aria-label="Secciones principales">{cards.map(([route,title,caption,iconName,theme])=>
      <button type="button" key={route} className={'vip-main-card '+theme} onClick={()=>onNavigate(route)}>
        <span className="vip-card-emblem"><VipMetalIcon name={iconName} size={47}/></span><strong>{title}</strong><span>{caption}</span><ChevronRight className="vip-card-chevron" size={18}/>
      </button>)}</section>
    </section>
    <div className="vip-home-footer"><span>MILTVPLUS</span><span>TV · RADIO · FAVORITOS · MI LISTAS</span></div>
    <VipBottomNav active="home" onNavigate={onNavigate}/>
  </main>
}

const categoryLabels={live_tv:'TV EN VIVO',radio:'RADIO',music:'MÚSICA'}
export function VipFavorites({items,onBack,onPlay,onToggle,onClear}:{items:VipCatalogItem[];onBack:()=>void;onPlay:(item:VipCatalogItem)=>void;onToggle:(item:VipCatalogItem)=>void;onClear:()=>void}) {
  const [confirm,setConfirm]=useState(false)
  return <main className="vip-page vip-texture"><VipPageHeader title="FAVORITOS" subtitle="Tus canales y radios preferidos" icon={Star} onBack={onBack}/>
    <section className="vip-favorites-hero"><span className="vip-favorites-star"><VipMetalIcon name="star" size={76}/></span><h2>FAVORITOS</h2><p>Tu selección personal, siempre a mano</p></section>
    {items.length===0?<section className="vip-empty-state"><Star size={36}/><h2>Todavía no guardaste favoritos</h2><p>Marcá la estrella en un canal o emisora de tus listas M3U para verlo en esta sección.</p></section>:
    <section className="vip-rows" aria-label="Elementos favoritos">{items.map(item=>{
      const Icon=item.category==='live_tv'?Tv2:item.category==='radio'?RadioTower:AudioLines
      return <article className="vip-content-row" key={item.id}><span className="vip-content-art">{item.artwork_url?<img src={item.artwork_url} alt="" loading="lazy"/>:<Icon size={24}/>}</span>
        <span className="vip-content-info"><strong>{item.title}</strong><small>{categoryLabels[item.category]}{item.description?' · '+item.description:''}</small></span>
        <button type="button" className="vip-row-play" onClick={()=>onPlay(item)} aria-label={'Reproducir '+item.title}><Play size={18} fill="currentColor"/></button>
        <button type="button" className="vip-row-favorite active" onClick={()=>onToggle(item)} aria-label={'Quitar '+item.title+' de favoritos'}><Star size={19} fill="currentColor"/></button>
      </article>})}</section>}
    {items.length>0&&<div className="vip-page-actions">{confirm?<><button type="button" className="vip-action-secondary" onClick={()=>setConfirm(false)}><X size={17}/> Cancelar</button><button type="button" className="vip-action-danger" onClick={()=>{onClear();setConfirm(false)}}><Check size={17}/> Confirmar limpieza</button></>:<button type="button" className="vip-action-secondary" onClick={()=>setConfirm(true)}><X size={17}/> Limpiar favoritos</button>}</div>}
  </main>
}

export function VipLists({playlists,onBack,onOpenSection,onManage}:{playlists:LocalPlaylist[];onBack:()=>void;onOpenSection:(section:'live_tv'|'radio'|'music')=>void;onManage:()=>void}) {
  const groups:[ 'live_tv'|'radio'|'music',string,string,IconType][]=[
    ['live_tv','Mis Canales','Canales de televisión en vivo',Tv2],
    ['radio','Mi Radio','Emisoras guardadas en tus listas',RadioTower],
    ['music','Mi Música','Fuentes musicales compatibles',AudioLines]
  ]
  return <main className="vip-page vip-texture"><VipPageHeader title="MI LISTAS" subtitle="Tus listas personalizadas" icon={Folder} onBack={onBack}/>
    <section className="vip-lists-hero"><span className="vip-lists-emblem"><VipMetalIcon name="folder" size={88}/></span><h2>MI LISTAS</h2><p>Organizá tus fuentes de TV, radio y música</p></section>
    <section className="vip-rows vip-list-groups">{groups.map(([section,title,detail,Icon])=>{
      const count=playlists.reduce((total,list)=>total+list.channels.filter(channel=>channel.section===section).length,0)
      return <button type="button" className="vip-list-group" key={section} onClick={()=>onOpenSection(section)}><span className="vip-list-group-icon"><Icon size={25}/></span>
        <span className="vip-list-group-copy"><strong>{title}</strong><small>{detail}</small></span><span className="vip-list-count">({count.toLocaleString('es-AR')})</span><ChevronRight size={20}/></button>
    })}</section>
    <div className="vip-page-actions"><button type="button" className="vip-action-primary" onClick={onManage}><Folder size={17}/> Administrar listas</button></div>
    <p className="vip-privacy-inline">Los totales reflejan el contenido que está guardado actualmente en este dispositivo.</p>
  </main>
}

export function VipSearch({playlists,onBack,onPlay}:{playlists:LocalPlaylist[];onBack:()=>void;onPlay:(item:VipCatalogItem)=>void}) {
  const [query,setQuery]=useState('')
  const items=useMemo(()=>playlists.flatMap(list=>list.channels.map(channel=>({
    id:channel.id,title:channel.title,description:channel.groupTitle,artwork_url:channel.logoUrl,display_number:null,
    sourceType:'playlist' as const,playlistId:list.id,streamUrl:channel.streamUrl,streamType:channel.streamType,
    favorite:channel.favorite,category:channel.section
  } satisfies VipCatalogItem))),[playlists])
  const results=query.trim()?items.filter(item=>(item.title+' '+(item.description??'')).toLocaleLowerCase().includes(query.trim().toLocaleLowerCase())):[]
  return <main className="vip-page vip-texture"><VipPageHeader title="BUSCAR" subtitle="Encontrá canales y emisoras en tus listas" icon={Search} onBack={onBack}/>
    <label className="vip-search-field"><Search size={21}/><input autoFocus value={query} onChange={event=>setQuery(event.target.value)} placeholder="Nombre del canal o emisora…"/>{query&&<button type="button" onClick={()=>setQuery('')} aria-label="Borrar búsqueda"><X size={17}/></button>}</label>
    {!query.trim()?<section className="vip-empty-state"><Search size={32}/><h2>Buscar en tus listas</h2><p>Escribí un nombre para encontrar coincidencias entre tus fuentes importadas.</p></section>:
      results.length===0?<section className="vip-empty-state"><Search size={32}/><h2>Sin coincidencias</h2><p>No encontramos elementos con ese texto en las listas guardadas.</p></section>:
      <section className="vip-rows">{results.map(item=><article className="vip-content-row" key={item.id}><span className="vip-content-art">{item.artwork_url?<img src={item.artwork_url} alt=""/>:item.category==='live_tv'?<Tv2/>:item.category==='radio'?<RadioTower/>:<AudioLines/>}</span><span className="vip-content-info"><strong>{item.title}</strong><small>{categoryLabels[item.category]}</small></span><button type="button" className="vip-row-play" onClick={()=>onPlay(item)} aria-label={'Reproducir '+item.title}><Play size={18} fill="currentColor"/></button></article>)}</section>}
  </main>
}

type SettingsPage='overview'|'general'|'playback'|'notifications'|'about'|'support'
export function VipSettings({onBack,onPresentation,autoPlay,setAutoPlay,registerBackHandler}:{onBack,onPresentation,autoPlay,setAutoPlay,registerBackHandler}:{onBack:()=>void;onPresentation:()=>void;autoPlay:boolean;setAutoPlay:(value:boolean)=>void;registerBackHandler:(handler:(()=>boolean)|null)=>void}) {
  const [page,setPage]=useState<SettingsPage>('overview')
  useEffect(() => {
    registerBackHandler(() => {
      if (page === 'overview') return false
      setPage('overview')
      return true
    })
    return () => registerBackHandler(null)
  }, [page, registerBackHandler])
  const [reduceMotion,setReduceMotion]=useState(()=>{try{return localStorage.getItem('miltvplus-reduce-motion')==='true'}catch{return false}})
  useEffect(()=>{try{localStorage.setItem('miltvplus-reduce-motion',String(reduceMotion))}catch{/* disabled */}document.documentElement.classList.toggle('vip-reduced-motion',reduceMotion)},[reduceMotion])
  useEffect(() => {
    const handleRemoteBack = (event: KeyboardEvent) => {
      if (page === 'overview' || !['Escape','Backspace','BrowserBack','GoBack'].includes(event.key)) return
      event.preventDefault()
      event.stopImmediatePropagation()
      setPage('overview')
    }
    window.addEventListener('keydown', handleRemoteBack, true)
    return () => window.removeEventListener('keydown', handleRemoteBack, true)
  }, [page])
  const rows:[SettingsPage,string,string,IconType][]=[
    ['general','General','Apariencia y comportamiento',SlidersHorizontal],
    ['playback','Reproducción','Inicio automático del contenido',MonitorPlay],
    ['notifications','Notificaciones','Avisos dentro de la aplicación',Bell],
    ['about','Acerca de MILTVPLUS','Identidad y versión de la aplicación',Info],
    ['support','Soporte','Ayuda y canales de contacto',CircleHelp]
  ]
  const title=page==='overview'?'AJUSTES':rows.find(row=>row[0]===page)?.[1]??'AJUSTES'
  return <main className="vip-page vip-texture"><VipPageHeader title={title} subtitle={page==='overview'?'Configuración de MILTVPLUS':undefined} icon={Settings} onBack={page==='overview'?onBack:()=>setPage('overview')}/>
    {page==='overview'?<><section className="vip-settings-list">{rows.map(([id,label,detail,Icon])=><button type="button" className="vip-setting-row" key={id} onClick={()=>setPage(id)}><span className="vip-setting-icon"><Icon size={25}/></span><span><strong>{label}</strong><small>{detail}</small></span><ChevronRight size={21}/></button>)}</section>
      <button type="button" className="vip-presentation-card" onClick={onPresentation}><span className="vip-presentation-brand"><VipBrand compact/><small>Tu entretenimiento sin límites</small></span><ChevronRight size={20}/></button></>:
    page==='general'?<section className="vip-settings-detail"><h2>General</h2><label className="vip-toggle-row"><span><strong>Reducir animaciones</strong><small>Desactiva movimientos decorativos en equipos de menor rendimiento.</small></span><input type="checkbox" checked={reduceMotion} onChange={event=>setReduceMotion(event.target.checked)}/></label><div className="vip-setting-note"><Sparkles size={18}/> Idioma de interfaz: Español (Argentina).</div></section>:
    page==='playback'?<section className="vip-settings-detail"><h2>Reproducción</h2><label className="vip-toggle-row"><span><strong>Reproducción automática</strong><small>Intenta iniciar el contenido al preparar el reproductor.</small></span><input type="checkbox" checked={autoPlay} onChange={event=>setAutoPlay(event.target.checked)}/></label><div className="vip-setting-note"><Volume2 size={18}/> La calidad y el formato dependen de la señal de origen.</div></section>:
    page==='notifications'?<section className="vip-settings-detail"><h2>Notificaciones</h2><div className="vip-setting-note"><Bell size={20}/> Los avisos de importación, actualización y errores se muestran dentro de MILTVPLUS. Las notificaciones del sistema todavía no están conectadas.</div></section>:
    page==='support'?<section className="vip-settings-detail"><h2>Soporte</h2><div className="vip-setting-note"><CircleHelp size={20}/> El canal de soporte directo todavía no está conectado en esta versión. No hay un correo ni formulario configurado para mostrar como si estuviera activo.</div></section>:
    <section className="vip-settings-detail vip-about"><VipBrand/><h2>MILTVPLUS</h2><p>TV en vivo, radios y música, en una experiencia unificada.</p><p className="vip-version">Versión web · Android TV / TV Box</p><button type="button" className="vip-action-secondary" onClick={onPresentation}><Info size={17}/> Presentación de marca</button><p className="vip-setting-note">Para soporte, utilizá el canal de contacto oficial del proyecto.</p></section>}
  </main>
}

export function VipPresentation({onBack}:{onBack:()=>void}) {
  return <main className="vip-presentation vip-texture"><button type="button" className="vip-back vip-presentation-back" onClick={onBack}><ArrowLeft size={22}/> Volver</button><div className="vip-presentation-glow"/><VipBrand/><h1>Tu entretenimiento<br/><em>sin límites</em></h1><p>TV EN VIVO · RADIOS · FAVORITOS · MI LISTAS</p><button type="button" className="vip-action-primary" onClick={onBack}><Home size={17}/> Volver a MILTVPLUS</button><span className="vip-presentation-footer">Gracias por ser parte de MILTVPLUS</span></main>
}
