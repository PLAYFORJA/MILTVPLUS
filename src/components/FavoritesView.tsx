import React from 'react';
import { Film, Play, Radio, Star, Trash2, Tv } from 'lucide-react';
import { Channel } from '../types/tv';
import { getCanonicalChannelCountryName } from '../utils/channelFilters';
import { isCineFavoriteChannel } from '../utils/favoriteNavigation';

interface FavoritesViewProps {
  channels: Channel[];
  onPlayChannel: (channel: Channel) => void;
  onOpenCineFavorite: (channel: Channel) => void;
  onRemoveFavorite: (channel: Channel) => void;
  onExploreTv: () => void;
  groupByCountry?: boolean;
}

export const FavoritesView: React.FC<FavoritesViewProps> = ({
  channels,
  onPlayChannel,
  onOpenCineFavorite,
  onRemoveFavorite,
  onExploreTv,
  groupByCountry = false,
}) => {
  const publicFavorites = channels.filter((ch) => !ch.isAdult);
  const favoriteGroups = groupByCountry
    ? Array.from(publicFavorites.reduce((groups, channel) => {
        const country = getCanonicalChannelCountryName(channel);
        const current = groups.get(country) || [];
        current.push(channel);
        groups.set(country, current);
        return groups;
      }, new Map<string, Channel[]>()).entries()).sort(([left], [right]) => left.localeCompare(right, 'es'))
    : [['', publicFavorites] as [string, Channel[]]];

  return (
    <div className="space-y-6 pb-20 md:pb-6">
      <div className="favorites-hero miltv-panel flex items-center justify-between gap-4 rounded-[22px] p-5">
        <div className="flex items-center gap-3">
          <Star className="h-6 w-6 fill-[var(--accent-bright)] text-[var(--accent-cyan)]" />
          <div>
            <h1 className="font-display text-xl font-bold text-[var(--text-primary)]">
              Tus Favoritos
            </h1>
            <p className="text-xs text-[var(--text-secondary)]">
              Canales de TV en Vivo, emisoras de radio y títulos de Modo Cine guardados en este dispositivo.
            </p>
          </div>
        </div>
      </div>

      {publicFavorites.length === 0 ? (
        <div className="miltv-panel flex flex-col items-center justify-center rounded-2xl p-12 text-center">
          <Star className="mb-3 h-9 w-9 text-[var(--accent-cyan)]" />
          <p className="font-display text-lg font-bold text-white">
            Tu lista de favoritos está vacía
          </p>
          <p className="mt-1 text-xs text-[var(--text-secondary)]">
            Pulsa la estrella en cualquier canal de TV en Vivo, emisora de radio o título de Modo Cine para guardarlo aquí.
          </p>
          <button
            type="button"
            onClick={onExploreTv}
            className="tv-focus mt-5 rounded-xl miltv-active-btn px-5 py-2.5 text-xs font-semibold text-white"
          >
            Explorar TV en Vivo
          </button>
        </div>
      ) : (
        <div className="space-y-6">
          {favoriteGroups.map(([country, groupedFavorites]) => (
            <section key={country || 'all-favorites'} className="space-y-3">
              {groupByCountry && (
                <h2 className="font-display text-sm font-bold uppercase tracking-wide text-[var(--accent-cyan)]">
                  {country}
                </h2>
              )}
              <div className="favorite-rail" role="region" aria-label="Canales y títulos favoritos">
          {groupedFavorites.map((ch) => {
            const isCine = isCineFavoriteChannel(ch);
            const isRadio = ch.group.toLowerCase().includes('radio');
            return (
              <div
                key={ch.id}
                className="favorite-card miltv-card flex items-center justify-between gap-3 rounded-[18px] p-4"
              >
                <div className="flex min-w-0 flex-1 items-center gap-3">
                  {ch.logoUrl ? (
                    <img
                      src={ch.logoUrl}
                      alt={ch.name}
                      referrerPolicy="no-referrer"
                      className="h-14 w-11 shrink-0 rounded-lg border border-white/15 object-cover"
                    />
                  ) : (
                    <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-[var(--border-neon)]/20 bg-[var(--bg-card)] text-[var(--accent-cyan)]">
                      {isCine ? <Film className="h-5 w-5" /> : isRadio ? <Radio className="h-5 w-5" /> : <Tv className="h-5 w-5" />}
                    </div>
                  )}

                  <div className="min-w-0 flex-1">
                    <span className="inline-block rounded bg-white/10 px-1.5 py-0.5 text-[10px] font-semibold text-[var(--accent-cyan)]">
                      {isCine ? 'Modo Cine' : isRadio ? 'Radio en Vivo' : 'TV en Vivo'}
                    </span>
                    <p className="mt-1 truncate font-display text-sm font-bold text-[var(--text-primary)]">
                      {ch.name}
                    </p>
                    <p className="truncate text-xs text-[var(--text-secondary)]">
                      {ch.group} {ch.country ? `· ${ch.country}` : ''}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => isCine ? onOpenCineFavorite(ch) : onPlayChannel(ch)}
                    aria-label={isCine ? `Abrir ficha de ${ch.name}` : `${isRadio ? 'Escuchar' : 'Ver'} ${ch.name}`}
                    className="tv-focus inline-flex items-center gap-1.5 rounded-xl miltv-active-btn px-3.5 py-2 text-xs font-semibold text-white"
                  >
                    {isCine ? <Film className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5 fill-white" />}
                    <span>{isCine ? 'Abrir ficha' : isRadio ? 'Escuchar' : 'Ver'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onRemoveFavorite(ch)}
                    aria-label={`Quitar ${ch.name} de favoritos`}
                    className="tv-focus rounded-xl border border-[var(--border-subtle)] p-2 text-slate-400 hover:border-red-400 hover:text-red-400"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            );
          })}
              </div>
            </section>
          ))}
        </div>
      )}
    </div>
  );
};
