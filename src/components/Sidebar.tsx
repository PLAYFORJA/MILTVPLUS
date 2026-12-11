import React, { useRef } from 'react';
import { AudioLines, CircleHelp, Film, Home, Settings, Star, Tv } from 'lucide-react';
import { NavTab } from '../types/tv';
import { BrandLogo } from './BrandLogo';

interface SidebarProps {
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  onOpenGuide: () => void;
}

const MENU_ITEMS: { id: NavTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'inicio', label: 'Inicio', icon: Home },
  { id: 'tv', label: 'TV en Vivo', icon: Tv },
  { id: 'cine', label: 'Modo Cine', icon: Film },
  { id: 'radios', label: 'Radios', icon: AudioLines },
  { id: 'favoritos', label: 'Favoritos', icon: Star },
  { id: 'config', label: 'Configuración', icon: Settings },
];

export const Sidebar: React.FC<SidebarProps> = ({ activeTab, onSelectTab, onOpenGuide }) => {
  const btnRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const helpRef = useRef<HTMLButtonElement | null>(null);

  const handleKeyDown = (index: number, e: React.KeyboardEvent<HTMLButtonElement>) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (index === MENU_ITEMS.length - 1) {
        helpRef.current?.focus();
      } else {
        btnRefs.current[index + 1]?.focus();
      }
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      const prev = (index - 1 + MENU_ITEMS.length) % MENU_ITEMS.length;
      btnRefs.current[prev]?.focus();
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      const mainFirst = document.querySelector<HTMLElement>(
        '[data-main-viewport] button, [data-main-viewport] input, [data-main-viewport] select'
      );
      mainFirst?.focus();
    }
  };

  return (
    <>
      {/* Fixed Left Sidebar (Desktop / Smart TV / Tablet) */}
      <aside
        data-sidebar
        aria-label="Menú principal"
        className="hidden md:flex md:w-56 lg:w-60 shrink-0 flex-col justify-between border-r border-[var(--border-subtle)] bg-[var(--bg-panel-solid)]/90 px-4 py-6 backdrop-blur-xl transition-colors"
      >
        <div>
          <button
            type="button"
            onClick={() => onSelectTab('inicio')}
            className="tv-focus mx-auto mb-8 block rounded-2xl p-2"
            aria-label="MILTVPLUS Inicio"
          >
            <BrandLogo />
          </button>

          <nav className="space-y-2.5" aria-label="Secciones principales">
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
                  data-guide={`nav-${item.id}`}
                  onClick={() => onSelectTab(item.id)}
                  onKeyDown={(e) => handleKeyDown(index, e)}
                  className={`tv-focus flex w-full items-center gap-3.5 rounded-xl px-4 py-3 text-left text-sm font-semibold transition-all duration-150 whitespace-nowrap ${
                    isActive
                      ? 'miltv-active-btn text-white'
                      : 'text-[var(--text-secondary)] hover:bg-white/5 hover:text-[var(--text-primary)]'
                  }`}
                >
                  <Icon className="h-5 w-5 shrink-0" />
                  <span className="truncate">{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        <div className="space-y-3 px-2 pt-6">
          <button
            ref={helpRef}
            type="button"
            onClick={onOpenGuide}
            onKeyDown={(event) => {
              if (event.key === 'ArrowUp') {
                event.preventDefault();
                btnRefs.current[MENU_ITEMS.length - 1]?.focus();
              } else if (event.key === 'ArrowDown') {
                event.preventDefault();
                btnRefs.current[0]?.focus();
              } else if (event.key === 'ArrowRight') {
                event.preventDefault();
                document.querySelector<HTMLElement>('[data-main-viewport] button, [data-main-viewport] input, [data-main-viewport] select')?.focus();
              }
            }}
            className="tv-focus flex w-full items-center gap-2 rounded-xl border border-[var(--border-neon)]/70 bg-[#071534]/70 px-3 py-2.5 text-left text-xs font-semibold text-white hover:bg-white/10"
          >
            <CircleHelp className="h-4 w-4 text-[var(--accent-cyan)]" />
            Ayuda y guía
          </button>
          <p className="text-[11px] text-[var(--text-secondary)]/70">Control remoto: Flechas + Enter</p>
        </div>
      </aside>

      {/* Mobile Bottom Navigation */}
      <nav
        aria-label="Navegación móvil"
        className="fixed inset-x-0 bottom-0 z-40 flex md:hidden items-center justify-around border-t border-[var(--border-neon)] bg-[var(--bg-panel-solid)]/95 px-2 py-2 backdrop-blur-xl"
      >
        {MENU_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              aria-current={isActive ? 'page' : undefined}
              data-guide={`nav-${item.id}`}
              onClick={() => onSelectTab(item.id)}
              className={`flex flex-col items-center gap-1 rounded-lg px-2.5 py-1.5 text-[11px] font-medium transition ${
                isActive ? 'miltv-active-btn text-white' : 'text-[var(--text-secondary)]'
              }`}
            >
              <Icon className="h-4 w-4" />
              <span className="whitespace-nowrap">{item.label}</span>
            </button>
          );
        })}
      </nav>
    </>
  );
};
