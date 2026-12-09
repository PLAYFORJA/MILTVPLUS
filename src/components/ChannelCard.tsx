import React from 'react';
import { Star, Trash2 } from 'lucide-react';
import { Channel } from '../types/tv';

interface ChannelCardProps {
  channel: Channel;
  isSelected: boolean;
  isFavorite: boolean;
  onSelect: (channel: Channel) => void;
  onToggleFavorite: (channelId: string) => void;
  onRemoveCustom?: (channelId: string) => void;
}

export const ChannelCard: React.FC<ChannelCardProps> = ({
  channel,
  isSelected,
  isFavorite,
  onSelect,
  onToggleFavorite,
  onRemoveCustom,
}) => {
  return (
    <div
      className={`group flex flex-col justify-between rounded-xl border p-4 transition-colors duration-150 ${
        isSelected
          ? 'border-blue-500 bg-[#172030]'
          : 'border-slate-800/80 bg-[#131822] hover:border-slate-700'
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <button
          type="button"
          onClick={() => onSelect(channel)}
          className="min-w-0 flex-1 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-500"
        >
          <p className="text-xs text-slate-400">
            <span className="font-mono tabular-nums text-slate-300">CH {channel.number}</span>
            <span aria-hidden="true"> · </span>
            <span>{channel.countryName}</span>
            <span aria-hidden="true"> · </span>
            <span>{channel.resolution}</span>
          </p>
          <h3 className="mt-1 truncate font-display text-base font-semibold text-white group-hover:text-blue-400">
            {channel.name}
          </h3>
        </button>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => onToggleFavorite(channel.id)}
            aria-label={isFavorite ? 'Quitar de favoritos' : 'Añadir a favoritos'}
            className={`rounded-lg p-1.5 transition-colors ${
              isFavorite
                ? 'text-amber-400 hover:bg-slate-800'
                : 'text-slate-500 hover:bg-slate-800 hover:text-slate-200'
            }`}
          >
            <Star className={`h-4 w-4 ${isFavorite ? 'fill-amber-400' : ''}`} />
          </button>

          {channel.isCustom && onRemoveCustom && (
            <button
              type="button"
              onClick={() => onRemoveCustom(channel.id)}
              aria-label={`Eliminar ${channel.name}`}
              className="rounded-lg p-1.5 text-slate-500 transition-colors hover:bg-slate-800 hover:text-red-400"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>

      <button
        type="button"
        onClick={() => onSelect(channel)}
        className="mt-3 w-full text-left focus-visible:outline-none"
      >
        <p className="truncate text-xs font-medium text-slate-200">
          {channel.currentProgram.title}
        </p>
        <div className="mt-1.5 flex items-center justify-between gap-2 text-xs text-slate-400">
          <span className="truncate">{channel.category}</span>
          <span className="font-mono tabular-nums shrink-0">
            {channel.currentProgram.startTime} – {channel.currentProgram.endTime}
          </span>
        </div>
        <div className="mt-2 h-1 w-full overflow-hidden rounded-full bg-slate-800">
          <div
            className={`h-full rounded-full ${isSelected ? 'bg-blue-500' : 'bg-slate-600'}`}
            style={{ width: `${channel.currentProgram.progressPercent}%` }}
          />
        </div>
      </button>
    </div>
  );
};
