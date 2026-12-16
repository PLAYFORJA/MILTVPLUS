import React, { useRef } from 'react';
import { AudioLines, Film, Home, Settings, Star, Tv } from 'lucide-react';
import { NavTab } from '../types/tv';
import { BrandLogo } from './BrandLogo';
import { getRemoteFocusableElements } from '../utils/tvSpatialNavigation';

interface SidebarProps {
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
}

const MENU_ITEMS: { id: NavTab; label: string; icon: React.ComponentType<{ className?: string }>; description: string }[] = [
  { id: 'inicio', label: 'Inicio', icon: Home, description: 'Tu espacio principal' },
  { id: 'tv', label: 'TV en Vivo', icon: Tv, description: 'Canales en directo' },
  { id: 'radios', label: 'Radios', icon: AudioLines, description: 'Emisoras de radio' },
  { id: 'cine', label: 'Modo Cine', icon: Film, description: 'Experiencia cinematográfica' },
  { id: 'favoritos', label: 'Favoritos', icon: Star, description: 'Tu selección personal' },
  { id: 'config', label: 'Configuración', icon: Settings, description: 'Personaliza MILTVPLUS' },
];

export const Sidebar: React.FC<SidebarProps> = ({ activeTab, onSelectTab }) => {
  const btnRefs = useRef<(HTMLButtonElement | null)[]>([]);

  const handleKeyDown = (index: number, e: React.KeyboardEvent<HTMLButtonElement>) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      btnRefs.current[(index + 1) % MENU_ITEMS.length]?.focus();
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      btnRefs.current[(index - 1 + MENU_ITEMS.length) % MENU_ITEMS.length]?.focus();
    } else if (e.key === 'ArrowRight') {
      const mainViewport = document.querySelector<HTMLElement>('[data-main-viewport]');
      if (!mainViewport) return;

      e.preventDefault();
      const firstMainControl = getRemoteFocusableElements(mainViewport)[0];
      if (firstMainControl) {
        firstMainControl.focus();
        firstMainControl.scrollIntoView({ block: 'nearest', inline: 'nearest' });
      } else {
        mainViewport.focus();
      }
    }
  };

  return (
    <>
      <aside
        data-sidebar
        aria-label="Menú principal"
        className="hidden md:flex md:w-60 lg:w-64 shrink-0 flex-col justify-between border-r border-[var(--border-subtle)] bg-[var(--bg-panel-solid)]/95 px-4 py-5 transition-colors"
      >
        <div>
          <div className="mb-9 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] px-3 py-4 shadow-[0_12px_36px_rgba(0,0,0,0.16)]">
            <button
              type="button"
              onClick={() => onSelectTab('inicio')}
              className="tv-focus mx-auto block rounded-xl p-1"
              aria-label="MILTVPLUS Inicio"
            >
              <BrandLogo />
            </button>
            <div className="mt-3 flex items-center justify-center gap-2">
              <span className="h-1.5 w-1.5 rounded-full bg-[var(--accent-cyan)] shadow-[0_0_10px_var(--accent-cyan)]" />
              <span className="text-[9px] font-bold uppercase tracking-[0.24em] text-[var(--text-secondary)]">Entretenimiento a tu manera</span>
            </div>
          </div>

          <div className="mb-3 flex items-center justify-between px-3">
            <span className="text-[10px] font-extrabold uppercase tracking-[0.2em] text-[var(--text-secondary)]/75">Explorar</span>
            <span className="rounded-md border border-[var(--border-subtle)] px-1.5 py-0.5 text-[9px] font-bold tabular-nums text-[var(--text-secondary)]">01 / 06</span>
          </div>

          <nav className="space-y-1.5" aria-label="Secciones principales">
            {MENU_ITEMS.map((item, index) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  ref={(el) => {
                    btnRefs.current[index] = el;
                  }}
                  type="button"
                  aria-current={isActive ? 'page' : undefined}
                  aria-label={item.label}
                  title={item.description}
                  onClick={() => onSelectTab(item.id)}
                  onKeyDown={(e) => handleKeyDown(index, e)}
                  className={`tv-focus group relative flex w-full items-center gap-3.5 overflow-hidden rounded-xl border px-3.5 py-3 text-left transition-all duration-200 ${
                    isActive
                      ? 'border-[var(--border-neon)] bg-gradient-to-r from-[var(--accent)]/25 via-[var(--accent-bright)]/10 to-transparent text-[var(--text-primary)] shadow-[inset_0_0_22px_rgba(0,163,255,0.08)]'
                      : 'border-transparent text-[var(--text-secondary)] hover:border-[var(--border-subtle)] hover:bg-white/[0.035] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {isActive && <span className="absolute inset-y-2 left-0 w-[3px] rounded-full bg-[var(--accent-cyan)] shadow-[0_0_12px_var(--accent-cyan)]" />}
                  <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg transition-colors ${
                    isActive ? 'bg-[var(--accent)] text-white shadow-md' : 'bg-white/[0.045] text-[var(--text-secondary)] group-hover:bg-white/[0.08]'
                  }`}>
                    <Icon className="h-[18px] w-[18px]" aria-hidden="true" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[13px] font-bold tracking-[0.01em]">{item.label}</span>
                    <span className={`mt-0.5 block truncate text-[10px] font-medium ${
                      isActive ? 'text-[var(--text-secondary)]' : 'text-[var(--text-secondary)]/65'
                    }`}>{item.description}</span>
                  </span>
                  {isActive && <span className="mr-0.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--accent-cyan)] shadow-[0_0_8px_var(--accent-cyan)]" />}
                </button>
              );
            })}
          </nav>
        </div>

        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)]/70 px-3 py-3">
          <div className="flex items-center gap-2">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[var(--accent)]/15 text-[var(--accent-cyan)]">
              <Tv className="h-3.5 w-3.5" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <p className="text-[10px] font-bold text-[var(--text-primary)]">Control remoto</p>
              <p className="mt-0.5 text-[9px] text-[var(--text-secondary)]">Flechas para navegar · Enter para abrir</p>
            </div>
          </div>
        </div>
      </aside>

      <nav
        aria-label="Navegación móvil"
        className="fixed inset-x-0 bottom-0 z-40 flex md:hidden items-stretch gap-1 overflow-x-auto border-t border-[var(--border-subtle)] bg-[var(--bg-panel-solid)]/98 px-2 pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] shadow-[0_-12px_32px_rgba(0,0,0,0.24)]"
      >
        {MENU_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              aria-current={isActive ? 'page' : undefined}
              aria-label={item.label}
              onClick={() => onSelectTab(item.id)}
              className={`tv-focus relative flex min-w-[68px] flex-1 flex-col items-center justify-center gap-1 rounded-xl px-2 py-1.5 transition-colors ${
                isActive ? 'text-[var(--accent-cyan)]' : 'text-[var(--text-secondary)]'
              }`}
            >
              {isActive && <span className="absolute inset-x-3 top-0 h-0.5 rounded-full bg-[var(--accent-cyan)] shadow-[0_0_10px_var(--accent-cyan)]" />}
              <span className={`flex h-7 w-8 items-center justify-center rounded-lg ${
                isActive ? 'bg-[var(--accent)]/20' : ''
              }`}>
                <Icon className="h-[18px] w-[18px]" aria-hidden="true" />
              </span>
              <span className={`whitespace-nowrap text-[10px] font-bold ${
                isActive ? 'text-[var(--text-primary)]' : ''
              }`}>{item.label}</span>
            </button>
          );
        })}
      </nav>
    </>
  );
};
