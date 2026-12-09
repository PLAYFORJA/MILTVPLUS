import React, { useMemo, useState } from 'react';
import { Play } from 'lucide-react';
import { SportDiscipline, SportEvent } from '../types/tv';

interface SportsSectionProps {
  events: SportEvent[];
  activeChannelId: string | null;
  onWatchChannel: (channelId: string) => void;
}

const DISCIPLINES: SportDiscipline[] = [
  'Todos',
  'Fútbol',
  'Baloncesto',
  'Motor',
  'Tenis',
  'Combate',
];

export const SportsSection: React.FC<SportsSectionProps> = ({
  events,
  activeChannelId,
  onWatchChannel,
}) => {
  const [selectedDiscipline, setSelectedDiscipline] = useState<SportDiscipline>('Todos');

  const filteredEvents = useMemo(() => {
    if (selectedDiscipline === 'Todos') return events;
    return events.filter((evt) => evt.discipline === selectedDiscipline);
  }, [events, selectedDiscipline]);

  const featuredEvent = events[0];

  return (
    <div className="space-y-8">
      {/* Featured Sports Broadcast Banner */}
      {featuredEvent && (
        <div className="relative overflow-hidden rounded-xl border border-slate-800 bg-[#131822]">
          <div className="grid grid-cols-1 items-stretch lg:grid-cols-12">
            <div className="relative min-h-[240px] lg:col-span-7">
              <img
                src="/src/assets/images/hero_sports_stadium_1796848327618.jpg"
                alt={`${featuredEvent.homeTeam} contra ${featuredEvent.awayTeam}`}
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-r from-black/30 via-transparent to-[#131822]" />
            </div>

            <div className="flex flex-col justify-between gap-6 p-6 lg:col-span-5 lg:p-8">
              <div>
                <div className="flex items-center gap-2 text-xs text-slate-400">
                  <span className="inline-flex items-center gap-1.5 font-semibold text-white">
                    <span className="h-2 w-2 rounded-full bg-red-600" aria-hidden="true" />
                    <span>{featuredEvent.status}</span>
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{featuredEvent.competition}</span>
                </div>

                <h2 className="mt-3 font-display text-2xl font-bold tracking-tight text-white text-balance sm:text-3xl">
                  {featuredEvent.homeTeam} vs {featuredEvent.awayTeam}
                </h2>

                <div className="mt-4 flex items-baseline gap-4 font-mono tabular-nums">
                  <span className="text-3xl font-bold text-white">
                    {featuredEvent.scoreHome ?? 0} – {featuredEvent.scoreAway ?? 0}
                  </span>
                  <span className="text-sm font-medium text-blue-400">
                    {featuredEvent.timeLabel}
                  </span>
                </div>

                <p className="mt-3 text-xs text-slate-400">
                  {featuredEvent.venue} · {featuredEvent.channelName}
                </p>
              </div>

              <div>
                <button
                  type="button"
                  onClick={() => onWatchChannel(featuredEvent.channelId)}
                  className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-blue-500"
                >
                  <Play className="h-4 w-4 fill-white" />
                  <span>Ver transmisión en directo</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Discipline Filter Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 pb-4">
        <div>
          <h3 className="font-display text-xl font-semibold text-white">
            Agenda Deportiva en Directo
          </h3>
          <p className="text-xs text-slate-400">
            Selecciona un encuentro para sintonizar la señal oficial correspondiente.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1 rounded-lg bg-[#131822] p-1">
          {DISCIPLINES.map((discipline) => {
            const active = selectedDiscipline === discipline;
            return (
              <button
                key={discipline}
                type="button"
                onClick={() => setSelectedDiscipline(discipline)}
                className={`rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                  active
                    ? 'bg-blue-600 text-white'
                    : 'text-slate-400 hover:text-slate-100'
                }`}
              >
                {discipline}
              </button>
            );
          })}
        </div>
      </div>

      {/* Event Cards Grid */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
        {filteredEvents.map((evt) => {
          const isWatching = activeChannelId === evt.channelId;
          return (
            <div
              key={evt.id}
              className={`flex flex-col justify-between gap-4 rounded-xl border p-5 transition-colors ${
                isWatching
                  ? 'border-blue-500/70 bg-[#172030]'
                  : 'border-slate-800/80 bg-[#131822] hover:border-slate-700'
              }`}
            >
              <div>
                <div className="flex items-center justify-between gap-3 text-xs text-slate-400">
                  <span className="truncate">{evt.competition}</span>
                  <span
                    className={`shrink-0 font-mono tabular-nums font-semibold ${
                      evt.status === 'En vivo' ? 'text-red-400' : 'text-slate-300'
                    }`}
                  >
                    {evt.status === 'En vivo' ? `En vivo · ${evt.timeLabel}` : evt.timeLabel}
                  </span>
                </div>

                <div className="mt-4 space-y-2">
                  <div className="flex items-center justify-between gap-3">
                    <span className="font-display text-base font-semibold text-white">
                      {evt.homeTeam}
                    </span>
                    {typeof evt.scoreHome === 'number' && (
                      <span className="font-mono text-lg font-bold tabular-nums text-white">
                        {evt.scoreHome}
                      </span>
                    )}
                  </div>
                  <div className="flex items-center justify-between gap-3">
                    <span className="font-display text-base font-semibold text-white">
                      {evt.awayTeam}
                    </span>
                    {typeof evt.scoreAway === 'number' && (
                      <span className="font-mono text-lg font-bold tabular-nums text-white">
                        {evt.scoreAway}
                      </span>
                    )}
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between gap-3 border-t border-slate-800 pt-3">
                <span className="truncate text-xs text-slate-400">
                  {evt.channelName} · {evt.discipline}
                </span>
                <button
                  type="button"
                  onClick={() => onWatchChannel(evt.channelId)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-slate-800 px-3 py-1.5 text-xs font-medium text-white whitespace-nowrap shrink-0 transition-colors hover:bg-blue-600"
                >
                  <Play className="h-3.5 w-3.5" />
                  <span>{isWatching ? 'Sintonizado' : 'Ver ahora'}</span>
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
