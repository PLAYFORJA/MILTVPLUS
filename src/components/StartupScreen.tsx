import React from 'react';
import { CheckCircle2, Cpu, LoaderCircle, ShieldCheck, Wifi } from 'lucide-react';

interface StartupScreenProps {
  progress: number;
  status: string;
  deviceLabel: string;
}

export const StartupScreen: React.FC<StartupScreenProps> = ({ progress, status, deviceLabel }) => {
  const completed = progress >= 100;
  return (
    <main className="miltv-bg flex min-h-screen items-center justify-center px-5 py-10 text-white">
      <section className="miltv-panel w-full max-w-xl rounded-3xl p-7 shadow-[var(--glow-active)] sm:p-9" aria-live="polite">
        <div className="mb-7 flex flex-col items-center text-center">
          <div className="mb-4 flex h-20 w-20 items-center justify-center rounded-2xl border border-[var(--border-neon)] bg-[#06183b] shadow-[var(--glow-active)]">
            <span className="font-display text-2xl font-black italic tracking-tight">MILTV<span className="text-[var(--accent-cyan)]">PLUS</span></span>
          </div>
          <p className="text-[10px] font-bold uppercase tracking-[0.3em] text-[var(--accent-cyan)]">Motor de arranque</p>
          <h1 className="mt-2 font-display text-2xl font-extrabold sm:text-3xl">Preparando tu experiencia</h1>
          <p className="mt-2 max-w-md text-sm text-slate-300">MILTVPLUS está comprobando el dispositivo y preparando tus preferencias antes de abrir la aplicación.</p>
        </div>

        <div className="mb-3 flex items-end justify-between gap-4">
          <span className="text-sm font-semibold text-white">{status}</span>
          <strong className="font-mono text-2xl tabular-nums text-[var(--accent-cyan)]">{Math.max(0, Math.min(100, Math.round(progress)))}%</strong>
        </div>
        <div
          className="h-3 overflow-hidden rounded-full border border-[var(--border-subtle)] bg-[#020817]"
          role="progressbar"
          aria-label="Progreso real de inicio"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.max(0, Math.min(100, Math.round(progress)))}
        >
          <div className="h-full rounded-full bg-gradient-to-r from-blue-600 via-cyan-400 to-violet-500 shadow-[0_0_16px_rgba(0,212,255,0.65)] transition-[width] duration-300" style={{ width: `${Math.max(0, Math.min(100, progress))}%` }} />
        </div>

        <div className="mt-7 grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="rounded-xl border border-white/10 bg-[#06132b]/75 p-3">
            <Cpu className="mb-2 h-4 w-4 text-[var(--accent-cyan)]" />
            <p className="text-[10px] uppercase tracking-wide text-slate-400">Dispositivo</p>
            <p className="mt-1 text-xs font-semibold text-white">{deviceLabel}</p>
          </div>
          <div className="rounded-xl border border-white/10 bg-[#06132b]/75 p-3">
            <Wifi className="mb-2 h-4 w-4 text-[var(--accent-cyan)]" />
            <p className="text-[10px] uppercase tracking-wide text-slate-400">Preparación</p>
            <p className="mt-1 text-xs font-semibold text-white">Preferencias y sesión</p>
          </div>
          <div className="rounded-xl border border-white/10 bg-[#06132b]/75 p-3">
            {completed ? <CheckCircle2 className="mb-2 h-4 w-4 text-emerald-400" /> : <LoaderCircle className="mb-2 h-4 w-4 animate-spin text-[var(--accent-cyan)]" />}
            <p className="text-[10px] uppercase tracking-wide text-slate-400">Estado</p>
            <p className="mt-1 text-xs font-semibold text-white">{completed ? 'Listo para entrar' : 'En proceso'}</p>
          </div>
        </div>
        <p className="mt-5 flex items-center justify-center gap-2 text-[10px] text-slate-400"><ShieldCheck className="h-3.5 w-3.5" /> El porcentaje avanza al completar tareas de inicio.</p>
      </section>
    </main>
  );
};
