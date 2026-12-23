import React from 'react';
import { NavTab } from '../types/tv';
import { OfflineIndicator } from './OfflineIndicator';
import { Sidebar } from './Sidebar';
import { TopUtilityBar } from './TopUtilityBar';
import type { DeviceProfile } from '../utils/deviceProfile';
import {
  findNextRemoteFocusableElement,
  getRemoteFocusableElements,
  getTopVisibleRemoteDialog,
  TV_FOCUSABLE_SELECTOR,
  type TVSpatialDirection,
} from '../utils/tvSpatialNavigation';

const handleMainRemoteKeyDown = (event: React.KeyboardEvent<HTMLElement>) => {
  if (!['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(event.key)) return;

  const target = event.target as HTMLElement;
  if (target.closest('input, textarea, select, [contenteditable="true"], [data-player-container]')) return;

  const main = event.currentTarget;
  const activeDialog = getTopVisibleRemoteDialog(main);
  const focusScope = activeDialog ?? main;
  const current = target.closest<HTMLElement>(TV_FOCUSABLE_SELECTOR)
    ?? (document.activeElement instanceof HTMLElement
      ? document.activeElement.closest<HTMLElement>(TV_FOCUSABLE_SELECTOR)
      : null);
  const active = current && (activeDialog ? activeDialog.contains(current) : main.contains(current))
    ? current
    : null;
  const next = findNextRemoteFocusableElement(focusScope, active, event.key as TVSpatialDirection);

  if (next) {
    event.preventDefault();
    next.focus();
    next.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    return;
  }

  if (!activeDialog && event.key === 'ArrowLeft') {
    const activeSidebarItem = document.querySelector<HTMLElement>(
      '[data-sidebar] button[aria-current="page"], nav[aria-label="Navegación móvil"] button[aria-current="page"]'
    );
    if (activeSidebarItem) {
      event.preventDefault();
      activeSidebarItem.focus();
    }
  }
};

// Global search is exposed in the top bar and the remote-friendly sidebar.
interface LayoutProps {
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  onOpenSearch: () => void;
  pageTitle?: string;
  remoteNavigationHints: boolean;
  deviceProfile: DeviceProfile;
  children: React.ReactNode;
}

export const Layout: React.FC<LayoutProps> = ({
  activeTab,
  onSelectTab,
  onOpenSearch,
  pageTitle,
  remoteNavigationHints,
  deviceProfile,
  children,
}) => {
  React.useEffect(() => {
    if (!deviceProfile.isTv && deviceProfile.kind !== 'android-tv-box') return;

    const mainViewport = document.querySelector<HTMLElement>('[data-main-viewport]');
    const firstMainControl = mainViewport ? getRemoteFocusableElements(mainViewport)[0] : null;
    firstMainControl?.focus();
  }, [activeTab, deviceProfile.isTv, deviceProfile.kind]);

  return (
    <div className="miltvplus-design-v5 miltv-bg flex min-h-screen w-full text-[var(--text-primary)]" data-device-kind={deviceProfile.kind} data-active-tab={activeTab} data-performance-mode={deviceProfile.performanceMode}>
      <Sidebar activeTab={activeTab} onSelectTab={onSelectTab} onOpenSearch={onOpenSearch} />

      <div className="flex min-w-0 flex-1 flex-col">
        <TopUtilityBar
          pageTitle={pageTitle}
          onOpenSearch={onOpenSearch}
        />

        {remoteNavigationHints && (
          <div
            role="status"
            className="mx-4 mt-2 rounded-xl border border-[var(--border-neon)]/60 bg-[var(--bg-panel)]/95 px-4 py-2 text-[10px] leading-relaxed text-[var(--text-secondary)] sm:mx-7"
          >
            <span className="font-bold text-[var(--accent-cyan)]">CONTROL REMOTO:</span>
            {' '}Flechas para mover el foco · Enter para seleccionar · En TV en Vivo, CH+ / CH− o Page Up / Page Down para cambiar de canal.
          </div>
        )}

        <main
          data-main-viewport
          tabIndex={-1}
          onKeyDown={handleMainRemoteKeyDown}
          className="mx-auto w-full max-w-[1600px] flex-1 px-4 pt-3 sm:px-7 lg:px-9"
        >
          {children}
        </main>
      </div>

      <OfflineIndicator />
    </div>
  );
};
