import React from 'react';
import { NavTab } from '../types/tv';
import { OfflineIndicator } from './OfflineIndicator';
import { Sidebar } from './Sidebar';
import { TopUtilityBar } from './TopUtilityBar';
import type { DeviceProfile } from '../utils/deviceProfile';

const TV_FOCUSABLE_SELECTOR =
  'button:not([disabled]), a[href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

const handleMainRemoteKeyDown = (event: React.KeyboardEvent<HTMLElement>) => {
  if (!['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(event.key)) return;

  const target = event.target as HTMLElement;
  if (target.closest('input, textarea, select, [contenteditable="true"], [data-player-container]')) return;

  const main = event.currentTarget;
  const focusable = Array.from(main.querySelectorAll<HTMLElement>(TV_FOCUSABLE_SELECTOR))
    .filter((element) => element.getClientRects().length > 0 && !element.closest('[aria-hidden="true"]'));
  const current = target.closest<HTMLElement>(TV_FOCUSABLE_SELECTOR)
    ?? (document.activeElement instanceof HTMLElement ? document.activeElement : null);

  if (!current || !main.contains(current)) {
    const first = event.key === 'ArrowUp' || event.key === 'ArrowLeft'
      ? focusable[focusable.length - 1]
      : focusable[0];
    if (first) {
      event.preventDefault();
      first.focus();
    }
    return;
  }

  const currentRect = current.getBoundingClientRect();
  const currentX = currentRect.left + currentRect.width / 2;
  const currentY = currentRect.top + currentRect.height / 2;
  let best: HTMLElement | null = null;
  let bestScore = Number.POSITIVE_INFINITY;

  for (const candidate of focusable) {
    if (candidate === current) continue;
    const rect = candidate.getBoundingClientRect();
    const dx = rect.left + rect.width / 2 - currentX;
    const dy = rect.top + rect.height / 2 - currentY;
    let primary = 0;
    let secondary = 0;

    if (event.key === 'ArrowRight') {
      primary = dx;
      secondary = Math.abs(dy);
    } else if (event.key === 'ArrowLeft') {
      primary = -dx;
      secondary = Math.abs(dy);
    } else if (event.key === 'ArrowDown') {
      primary = dy;
      secondary = Math.abs(dx);
    } else {
      primary = -dy;
      secondary = Math.abs(dx);
    }

    if (primary <= 4) continue;
    const score = primary + secondary * 1.6;
    if (score < bestScore) {
      bestScore = score;
      best = candidate;
    }
  }

  if (best) {
    event.preventDefault();
    best.focus();
    best.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    return;
  }

  if (event.key === 'ArrowLeft') {
    const activeSidebarItem = document.querySelector<HTMLElement>(
      '[data-sidebar] button[aria-current="page"], nav[aria-label="Navegación móvil"] button[aria-current="page"]'
    );
    if (activeSidebarItem) {
      event.preventDefault();
      activeSidebarItem.focus();
    }
  }
};

interface LayoutProps {
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  username: string;
  pageTitle?: string;
  onOpenAccount: () => void;
  remoteNavigationHints: boolean;
  deviceProfile: DeviceProfile;
  onOpenGuide: () => void;
  children: React.ReactNode;
}

export const Layout: React.FC<LayoutProps> = ({
  activeTab,
  onSelectTab,
  username,
  pageTitle,
  onOpenAccount,
  remoteNavigationHints,
  deviceProfile,
  onOpenGuide,
  children,
}) => {
  React.useEffect(() => {
    if (!deviceProfile.isTv && deviceProfile.kind !== 'android-tv-box') return;

    const firstMainControl = document.querySelector<HTMLElement>(
      '[data-main-viewport] button:not([disabled]), [data-main-viewport] a[href], [data-main-viewport] input:not([disabled]), [data-main-viewport] [tabindex]:not([tabindex="-1"])'
    );
    firstMainControl?.focus();
  }, [activeTab, deviceProfile.isTv, deviceProfile.kind]);

  return (
    <div className="miltv-bg flex min-h-screen w-full text-[var(--text-primary)]" data-device-kind={deviceProfile.kind} data-performance-mode={deviceProfile.performanceMode}>
      <Sidebar activeTab={activeTab} onSelectTab={onSelectTab} onOpenGuide={onOpenGuide} />

      <div className="flex min-w-0 flex-1 flex-col">
        <TopUtilityBar
          username={username}
          pageTitle={pageTitle}
          onOpenAccount={onOpenAccount}
          onOpenGuide={onOpenGuide}
        />

        {remoteNavigationHints && (
          <div
            role="status"
            className="mx-4 mt-2 rounded-xl border border-[var(--border-neon)]/60 bg-[#071534]/90 px-4 py-2 text-[10px] leading-relaxed text-[var(--text-secondary)] sm:mx-7"
          >
            <span className="font-bold text-[var(--accent-cyan)]">CONTROL REMOTO:</span>
            {' '}Flechas para mover el foco · Enter para seleccionar · En TV en Vivo, CH+ / CH− o Page Up / Page Down para cambiar de canal.
          </div>
        )}

        <main
          data-main-viewport
          tabIndex={-1}
          onKeyDown={handleMainRemoteKeyDown}
          className="mx-auto w-full max-w-[1360px] flex-1 px-4 pt-2 sm:px-7"
        >
          {children}
        </main>
      </div>

      <OfflineIndicator />
    </div>
  );
};
