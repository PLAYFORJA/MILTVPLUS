import React, { useEffect, useState } from 'react';
import { User } from 'lucide-react';
import { PWAInstallButton } from './PWAInstallButton';

interface TopUtilityBarProps {
  username: string;
  pageTitle?: string;
  onOpenAccount: () => void;
}

function formatDateSpanish(date: Date): { time: string; dateStr: string } {
  const time = date.toLocaleTimeString('es-ES', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
  const day = date.getDate();
  const months = [
    'Ene.',
    'Feb.',
    'Mar.',
    'Abr.',
    'May.',
    'Jun.',
    'Jul.',
    'Ago.',
    'Sep.',
    'Oct.',
    'Nov.',
    'Dic.',
  ];
  const month = months[date.getMonth()];
  const year = date.getFullYear();
  return { time, dateStr: `${day} ${month} ${year}.` };
}

export const TopUtilityBar: React.FC<TopUtilityBarProps> = ({
  username,
  pageTitle,
  onOpenAccount,
}) => {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 15000);
    return () => window.clearInterval(timer);
  }, []);

  const { time, dateStr } = formatDateSpanish(now);

  return (
    <header className="flex items-center justify-between gap-4 border-b border-[#d7b56d]/10 px-5 pt-4 pb-3 sm:px-7">
      <div className="flex items-center gap-3 md:hidden">
        <span className="font-display text-lg font-extrabold tracking-[-0.06em] text-white">
          MILTV<span style={{ color: '#d7b56d' }}>PLUS</span>
        </span>
      </div>

      {pageTitle && (
        <h1 className="hidden md:block font-display text-2xl font-bold tracking-tight text-[var(--text-primary)]">
          {pageTitle}
        </h1>
      )}

      <div className="ml-auto flex items-center gap-4">
        <PWAInstallButton />

        <div className="text-right leading-tight">
          <div className="font-mono text-base font-bold tabular-nums text-[var(--text-primary)] sm:text-lg">
            {time}
          </div>
          <div className="text-[11px] font-medium text-[var(--text-secondary)]">
            {dateStr}
          </div>
        </div>

        <button
          type="button"
          onClick={onOpenAccount}
          title={`Cuenta: ${username}`}
          aria-label={`Abrir perfil de ${username}`}
          className="tv-focus flex h-10 w-10 items-center justify-center rounded-full border border-[#d7b56d]/55 bg-gradient-to-br from-[#d7b56d]/20 to-[#17130d] text-[#e8cf98] shadow-[0_8px_24px_rgba(0,0,0,0.3)] transition hover:scale-105"
        >
          <User className="h-5 w-5" />
        </button>
      </div>
    </header>
  );
};
