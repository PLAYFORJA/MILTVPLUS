import React, { useRef } from 'react';
import { AudioLines, Baby, Film, Home, Info, Music2, Search, Settings, Star, Trophy, Tv, UserRound } from 'lucide-react';
import { NavTab } from '../types/tv';
import { BrandLogo } from './BrandLogo';
import { getRemoteFocusableElements } from '../utils/tvSpatialNavigation';

interface SidebarProps { activeTab: NavTab; onSelectTab: (tab: NavTab) => void; onOpenSearch: () => void; }
const MENU_ITEMS: { id: NavTab | 'search'; label: string; mobileLabel: string; icon: React.ComponentType<{ className?: string }>; description: string; group: 'home' | 'explore' | 'library' }[] = [
  { id: 'search', label: 'Buscar', mobileLabel: 'Buscar', icon: Search, description: 'Buscar en TV, Cine y Radio', group: 'home' },
  { id: 'inicio', label: 'Inicio', mobileLabel: 'Inicio', icon: Home, description: 'Tu pantalla principal', group: 'home' },
  { id: 'tv', label: 'TV en Vivo', mobileLabel: 'En vivo', icon: Tv, description: 'Canales y señales', group: 'explore' },
  { id: 'cine', label: 'Modo Cine', mobileLabel: 'Cine', icon: Film, description: 'Películas y series', group: 'explore' },
  { id: 'deportes', label: 'Deportes', mobileLabel: 'Deportes', icon: Trophy, description: 'Señales deportivas', group: 'explore' },
  { id: 'infantil', label: 'Infantil', mobileLabel: 'Infantil', icon: Baby, description: 'Canales para toda la familia', group: 'explore' },
  { id: 'musica', label: 'Música', mobileLabel: 'Música', icon: Music2, description: 'Canales musicales', group: 'explore' },
  { id: 'radios', label: 'Radios', mobileLabel: 'Radio', icon: AudioLines, description: 'Emisoras en directo', group: 'explore' },
  { id: 'favoritos', label: 'Favoritos', mobileLabel: 'Guardados', icon: Star, description: 'Tu biblioteca local', group: 'library' },
  { id: 'cuenta', label: 'Cuenta', mobileLabel: 'Cuenta', icon: UserRound, description: 'Perfil, acceso y seguridad', group: 'library' },
  { id: 'informacion', label: 'Información', mobileLabel: 'Info', icon: Info, description: 'Acerca de, novedades, ayuda y contacto', group: 'library' },
  { id: 'config', label: 'Configuración', mobileLabel: 'Ajustes', icon: Settings, description: 'Preferencias y privacidad', group: 'library' },
];

export const Sidebar: React.FC<SidebarProps> = ({ activeTab, onSelectTab, onOpenSearch }) => {
  const btnRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const handleKeyDown = (index: number, e: React.KeyboardEvent<HTMLButtonElement>) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); btnRefs.current[(index + 1) % MENU_ITEMS.length]?.focus(); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); btnRefs.current[(index - 1 + MENU_ITEMS.length) % MENU_ITEMS.length]?.focus(); }
    else if (e.key === 'ArrowRight') {
      const mainViewport=document.querySelector<HTMLElement>('[data-main-viewport]');
      if (!mainViewport) return;
      e.preventDefault();
      const firstMainControl=getRemoteFocusableElements(mainViewport)[0];
      if (firstMainControl) { firstMainControl.focus(); firstMainControl.scrollIntoView({block:'nearest',inline:'nearest'}); }
      else mainViewport.focus();
    }
  };
  return (
    <>
      <aside data-sidebar aria-label="Menú principal" className="hidden w-[238px] shrink-0 flex-col justify-between border-r px-3 py-5 md:flex">
        <div>
          <div className="sidebar-brand mb-7 rounded-[22px] p-4">
            <button type="button" onClick={() => onSelectTab('inicio')} className="tv-focus mx-auto block rounded-xl p-1" aria-label="MILTVPLUS Inicio"><BrandLogo /></button>
            <p className="mt-3 text-center text-[9px] font-bold uppercase tracking-[.22em] text-slate-500">Tu televisión, a tu manera</p>
          </div>
          <nav className="space-y-1" aria-label="Secciones principales">
            {MENU_ITEMS.map((item,index) => {
              const Icon=item.icon, active=item.id!=='search' && activeTab===item.id, showGroup=index===0 || item.group!==MENU_ITEMS[index-1].group;
              return <React.Fragment key={item.id}>
                {showGroup && <p className={`sidebar-group-label ${index>0?'pt-6':'pt-1'}`}>{item.group==='home'?'INICIO':item.group==='explore'?'DESCUBRIR':'TU ESPACIO'}</p>}
                <button ref={element=>{btnRefs.current[index]=element;}} type="button" aria-current={active?'page':undefined} aria-label={item.label} title={item.description} onClick={()=>item.id==='search'?onOpenSearch():onSelectTab(item.id)} onKeyDown={e=>handleKeyDown(index,e)} className={`sidebar-nav-item tv-focus group relative flex min-h-[50px] w-full items-center gap-3 rounded-xl border px-2.5 py-2 text-left transition ${active?'is-active':''}`}>
                  <span className="sidebar-nav-icon flex h-10 w-10 shrink-0 items-center justify-center rounded-xl"><Icon className="h-[19px] w-[19px]" aria-hidden="true" /></span>
                  <span className="min-w-0 flex-1"><span className="block truncate text-[13px] font-extrabold">{item.label}</span><span className="mt-0.5 block truncate text-[10px] text-slate-500">{item.description}</span></span>
                  {active && <span className="sidebar-active-dot h-1.5 w-1.5 shrink-0 rounded-full" />}
                </button>
              </React.Fragment>;
            })}
          </nav>
        </div>
        <div className="sidebar-footer rounded-xl p-3"><div className="flex items-center gap-2.5"><span className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#4ce0ca]/10 text-[#8deee0]"><Tv className="h-4 w-4" /></span><div className="min-w-0"><p className="text-[10px] font-extrabold text-slate-200">Experiencia para TV</p><p className="mt-0.5 text-[9px] text-slate-500">Flechas para moverte · Enter para abrir</p></div></div></div>
      </aside>
      <nav aria-label="Navegación móvil" className="mobile-navigation fixed inset-x-0 bottom-0 z-40 flex items-stretch gap-1 overflow-x-auto px-2 pt-2 pb-[max(.5rem,env(safe-area-inset-bottom))] md:hidden">
        {MENU_ITEMS.map(item=>{const Icon=item.icon,active=item.id!=='search' && activeTab===item.id;return <button key={item.id} type="button" aria-current={active?'page':undefined} aria-label={item.label} onClick={()=>item.id==='search'?onOpenSearch():onSelectTab(item.id)} className={`tv-focus relative flex min-w-[54px] flex-1 flex-col items-center justify-center gap-1 rounded-xl px-1.5 py-1.5 transition ${active?'is-active':''}`}><Icon className="h-[18px] w-[18px]" aria-hidden="true" /><span className="whitespace-nowrap text-[9px] font-bold">{item.mobileLabel}</span></button>;})}
      </nav>
    </>
  );
};
