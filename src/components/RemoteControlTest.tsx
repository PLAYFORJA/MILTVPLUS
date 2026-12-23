import React, { useCallback, useMemo, useRef, useState } from 'react';
import {
  appendRemoteInputEvent,
  createRemoteInputEvent,
  summarizeRemoteInputEvents,
  type RemoteInputCategory,
  type RemoteInputEvent,
} from '../utils/remoteControlDiagnostics';

const METRICS: { category: RemoteInputCategory; label: string }[] = [
  { category: 'direction', label: 'Flechas' },
  { category: 'confirm', label: 'Aceptar / OK' },
  { category: 'back', label: 'Atrás' },
  { category: 'channel', label: 'Canal + / −' },
  { category: 'media', label: 'Multimedia' },
  { category: 'volume', label: 'Volumen' },
  { category: 'other', label: 'Otras teclas' },
];

export const RemoteControlTest: React.FC = () => {
  const [running, setRunning] = useState(false);
  const [events, setEvents] = useState<RemoteInputEvent[]>([]);
  const testAreaRef = useRef<HTMLDivElement | null>(null);
  const summary = useMemo(() => summarizeRemoteInputEvents(events), [events]);

  const startTest = useCallback(() => {
    setEvents([]);
    setRunning(true);
    testAreaRef.current?.focus();
  }, []);

  const handleKeyDown = useCallback((event: React.KeyboardEvent<HTMLDivElement>) => {
    if (!running) return;
    const captured = createRemoteInputEvent({
      key: event.key,
      code: event.code,
      keyCode: event.nativeEvent.keyCode,
      repeat: event.repeat,
    });
    event.preventDefault();
    event.stopPropagation();
    setEvents((current) => appendRemoteInputEvent(current, captured));
    if (captured.category === 'back') setRunning(false);
  }, [running]);

  const handleBlur = useCallback((event: React.FocusEvent<HTMLDivElement>) => {
    if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setRunning(false);
  }, []);

  return (
    <section className="miltv-card space-y-4 rounded-2xl border border-[var(--border-neon)]/45 p-4" data-remote-control-test>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-bold text-[var(--text-primary)]">Prueba del mando y teclado</h2>
          <p className="mt-1 text-[11px] text-[var(--text-secondary)]">Comprobá qué entradas recibe MILTVPLUS en este dispositivo.</p>
        </div>
        <span className={running ? 'rounded-full bg-emerald-500/15 px-3 py-1 text-[10px] font-bold text-emerald-300' : 'rounded-full bg-white/10 px-3 py-1 text-[10px] font-bold text-[var(--text-secondary)]'}>
          {running ? 'PRUEBA ACTIVA' : 'EN ESPERA'}
        </span>
      </div>

      <div
        ref={testAreaRef}
        tabIndex={0}
        role="group"
        aria-label="Área activa para probar el control remoto"
        aria-describedby="remote-control-test-help"
        onKeyDown={handleKeyDown}
        onBlur={handleBlur}
        className={running
          ? 'tv-focus min-h-28 rounded-2xl border border-dashed border-[var(--accent-cyan)] bg-[var(--premium-gold-soft)] p-5 outline-none transition-colors'
          : 'tv-focus min-h-28 rounded-2xl border border-dashed border-[var(--border-subtle)] bg-black/20 p-5 outline-none transition-colors'}
      >
        <p className="text-base font-bold text-[var(--text-primary)]">
          {running ? 'Recibiendo entradas…' : 'Iniciá la prueba y enfocá esta zona'}
        </p>
        <p id="remote-control-test-help" className="mt-2 text-xs leading-relaxed text-[var(--text-secondary)]">
          {running
            ? 'Pulsá las cuatro flechas, OK / Enter, Atrás / Escape, CH+ / CH− y controles multimedia o de volumen. Atrás también finaliza la prueba.'
            : 'Seleccioná “Iniciar prueba”. El foco pasará a esta zona y las teclas recibidas quedarán registradas.'}
        </p>
        {running && <p className="mt-3 text-[10px] font-semibold text-[var(--accent-cyan)]">La prueba captura las teclas en esta zona para que no cambien de pantalla.</p>}
      </div>

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={startTest}
          className="tv-focus rounded-xl bg-[var(--accent)] px-4 py-2.5 text-xs font-bold text-black"
        >
          {running ? 'Reiniciar prueba' : 'Iniciar prueba'}
        </button>
        <button
          type="button"
          disabled={running || events.length === 0}
          onClick={() => setEvents([])}
          className="tv-focus rounded-xl border border-[var(--border-subtle)] px-4 py-2.5 text-xs font-semibold text-[var(--text-primary)] disabled:opacity-40"
        >
          Limpiar registro
        </button>
      </div>

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {METRICS.map((metric) => (
          <div key={metric.category} className="rounded-xl border border-[var(--border-subtle)] bg-black/20 px-3 py-2">
            <p className="text-[10px] text-[var(--text-secondary)]">{metric.label}</p>
            <p className="mt-1 text-lg font-bold tabular-nums text-[var(--text-primary)]">{summary[metric.category]}</p>
          </div>
        ))}
      </div>

      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-bold text-[var(--text-primary)]">Últimas entradas recibidas</h3>
          <span className="text-[10px] text-[var(--text-secondary)]">{events.length} de 12</span>
        </div>
        {events.length === 0 ? (
          <p className="rounded-xl border border-[var(--border-subtle)] p-3 text-xs text-[var(--text-secondary)]">Todavía no se registraron teclas.</p>
        ) : (
          <ol className="space-y-1">
            {[...events].reverse().map((item, index) => (
              <li key={item.capturedAt + '-' + index} className="flex items-center justify-between gap-3 rounded-lg bg-black/20 px-3 py-2">
                <span className="text-xs text-[var(--text-primary)]">{item.label}{item.repeat ? ' · repetición' : ''}{item.keyCode !== null ? ` · código ${item.keyCode}` : ''}</span>
                <span className="text-[10px] text-[var(--text-secondary)]">{METRICS.find((metric) => metric.category === item.category)?.label || 'Otra tecla'}</span>
              </li>
            ))}
          </ol>
        )}
      </div>

      <p className="text-[10px] leading-relaxed text-[var(--text-secondary)]">
        El navegador no distingue si una tecla llegó desde el mando físico o desde un teclado. Para validar el mando real, realizá esta prueba usando el control de tu Android TV / TV Box. Algunos televisores procesan el volumen a nivel del sistema y pueden no enviarlo al navegador. El registro se mantiene solo en memoria durante esta pantalla.
      </p>
    </section>
  );
};
