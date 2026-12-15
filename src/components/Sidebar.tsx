import React, { useRef } from 'react';
import { AudioLines, Film, Home, Settings, Star, Tv } from 'lucide-react';
import { NavTab } from '../types/tv';
import { BrandLogo } from './BrandLogo';

interface SidebarProps {
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
}

const MENU_ITEMS: { id: NavTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'inicio', label: 'Inicio', icon: Home },
  { id: 'tv', label: 'TV en Vivo', icon: Tv },
  { id: 'radios', label: 'Radios', icon: AudioLines },
  { id: 'cine', label: 'Modo Cine', icon: Film },
  { id: 'favoritos', label: 'Favoritos', icon: Star },
  { id: 'config', label: 'Configuración', icon: Settings },
];

export const Sidebar: React.FC<SidebarProps> = ({ activeTab, onSelectTab }) => {
  const btnRefs = useRef<(HTMLButtonElement | null)[]>([]);

  const handleKeyDown = (index: number, e: React.KeyboardEvent<HTMLButtonElement>) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      btnRefs.current[(index + 1) % MENU_ITEMS.length]?.focus();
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
        className="hidden md:flex md:w-56 lg:w-60 shrink-0 flex-col justify-between border-r border-[#d7b56d]/20 bg-[#0b0e13]/95 px-4 py-6 shadow-[18px_0_48px_rgba(0,0,0,0.22)] transition-colors"
      >
        <div>
          <button
            type="button"
            onClick={() => onSelectTab('inicio')}
            className="tv-focus mx-auto mb-8 block rounded-[22px] border border-[#d7b56d]/20 bg-gradient-to-br from-white/[0.07] to-white/[0.015] p-3 shadow-[0_16px_38px_rgba(0,0,0,0.28)]"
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
                  onClick={() => onSelectTab(item.id)}
                  onKeyDown={(e) => handleKeyDown(index, e)}
                  className={`tv-focus flex w-full items-center gap-3.5 rounded-xl px-4 py-3 text-left text-sm font-semibold transition-all duration-150 whitespace-nowrap ${
                    isActive
                      ? 'miltv-active-btn text-white'
                      : 'border border-transparent text-[#aaa394] hover:border-white/[0.08] hover:bg-white/[0.045] hover:text-[#f5ead2]'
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
          <div className="rounded-xl border border-[#d7b56d]/20 bg-gradient-to-r from-[#d7b56d]/[0.10] to-transparent px-3 py-2.5">
            <p className="text-[9px] font-extrabold uppercase tracking-[0.22em] text-[#e5ca91]">Experiencia premium</p>
            <p className="mt-1 text-[10px] text-[#a8a294]">Entretenimiento a tu manera</p>
          </div>
          <p className="text-[10px] text-[#918b80]">Control remoto: Flechas + Enter</p>
        </div>
      </aside>

      {/* Mobile Bottom Navigation */}
      <nav
        aria-label="Navegación móvil"
        className="fixed inset-x-0 bottom-0 z-40 flex md:hidden items-center justify-around border-t border-[#d7b56d]/25 bg-[#0c0f15]/[0.97] px-2 py-2 shadow-[0_-14px_38px_rgba(0,0,0,0.32)] backdrop-blur-xl"
      >
        {MENU_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              aria-current={isActive ? 'page' : undefined}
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
