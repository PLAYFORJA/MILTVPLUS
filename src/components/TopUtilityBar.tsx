import React, { useEffect, useState } from 'react';
import { PWAInstallButton } from './PWAInstallButton';

interface TopUtilityBarProps {
  pageTitle?: string;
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
  pageTitle,
}) => {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 15000);
    return () => window.clearInterval(timer);
  }, []);

  const { time, dateStr } = formatDateSpanish(now);

  return (
    <header className="flex items-center justify-between gap-4 px-5 pt-4 pb-2 sm:px-7">
      <div className="flex items-center gap-3 md:hidden">
        <span className="font-display text-lg font-extrabold italic tracking-tight text-white">
          MILTV<span style={{ color: 'var(--accent-cyan)' }}>PLUS</span>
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

      </div>
    </header>
  );
};
