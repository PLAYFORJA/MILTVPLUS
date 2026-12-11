import React from 'react';
import { AlertTriangle, CheckCircle2, Circle, Cpu, Loader2, ShieldCheck, Wifi } from 'lucide-react';

interface StartupScreenProps {
  completedSteps: number;
  status: string;
  notice?: string | null;
  deviceLabel: string;
}

const STARTUP_TASKS = [
  { title: 'Detectar el dispositivo', description: 'Identificación de pantalla, rendimiento y controles.' },
  { title: 'Recuperar tus preferencias', description: 'Lectura de ajustes y perfiles guardados localmente.' },
  { title: 'Preparar la pantalla principal', description: 'Carga real del módulo inicial antes de entrar.' },
];

export const StartupScreen: React.FC<StartupScreenProps> = ({ completedSteps, status, notice, deviceLabel }) => {
  const safeCompleted = Math.max(0, Math.min(STARTUP_TASKS.length, completedSteps));
  const progress = Math.round((safeCompleted / STARTUP_TASKS.length) * 100);
  const completed = safeCompleted === STARTUP_TASKS.length;

  return (
    <main className="miltv-bg relative flex min-h-screen items-center justify-center overflow-hidden px-5 py-10 text-white">
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 opacity-60">
        <div className="absolute -left-24 top-[-8rem] h-80 w-80 rounded-full bg-cyan-500/15 blur-3xl" />
        <div className="absolute -right-24 bottom-[-8rem] h-96 w-96 rounded-full bg-blue-600/20 blur-3xl" />
      </div>
      <section className="miltv-panel relative w-full max-w-2xl overflow-hidden rounded-[2rem] p-6 shadow-[var(--glow-active)] sm:p-9" aria-live="polite">
        <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-blue-600 via-cyan-400 to-violet-500" />
        <div className="mb-8 flex flex-col items-center text-center">
          <div className="relative mb-5 flex h-24 w-24 items-center justify-center rounded-[1.7rem] border border-[var(--border-neon)] bg-gradient-to-br from-[#09265a] via-[#06183b] to-[#100d38] shadow-[var(--glow-active)]">
            <span className="font-display text-xl font-black italic tracking-tight">MILTV<span className="text-[var(--accent-cyan)]">PLUS</span></span>
            <span className="absolute -bottom-2 -right-2 flex h-8 w-8 items-center justify-center rounded-xl border border-cyan-300/50 bg-[#06132b] text-cyan-300"><ShieldCheck className="h-4 w-4" /></span>
          </div>
          <p className="text-[10px] font-bold uppercase tracking-[0.32em] text-[var(--accent-cyan)]">Inicio verificado</p>
          <h1 className="mt-2 font-display text-3xl font-extrabold sm:text-4xl">Preparando tu experiencia</h1>
          <p className="mt-3 max-w-lg text-sm leading-6 text-slate-300">El indicador solo avanza cuando cada tarea de inicio termina. No se simula una carga por temporizador.</p>
        </div>

        <div className="mb-3 flex items-end justify-between gap-4">
          <div className="min-w-0">
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Proceso de inicio</p>
            <p className="mt-1 text-sm font-semibold text-white">{status}</p>
          </div>
          <strong className="font-mono text-3xl tabular-nums text-[var(--accent-cyan)]">{progress}%</strong>
        </div>
        <div className="h-3 overflow-hidden rounded-full border border-[var(--border-subtle)] bg-[#020817]" role="progressbar" aria-label="Tareas reales completadas durante el inicio" aria-valuemin={0} aria-valuemax={100} aria-valuenow={progress}>
          <div className="h-full rounded-full bg-gradient-to-r from-blue-600 via-cyan-400 to-violet-500 shadow-[0_0_18px_rgba(0,212,255,0.7)] transition-[width] duration-500" style={{ width: `${progress}%` }} />
        </div>

        {notice && <div role="status" className="mt-5 flex items-start gap-3 rounded-2xl border border-amber-400/30 bg-amber-400/5 p-4 text-xs leading-5 text-amber-100"><AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" /><span>{notice}</span></div>}

        <ol className="mt-7 space-y-3">
          {STARTUP_TASKS.map((task, index) => {
            const done = index < safeCompleted;
            const active = index === safeCompleted && !completed;
            return (
              <li key={task.title} className={`flex items-center gap-3 rounded-2xl border p-3.5 transition-colors ${done ? 'border-emerald-400/30 bg-emerald-400/5' : active ? 'border-[var(--border-neon)] bg-[var(--accent)]/10' : 'border-white/10 bg-black/10'}`}>
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/5">
                  {done ? <CheckCircle2 className="h-5 w-5 text-emerald-300" /> : active ? <Loader2 className="h-5 w-5 animate-spin text-[var(--accent-cyan)]" /> : <Circle className="h-5 w-5 text-slate-500" />}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-bold text-white">{task.title}</span>
                  <span className="mt-0.5 block text-xs leading-5 text-slate-400">{task.description}</span>
                </span>
                <span className={`text-[10px] font-bold uppercase tracking-wide ${done ? 'text-emerald-300' : active ? 'text-[var(--accent-cyan)]' : 'text-slate-500'}`}>{done ? 'Listo' : active ? 'En curso' : 'Pendiente'}</span>
              </li>
            );
          })}
        </ol>

        <div className="mt-6 grid gap-3 sm:grid-cols-2">
          <div className="rounded-2xl border border-white/10 bg-[#06132b]/75 p-4">
            <Cpu className="mb-2 h-4 w-4 text-[var(--accent-cyan)]" />
            <p className="text-[10px] font-bold uppercase tracking-wide text-slate-400">Dispositivo detectado</p>
            <p className="mt-1 text-xs font-semibold text-white">{deviceLabel}</p>
          </div>
          <div className="rounded-2xl border border-white/10 bg-[#06132b]/75 p-4">
            <Wifi className="mb-2 h-4 w-4 text-[var(--accent-cyan)]" />
            <p className="text-[10px] font-bold uppercase tracking-wide text-slate-400">Conectividad</p>
            <p className="mt-1 text-xs font-semibold text-white">{typeof navigator !== 'undefined' && navigator.onLine ? 'Conexión disponible' : 'Modo local · sincronización pendiente'}</p>
          </div>
        </div>
        <p className="mt-5 flex items-center justify-center gap-2 text-center text-[10px] text-slate-400">{completed ? <CheckCircle2 className="h-3.5 w-3.5 text-emerald-300" /> : <Loader2 className="h-3.5 w-3.5 animate-spin text-[var(--accent-cyan)]" />}{completed ? 'Preparación completada. Entrando a MILTVPLUS…' : 'No cierres la aplicación mientras se preparan los componentes.'}</p>
      </section>
    </main>
  );
};
