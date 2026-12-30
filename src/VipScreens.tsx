import { useEffect, useMemo, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { ArrowLeft, AudioLines, Bell, Check, ChevronRight, CircleHelp, Folder, Home, Info, ListVideo, MonitorPlay, Play, RadioTower, Search, Settings, ShieldCheck, SlidersHorizontal, Sparkles, Star, Tv2, UserRound, Volume2, X } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import type { LocalPlaylist } from './lib/playlistStore'
import type { PlaybackPayload } from './PlaybackPlayer'

export type VipRoute = 'home' | 'live_tv' | 'radio' | 'music' | 'favorites' | 'lists' | 'settings' | 'search' | 'presentation' | 'profile'
export type VipCatalogItem = {
  id:string; title:string; description:string|null; artwork_url:string|null; display_number:number|null
  sourceType:'catalog'|'playlist'; playlistId?:string; streamUrl?:string; streamType?:PlaybackPayload['streamType']
  favorite?:boolean; country?:string|null; category:'live_tv'|'radio'|'music'
}
type IconType=LucideIcon
type RootRoute='home'|'live_tv'|'profile'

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



export function VipBottomNav({active,onNavigate}:{active:RootRoute;onNavigate:(route:VipRoute)=>void}) {
  const links:[RootRoute,string,IconType][]=[['home','Inicio',Home],['live_tv','TV',Tv2],['profile','Perfil',UserRound]]
  return <nav className="xuper-bottom-nav" aria-label="Navegación principal">{links.map(([route,label,Icon])=>
    <button key={route} type="button" className={active===route?'active':''} onClick={()=>onNavigate(route)}><Icon size={22}/><span>{label}</span></button>)}</nav>
}

export function VipAppBar({caption,onSearch,onProfile}:{caption?:string;onSearch?:()=>void;onProfile?:()=>void}) {
  return <header className="xuper-topbar"><VipBrand/>{caption&&<span className="xuper-topbar-caption">{caption}</span>}
    <div className="xuper-topbar-actions">{onSearch&&<button type="button" aria-label="Buscar" onClick={onSearch}><Search size={22}/></button>}{onProfile&&<button type="button" aria-label="Perfil" onClick={onProfile}><UserRound size={22}/></button>}</div>
  </header>
}

export function VipPageHeader({title,subtitle,icon:Icon,onBack}:{title:string;subtitle?:string;icon?:IconType;onBack:()=>void}) {
  const backRef=useRef<HTMLButtonElement>(null)
  useEffect(()=>{backRef.current?.focus()},[title])
  return <header className="xuper-page-header"><button ref={backRef} type="button" className="xuper-back" onClick={onBack} aria-label="Volver"><ArrowLeft size={22}/></button>
    <div className="xuper-page-heading"><h1>{title}</h1>{subtitle&&<p>{subtitle}</p>}</div>{Icon&&<span className="xuper-page-heading-icon"><Icon size={24}/></span>}<VipBrand compact/>
  </header>
}

export function VipEmpty({icon:Icon,title,description,action}:{icon:IconType;title:string;description:string;action?:ReactNode}) {
  return <section className="xuper-empty-state"><span className="xuper-empty-icon"><Icon size={32}/></span><strong>{title}</strong><p>{description}</p>{action}</section>
}

export function VipRow({item,onPlay,onToggleFavorite,number,detail}:{item:VipCatalogItem;onPlay:(item:VipCatalogItem)=>void;onToggleFavorite?:(item:VipCatalogItem)=>void;number?:number;detail?:string}) {
  const Icon=item.category==='live_tv'?Tv2:item.category==='radio'?RadioTower:AudioLines
  return <article className="xuper-channel-row">
    {number!==undefined&&<span className="xuper-channel-number">{String(number).padStart(3,'0')}</span>}
    <span className="xuper-channel-art"><Icon size={24}/>{item.artwork_url&&<img src={item.artwork_url} alt="" loading="lazy" onError={event=>{event.currentTarget.style.display='none'}}/>}</span>
    <button type="button" className="xuper-channel-main" onClick={()=>onPlay(item)} aria-label={'Reproducir '+item.title}><strong>{item.title}</strong><small>{detail||item.description||(item.category==='live_tv'?'TV en vivo':item.category==='radio'?'Emisora':'Música')}</small></button>
    {onToggleFavorite&&<button type="button" className={item.favorite?'xuper-favorite-button active':'xuper-favorite-button'} onClick={()=>onToggleFavorite(item)} aria-label={item.favorite?'Quitar de favoritos':'Agregar a favoritos'}><Star size={19} fill={item.favorite?'currentColor':'none'}/></button>}
    <button type="button" className="xuper-row-play" onClick={()=>onPlay(item)} aria-label={'Abrir '+item.title}><ChevronRight size={22}/></button>
  </article>
}

export function VipHome({onNavigate,playlists,notice}:{onNavigate:(route:VipRoute)=>void;playlists:LocalPlaylist[];notice?:string|null}) {
  const all=playlists.flatMap(list=>list.channels)
  const live=all.filter(channel=>channel.section==='live_tv')
  const radio=all.filter(channel=>channel.section==='radio')
  const music=all.filter(channel=>channel.section==='music')
  const featured=live[0]??null
  return <main className="xuper-screen xuper-home">
    <VipAppBar onSearch={()=>onNavigate('search')} onProfile={()=>onNavigate('profile')}/>
    <div className="xuper-page-scroll">
      <nav className="xuper-home-tabs" aria-label="Secciones"><button className="active" onClick={()=>onNavigate('home')}>Destacados</button><button onClick={()=>onNavigate('live_tv')}>TV en vivo</button><button onClick={()=>onNavigate('radio')}>Radios</button><button onClick={()=>onNavigate('music')}>Música</button></nav>
      {notice && <div className="xuper-feedback" role="status"><Info size={18}/><p>{notice}</p></div>}
      <section className="xuper-home-feature">
        <div className="xuper-home-feature-copy"><span className="xuper-kicker">MILTVPLUS · TELEVISIÓN EN VIVO</span><h1>Todo empieza<br/>con tu señal.</h1><p>Canales, emisoras y música desde tus propias listas.</p><button type="button" className="xuper-primary-button" onClick={()=>onNavigate('live_tv')}><Play size={18} fill="currentColor"/> Abrir TV en vivo</button></div>
        <div className="xuper-home-feature-art">{featured?.logoUrl?<img src={featured.logoUrl} alt=""/>:<Tv2 size={72}/>}<span className="xuper-live-badge"><i/> EN DIRECTO</span></div>
      </section>
      <section className="xuper-home-section"><div className="xuper-section-title"><h2>Explorar</h2><span>Tu biblioteca local</span></div>
        <div className="xuper-home-rows">
          <button className="xuper-home-row" onClick={()=>onNavigate('live_tv')}><span className="xuper-home-row-icon"><Tv2 size={26}/></span><span><strong>TV en vivo</strong><small>Canales de tus listas M3U</small></span><b>{live.length.toLocaleString('es-AR')}</b><ChevronRight size={22}/></button>
          <button className="xuper-home-row" onClick={()=>onNavigate('radio')}><span className="xuper-home-row-icon"><RadioTower size={26}/></span><span><strong>Radios</strong><small>Emisoras guardadas en el dispositivo</small></span><b>{radio.length.toLocaleString('es-AR')}</b><ChevronRight size={22}/></button>
          <button className="xuper-home-row" onClick={()=>onNavigate('music')}><span className="xuper-home-row-icon"><AudioLines size={26}/></span><span><strong>Música</strong><small>Fuentes musicales importadas</small></span><b>{music.length.toLocaleString('es-AR')}</b><ChevronRight size={22}/></button>
        </div>
      </section>
      {live.length>0&&<section className="xuper-home-section"><div className="xuper-section-title"><h2>Canales disponibles</h2><button onClick={()=>onNavigate('live_tv')}>Ver todos <ChevronRight size={16}/></button></div>
        <div className="xuper-home-channel-strip">{live.slice(0,8).map(channel=><button key={channel.id} onClick={()=>onNavigate('live_tv')} title={channel.title}><span>{channel.logoUrl?<img src={channel.logoUrl} alt=""/>:<Tv2 size={25}/>}</span><strong>{channel.title}</strong></button>)}</div>
      </section>}
      {all.length===0&&<VipEmpty icon={ListVideo} title="Todavía no hay listas importadas" description="Agregá una lista M3U desde Perfil → Mi listas para que aparezcan tus canales, radios y música." action={<button className="xuper-secondary-button" onClick={()=>onNavigate('lists')}>Abrir Mi listas</button>}/>}
    </div>
    <VipBottomNav active="home" onNavigate={onNavigate}/>
  </main>
}

export function VipProfile({playlists,onNavigate}:{playlists:LocalPlaylist[];onNavigate:(route:VipRoute)=>void}) {
  const all=playlists.flatMap(list=>list.channels)
  const favorites=all.filter(channel=>channel.favorite).length
  return <main className="xuper-screen"><VipAppBar caption="PERFIL"/><div className="xuper-page-scroll">
    <VipPageHeader title="Perfil" subtitle="Tu biblioteca y configuración" icon={UserRound} onBack={()=>onNavigate('home')}/>
    <section className="xuper-profile-summary"><VipBrand compact/><div><strong>{playlists.length.toLocaleString('es-AR')} listas</strong><span>{all.length.toLocaleString('es-AR')} elementos guardados en este dispositivo</span></div></section>
    <section className="xuper-profile-menu">
      <button onClick={()=>onNavigate('favorites')}><span><Star size={23}/></span><div><strong>Favoritos</strong><small>Canales y emisoras que marcaste</small></div><b>{favorites.toLocaleString('es-AR')}</b><ChevronRight size={22}/></button>
      <button onClick={()=>onNavigate('lists')}><span><Folder size={23}/></span><div><strong>Mi listas</strong><small>Importar, actualizar y organizar fuentes</small></div><b>{playlists.length.toLocaleString('es-AR')}</b><ChevronRight size={22}/></button>
      <button onClick={()=>onNavigate('search')}><span><Search size={23}/></span><div><strong>Buscar</strong><small>Encontrar canales y emisoras importadas</small></div><ChevronRight size={22}/></button>
      <button onClick={()=>onNavigate('settings')}><span><Settings size={23}/></span><div><strong>Ajustes</strong><small>Preferencias y comportamiento de reproducción</small></div><ChevronRight size={22}/></button>
    </section>
  </div><VipBottomNav active="profile" onNavigate={onNavigate}/></main>
}

export function VipFavorites({items,onBack,onPlay,onToggle,onClear,onNavigate}:{items:VipCatalogItem[];onBack:()=>void;onPlay:(item:VipCatalogItem)=>void;onToggle:(item:VipCatalogItem)=>void;onClear:()=>void;onNavigate:(route:VipRoute)=>void}) {
  const [filter,setFilter]=useState<'all'|'live_tv'|'radio'|'music'>('all')
  const [confirm,setConfirm]=useState(false)
  const filtered=items.filter(item=>filter==='all'||item.category===filter)
  const tabs:[typeof filter,string][]=[['all','Todos'],['live_tv','TV'],['radio','Radios'],['music','Música']]
  return <main className="xuper-screen"><VipAppBar caption="PERFIL · FAVORITOS"/><div className="xuper-page-scroll">
    <VipPageHeader title="Favoritos" subtitle="Tu selección personal" icon={Star} onBack={onBack}/>
    <div className="xuper-filter-strip" role="group" aria-label="Filtrar favoritos">{tabs.map(([key,label])=><button key={key} className={filter===key?'active':''} onClick={()=>setFilter(key)}>{label}</button>)}</div>
    {filtered.length===0?<VipEmpty icon={Star} title="No hay favoritos en esta sección" description="Marcá la estrella de un canal o emisora para agregarlo a esta lista."/>:
      <section className="xuper-channel-list">{filtered.map((item,index)=><VipRow key={item.id} item={item} number={index+1} onPlay={onPlay} onToggleFavorite={onToggle}/>)}</section>}
    {items.length>0&&<div className="xuper-page-actions">{confirm?<><button className="xuper-secondary-button" onClick={()=>setConfirm(false)}>Cancelar</button><button className="xuper-danger-button" onClick={()=>{onClear();setConfirm(false)}}><Check size={17}/> Confirmar limpieza</button></>:<button className="xuper-secondary-button" onClick={()=>setConfirm(true)}><X size={17}/> Limpiar favoritos</button>}</div>}
  </div><VipBottomNav active="profile" onNavigate={onNavigate}/></main>
}

export function VipLists({playlists,onBack,onOpenSection,onManage,onNavigate}:{playlists:LocalPlaylist[];onBack:()=>void;onOpenSection:(section:'live_tv'|'radio'|'music',playlistId?:string)=>void;onManage:()=>void;onNavigate:(route:VipRoute)=>void}) {
  const groups:[ 'live_tv'|'radio'|'music',string,string,IconType][]=[['live_tv','TV en vivo','Canales disponibles',Tv2],['radio','Radios','Emisoras importadas',RadioTower],['music','Música','Fuentes musicales',AudioLines]]
  return <main className="xuper-screen"><VipAppBar caption="PERFIL · MI LISTAS"/><div className="xuper-page-scroll">
    <VipPageHeader title="Mi listas" subtitle="Tus fuentes de contenido" icon={Folder} onBack={onBack}/>
    <div className="xuper-profile-menu xuper-list-sections">{groups.map(([section,title,detail,Icon])=>{
      const count=playlists.reduce((total,list)=>total+list.channels.filter(channel=>channel.section===section).length,0)
      return <button key={section} onClick={()=>onOpenSection(section)}><span><Icon size={23}/></span><div><strong>{title}</strong><small>{detail}</small></div><b>{count.toLocaleString('es-AR')}</b><ChevronRight size={22}/></button>
    })}</div>
    <section className="xuper-playlist-library"><div className="xuper-section-title"><h2>Fuentes importadas</h2><span>{playlists.length.toLocaleString('es-AR')}</span></div>
      {playlists.length===0?<VipEmpty icon={ListVideo} title="Sin listas guardadas" description="Importá una lista M3U para empezar a construir tu biblioteca."/>:
      playlists.map(list=><article className="xuper-playlist-row" key={list.id}>
        <span><ListVideo size={22}/></span>
        <div><strong>{list.name}</strong><small>{list.channels.length.toLocaleString('es-AR')} señales · {list.catalogType==='public'?'Catálogo abierto integrado':list.sourceUrl?'Fuente M3U':'Importación local'}</small></div>
        <div className="xuper-playlist-section-actions">
          {groups.map(([section,label])=>{
            const count=list.channels.filter(channel=>channel.section===section).length
            return count>0?<button type="button" key={section} onClick={()=>onOpenSection(section,list.id)}>{label} · {count.toLocaleString('es-AR')}</button>:null
          })}
        </div>
      </article>)}
    </section>
    <div className="xuper-page-actions"><button className="xuper-primary-button" onClick={onManage}><Folder size={18}/> Administrar listas</button></div>
  </div><VipBottomNav active="profile" onNavigate={onNavigate}/></main>
}

export function VipSearch({playlists,onBack,onPlay,onNavigate}:{playlists:LocalPlaylist[];onBack:()=>void;onPlay:(item:VipCatalogItem)=>void;onNavigate:(route:VipRoute)=>void}) {
  const [query,setQuery]=useState('')
  const inputRef=useRef<HTMLInputElement>(null)
  useEffect(()=>{inputRef.current?.focus()},[])
  const items=useMemo(()=>playlists.flatMap(list=>list.channels.map(channel=>({
    id:channel.id,title:channel.title,description:channel.groupTitle,artwork_url:channel.logoUrl,display_number:null,
    sourceType:'playlist' as const,playlistId:list.id,streamUrl:channel.streamUrl,streamType:channel.streamType,
    favorite:channel.favorite,country:channel.country,category:channel.section,
  } satisfies VipCatalogItem))),[playlists])
  const results=query.trim()?items.filter(item=>(item.title+' '+(item.description??'')+' '+(item.country??'')).toLocaleLowerCase().includes(query.trim().toLocaleLowerCase())):[]
  return <main className="xuper-screen"><VipAppBar caption="BUSCAR"/><div className="xuper-page-scroll">
    <VipPageHeader title="Buscar" subtitle="Canales y emisoras de tus listas" icon={Search} onBack={onBack}/>
    <label className="xuper-search-field"><Search size={21}/><input ref={inputRef} value={query} onChange={event=>setQuery(event.target.value)} placeholder="Nombre del canal o emisora…"/>{query&&<button onClick={()=>setQuery('')} aria-label="Borrar búsqueda"><X size={18}/></button>}</label>
    {!query.trim()?<VipEmpty icon={Search} title="Buscar en tu biblioteca" description="Escribí un nombre para mostrar las coincidencias de tus listas importadas."/>:
      results.length===0?<VipEmpty icon={Search} title="Sin coincidencias" description="No encontramos elementos con ese texto en tus fuentes."/>:
      <section className="xuper-channel-list">{results.map((item,index)=><VipRow key={item.id} item={item} number={index+1} onPlay={onPlay}/>)}</section>}
  </div><VipBottomNav active="home" onNavigate={onNavigate}/></main>
}

type SettingsPage='overview'|'general'|'playback'|'notifications'|'about'|'support'
export function VipSettings({onBack,onPresentation,autoPlay,setAutoPlay,registerBackHandler,onNavigate}:{onBack:()=>void;onPresentation:()=>void;autoPlay:boolean;setAutoPlay:(value:boolean)=>void;registerBackHandler:(handler:(()=>boolean)|null)=>void;onNavigate:(route:VipRoute)=>void}) {
  const [page,setPage]=useState<SettingsPage>('overview')
  const [reduceMotion,setReduceMotion]=useState(()=>{try{return localStorage.getItem('miltvplus-reduce-motion')==='true'}catch{return false}})
  useEffect(()=>{registerBackHandler(()=>{if(page==='overview')return false;setPage('overview');return true});return ()=>registerBackHandler(null)},[page,registerBackHandler])
  useEffect(()=>{try{localStorage.setItem('miltvplus-reduce-motion',String(reduceMotion))}catch{/* storage disabled */}document.documentElement.classList.toggle('vip-reduced-motion',reduceMotion)},[reduceMotion])
  useEffect(()=>{
    const onBack=(event:KeyboardEvent)=>{if(page==='overview'||!['Escape','Backspace','BrowserBack','GoBack'].includes(event.key))return;event.preventDefault();event.stopImmediatePropagation();setPage('overview')}
    window.addEventListener('keydown',onBack,true);return ()=>window.removeEventListener('keydown',onBack,true)
  },[page])
  const rows:[SettingsPage,string,string,IconType][]=[['general','General','Apariencia y movimiento',SlidersHorizontal],['playback','Reproducción','Inicio automático y controles',MonitorPlay],['notifications','Notificaciones','Avisos dentro de la aplicación',Bell],['about','Acerca de MILTVPLUS','Identidad y versión',Info],['support','Soporte','Ayuda y contacto',CircleHelp]]
  const title=page==='overview'?'Ajustes':rows.find(row=>row[0]===page)?.[1]??'Ajustes'
  return <main className="xuper-screen"><VipAppBar caption="PERFIL · AJUSTES"/><div className="xuper-page-scroll">
    <VipPageHeader title={title} subtitle={page==='overview'?'Preferencias de la aplicación':undefined} icon={Settings} onBack={page==='overview'?onBack:()=>setPage('overview')}/>
    {page==='overview'?<section className="xuper-profile-menu xuper-settings-menu">
      {rows.map(([id,label,detail,Icon])=><button key={id} onClick={()=>setPage(id)}><span><Icon size={23}/></span><div><strong>{label}</strong><small>{detail}</small></div><ChevronRight size={22}/></button>)}
      <button onClick={onPresentation}><span><ShieldCheck size={23}/></span><div><strong>Presentación de marca</strong><small>Identidad MILTVPLUS</small></div><ChevronRight size={22}/></button>
    </section>:
    page==='general'?<section className="xuper-settings-panel"><h2>General</h2><label className="xuper-toggle-row"><span><strong>Reducir animaciones</strong><small>Reduce movimientos decorativos para equipos de menor rendimiento.</small></span><input type="checkbox" checked={reduceMotion} onChange={event=>setReduceMotion(event.target.checked)}/></label><p className="xuper-setting-note"><Sparkles size={18}/> Idioma de interfaz: Español (Argentina).</p></section>:
    page==='playback'?<section className="xuper-settings-panel"><h2>Reproducción</h2><label className="xuper-toggle-row"><span><strong>Reproducción automática</strong><small>Intenta comenzar la señal al abrir el reproductor.</small></span><input type="checkbox" checked={autoPlay} onChange={event=>setAutoPlay(event.target.checked)}/></label><p className="xuper-setting-note"><Volume2 size={18}/> El formato y la calidad dependen de la fuente de señal.</p></section>:
    page==='notifications'?<section className="xuper-settings-panel"><h2>Notificaciones</h2><p className="xuper-setting-note"><Bell size={20}/> Los avisos y errores se muestran dentro de la aplicación. Las notificaciones del sistema todavía no están conectadas.</p></section>:
    page==='support'?<section className="xuper-settings-panel"><h2>Soporte</h2><p className="xuper-setting-note"><CircleHelp size={20}/> El canal de soporte directo todavía no está configurado. No se muestra un contacto ficticio.</p></section>:
    <section className="xuper-settings-panel xuper-about"><VipBrand/><h2>MILTVPLUS</h2><p>Televisión en vivo, radios y música desde una interfaz para Android TV.</p><small>Versión web · Android TV / TV Box</small><button className="xuper-secondary-button" onClick={onPresentation}><Info size={17}/> Presentación de marca</button></section>}
  </div><VipBottomNav active="profile" onNavigate={onNavigate}/></main>
}

export function VipPresentation({onBack,onNavigate}:{onBack:()=>void;onNavigate:(route:VipRoute)=>void}) {
  return <main className="xuper-screen xuper-presentation"><VipAppBar caption="MILTVPLUS"/>
    <div className="xuper-presentation-content"><VipBrand/><h1>Tu entretenimiento<br/><em>a tu manera</em></h1><p>TV EN VIVO · RADIOS · MÚSICA</p><button className="xuper-primary-button" onClick={onBack}><Home size={18}/> Volver al inicio</button></div>
    <VipBottomNav active="profile" onNavigate={onNavigate}/>
  </main>
}
