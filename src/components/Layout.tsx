import React from 'react';
import { NavTab } from '../types/tv';
import { OfflineIndicator } from './OfflineIndicator';
import { Sidebar } from './Sidebar';
import { TopUtilityBar } from './TopUtilityBar';

interface LayoutProps {
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  username: string;
  pageTitle?: string;
  onOpenAccount: () => void;
  children: React.ReactNode;
}

export const Layout: React.FC<LayoutProps> = ({
  activeTab,
  onSelectTab,
  username,
  pageTitle,
  onOpenAccount,
  children,
}) => {
  return (
    <div className="miltv-bg flex min-h-screen w-full text-[var(--text-primary)]">
      <Sidebar activeTab={activeTab} onSelectTab={onSelectTab} />

      <div className="flex min-w-0 flex-1 flex-col">
        <TopUtilityBar
          username={username}
          pageTitle={pageTitle}
          onOpenAccount={onOpenAccount}
        />

        <main
          data-main-viewport
          className="mx-auto w-full max-w-[1360px] flex-1 px-4 pt-2 sm:px-7"
        >
          {children}
        </main>
      </div>

      <OfflineIndicator />
    </div>
  );
};
