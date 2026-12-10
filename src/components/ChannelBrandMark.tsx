import React from 'react';
import { Channel } from '../types/tv';

interface ChannelBrandMarkProps {
  channel: Channel;
  failedLogo?: boolean;
  onImageError?: () => void;
}

export const ChannelBrandMark: React.FC<ChannelBrandMarkProps> = React.memo(({
  channel,
  failedLogo,
  onImageError,
}) => {
  if (channel.logoUrl && !failedLogo) {
    return (
      <img
        src={channel.logoUrl}
        alt={channel.name}
        loading="lazy"
        decoding="async"
        referrerPolicy="no-referrer"
        onError={onImageError}
        className="max-h-11 max-w-[110px] object-contain drop-shadow-md"
      />
    );
  }

  switch (channel.id) {
    case 'featured-espn':
      return (
        <span className="font-display text-2xl font-black italic tracking-tighter text-white">
          <span className="text-red-500">ESPN</span>{' '}
          <span className="text-white">HD</span>
        </span>
      );
    case 'featured-tyc':
      return (
        <span className="font-display text-xl font-extrabold tracking-tight text-white">
          TyC <span className="font-bold text-slate-200">Sports</span>
        </span>
      );
    case 'featured-tnt':
      return (
        <div className="flex flex-col items-center leading-none">
          <span className="flex h-8 w-8 items-center justify-center rounded-full bg-fuchsia-600 font-display text-[11px] font-black text-white shadow-[0_0_12px_rgba(217,70,239,0.65)]">
            TNT
          </span>
          <span className="mt-1 text-[10px] font-bold tracking-wider text-slate-200">
            SPORTS
          </span>
        </div>
      );
    case 'featured-fox':
      return (
        <div className="flex flex-col items-center justify-center rounded-full border-2 border-white/75 bg-[#0a2351] px-3 py-1 shadow-md">
          <span className="font-display text-xs font-black tracking-wide text-white">FOX</span>
          <span className="text-[8px] font-bold tracking-widest text-sky-300">SPORTS</span>
        </div>
      );
    case 'featured-directv':
      return (
        <div className="flex flex-col items-center leading-tight">
          <span className="font-display text-xs font-black tracking-wider text-sky-400">
            DIRECTV
          </span>
          <span className="text-xs font-semibold text-white">sports</span>
        </div>
      );
    case 'featured-telefe':
      return (
        <div className="flex items-center gap-1.5" aria-hidden="true">
          <span className="h-5 w-5 rounded-full bg-gradient-to-br from-sky-400 to-blue-600 shadow-md" />
          <span className="h-5 w-5 rounded-full bg-gradient-to-br from-emerald-400 to-green-600 shadow-md" />
          <span className="h-5 w-5 rounded-full bg-gradient-to-br from-rose-400 to-red-600 shadow-md" />
        </div>
      );
    case 'featured-eltrece':
      return (
        <svg viewBox="0 0 60 60" className="h-10 w-10 drop-shadow-md" aria-hidden="true">
          <polygon points="30,6 37,20 52,14 42,27 56,34 40,38 46,52 32,43 22,54 22,38 8,36 20,27 10,14 25,19" fill="#fbbf24" />
          <circle cx="30" cy="30" r="10" fill="#ef4444" />
          <circle cx="30" cy="30" r="6" fill="#38bdf8" />
        </svg>
      );
    case 'featured-c5n':
      return (
        <span className="font-display text-2xl font-black italic tracking-tight text-red-500 drop-shadow">
          C5N
        </span>
      );
    case 'featured-tn':
      return (
        <span className="font-display text-2xl font-black italic tracking-tight">
          <span className="text-sky-400">T</span>
          <span className="text-red-500">N</span>
        </span>
      );
    case 'featured-disney':
      return (
        <div className="flex flex-col items-center leading-none">
          <span className="font-display text-lg font-extrabold italic text-white drop-shadow-[0_0_8px_rgba(56,189,248,0.6)]">
            Disney
          </span>
          <span className="text-[9px] font-bold tracking-[0.22em] text-sky-300">CHANNEL</span>
        </div>
      );
    default:
      return (
        <span className="truncate max-w-full font-display text-base font-extrabold tracking-tight text-[var(--accent-cyan)]">
          {channel.logoText || channel.name.slice(0, 10)}
        </span>
      );
  }
});
