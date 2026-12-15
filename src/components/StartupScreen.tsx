import React from 'react';
import {
  CheckCircle2,
  Cpu,
  Loader2,
  PanelsTopLeft,
  ShieldCheck,
  SlidersHorizontal,
} from 'lucide-react';

interface StartupScreenProps {
  progress: number;
  status: string;
  deviceLabel: string;
}

const STARTUP_STAGES = [
  { threshold: 18, label: 'Dispositivo', detail: 'Capacidades del equipo', Icon: Cpu },
  { threshold: 42, label: 'Preferencias', detail: 'Configuración local', Icon: SlidersHorizontal },
  { threshold: 88, label: 'Interfaz', detail: 'Pantallas y navegación', Icon: PanelsTopLeft },
];

export const StartupScreen: React.FC<StartupScreenProps> = ({ progress, status, deviceLabel }) => {
  const safeProgress = Math.max(0, Math.min(100, Math.round(progress)));
  const completed = safeProgress >= 100;

  return (
    <main className="miltv-bg relative isolate flex min-h-[100svh] items-center justify-center overflow-hidden px-4 py-8 text-[var(--text-primary)] sm:px-6">
      <div aria-hidden="true" className="pointer-events-none absolute -left-32 -top-32 h-80 w-80 rounded-full bg-[var(--accent-bright)] opacity-[0.08]" />
      <div aria-hidden="true" className="pointer-events-none absolute -bottom-40 -right-24 h-96 w-96 rounded-full bg-[var(--accent-cyan)] opacity-[0.07]" />

      <section
        className="miltv-panel relative w-full max-w-2xl overflow-hidden rounded-[2rem] p-6 shadow-[var(--glow-active)] sm:p-9"
        aria-live="polite"
        aria-busy={!completed}
      >
        <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[var(--accent-cyan)] to-transparent opacity-80" />

        <header className="mb-8 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-[var(--border-neon)] bg-[var(--bg-panel-solid)] shadow-[var(--glow-active)]">
              <span className="font-display text-[11px] font-black tracking-tight">M<span className="text-[var(--accent-cyan)]">+</span></span>
            </div>
            <div>
              <p className="font-display text-sm font-extrabold tracking-[0.12em]">MILTV<span className="text-[var(--accent-cyan)]">PLUS</span></p>
              <p className="mt-0.5 text-[9px] font-bold uppercase tracking-[0.24em] text-[var(--text-secondary)]">Experiencia de entretenimiento</p>
            </div>
          </div>
          <div className="rounded-full border border-[var(--border-subtle)] bg-[var(--bg-card)] px-3 py-1.5 text-[9px] font-bold uppercase tracking-[0.18em] text-[var(--accent-cyan)]">
            Acceso directo · Local
          </div>
        </header>

        <div className="mb-8 text-center sm:mb-9">
          <p className="mb-3 text-[10px] font-extrabold uppercase tracking-[0.32em] text-[var(--accent-cyan)]">Motor de arranque</p>
          <h1 className="font-display text-3xl font-extrabold tracking-tight sm:text-4xl">Preparando tu experiencia</h1>
          <p className="mx-auto mt-3 max-w-lg text-sm leading-6 text-[var(--text-secondary)]">
            Estamos verificando el dispositivo, recuperando tus preferencias guardadas y preparando la interfaz.
          </p>
        </div>

        <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-4 sm:p-5">
          <div className="mb-3 flex flex-wrap items-end justify-between gap-3">
            <div className="min-w-0">
              <p className="text-[9px] font-bold uppercase tracking-[0.2em] text-[var(--text-secondary)]">Estado del sistema</p>
              <p className="mt-1 text-sm font-semibold text-[var(--text-primary)]" role="status">{status}</p>
            </div>
            <strong className="font-mono text-3xl font-bold tabular-nums tracking-tight text-[var(--accent-cyan)]">{safeProgress}%</strong>
          </div>
          <div
            className="h-2.5 overflow-hidden rounded-full border border-[var(--border-subtle)] bg-black/30"
            role="progressbar"
            aria-label="Progreso real de inicio"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={safeProgress}
          >
            <div
              className="h-full rounded-full bg-gradient-to-r from-[var(--accent)] via-[var(--accent-bright)] to-[var(--accent-cyan)] shadow-[var(--glow-active)] transition-[width] duration-500 ease-out motion-reduce:transition-none"
              style={{ width: `${safeProgress}%` }}
            />
          </div>
          <div className="mt-3 flex items-center justify-between text-[9px] font-semibold uppercase tracking-[0.14em] text-[var(--text-secondary)]">
            <span>Inicialización</span>
            <span>{completed ? 'Completado' : 'En ejecución'}</span>
          </div>
        </div>

        <div className="mt-5 grid grid-cols-1 gap-2 sm:grid-cols-3">
          {STARTUP_STAGES.map(({ threshold, label, detail, Icon }, index) => {
            const stageComplete = safeProgress >= threshold;
            const previousThreshold = index === 0 ? 0 : STARTUP_STAGES[index - 1].threshold;
            const stageActive = !stageComplete && safeProgress >= previousThreshold;

            return (
              <div
                key={label}
                className={`rounded-2xl border p-3 transition-colors motion-reduce:transition-none ${stageComplete ? 'border-[var(--border-neon)] bg-[var(--bg-card)]' : 'border-[var(--border-subtle)] bg-[var(--bg-panel-solid)]/50'}`}
              >
                <div className="mb-2 flex items-center justify-between gap-2">
                  <Icon className={`h-4 w-4 ${stageComplete || stageActive ? 'text-[var(--accent-cyan)]' : 'text-[var(--text-secondary)]'}`} />
                  {stageComplete ? (
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" aria-label="Completado" />
                  ) : stageActive ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin text-[var(--accent-cyan)] motion-reduce:animate-none" aria-label="En curso" />
                  ) : (
                    <span className="h-1.5 w-1.5 rounded-full bg-[var(--text-secondary)] opacity-50" />
                  )}
                </div>
                <p className="text-xs font-bold text-[var(--text-primary)]">{label}</p>
                <p className="mt-1 text-[10px] leading-4 text-[var(--text-secondary)]">{detail}</p>
              </div>
            );
          })}
        </div>

        <footer className="mt-6 flex flex-col items-center justify-between gap-3 border-t border-[var(--border-subtle)] pt-5 text-center sm:flex-row sm:text-left">
          <div className="flex items-center gap-2 text-[10px] text-[var(--text-secondary)]">
            <ShieldCheck className="h-4 w-4 shrink-0 text-[var(--accent-cyan)]" />
            <span>Sin registro ni inicio de sesión. Tus preferencias se guardan localmente.</span>
          </div>
          <p className="text-[10px] font-semibold text-[var(--text-secondary)]">{deviceLabel}</p>
        </footer>
      </section>
    </main>
  );
};
