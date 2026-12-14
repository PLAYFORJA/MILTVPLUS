import React from 'react';
import { CheckCircle2, Clapperboard, Cpu, Headphones, Radio, ShieldCheck, Tv } from 'lucide-react';

interface StartupScreenProps {
  progress: number;
  status: string;
  deviceLabel: string;
}

export const StartupScreen: React.FC<StartupScreenProps> = ({ progress, status, deviceLabel }) => {
  const value = Math.max(0, Math.min(100, Math.round(progress)));
  const completed = value >= 100;
  return (
    <main className="fixed inset-0 z-[100] isolate flex min-h-dvh h-dvh w-screen items-center justify-center overflow-y-auto bg-[#020817] px-4 py-5 text-white sm:px-8 sm:py-7">
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="startup-orb startup-orb-one" />
        <div className="startup-orb startup-orb-two" />
        <div className="startup-grid absolute inset-0 opacity-25" />
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_5%,#020817_82%)]" />
      </div>
      <section className="relative z-10 w-full max-w-5xl" aria-live="polite">
        <div className="mb-8 flex flex-col items-center text-center">
          <div className="startup-logo mb-5 flex h-20 w-20 items-center justify-center rounded-[26px] border border-cyan-300/40 bg-[#071a3a]/90 shadow-[0_0_55px_rgba(0,174,255,.25)]">
            <span className="font-display text-xl font-black italic tracking-tight">MILTV<span className="text-cyan-300">PLUS</span></span>
          </div>
          <p className="text-[10px] font-bold uppercase tracking-[0.42em] text-cyan-300">Entretenimiento sin límites</p>
          <h1 className="mt-3 font-display text-3xl font-black tracking-tight sm:text-5xl">Tu pantalla. Tu mundo.</h1>
          <p className="mt-3 max-w-xl text-sm leading-relaxed text-slate-300 sm:text-base">Estamos preparando tus canales, preferencias y controles para que disfrutes MILTVPLUS.</p>
        </div>

        <div className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[
            { label: 'TV en vivo', Icon: Tv, style: 'from-blue-500/25' },
            { label: 'Cine', Icon: Clapperboard, style: 'from-violet-500/25' },
            { label: 'Series', Icon: Radio, style: 'from-cyan-500/25' },
            { label: 'Radio', Icon: Headphones, style: 'from-fuchsia-500/25' },
          ].map(({ label, Icon, style }) => (
            <div key={label} className={`startup-feature rounded-2xl border border-white/10 bg-gradient-to-br ${style} to-[#07152d]/90 p-4 backdrop-blur-sm`}>
              <Icon className="mb-3 h-5 w-5 text-cyan-200" />
              <p className="text-xs font-bold tracking-wide text-white">{label}</p>
            </div>
          ))}
        </div>

        <div className="rounded-3xl border border-cyan-300/20 bg-[#06132b]/85 p-5 shadow-[0_20px_90px_rgba(0,0,0,.45)] backdrop-blur-xl sm:p-7">
          <div className="mb-3 flex items-end justify-between gap-4">
            <div className="min-w-0">
              <p className="text-[10px] font-bold uppercase tracking-[0.3em] text-cyan-300">Inicio del sistema</p>
              <p className="mt-2 truncate text-sm font-semibold text-white">{status}</p>
            </div>
            <strong className="font-mono text-3xl font-black tabular-nums text-cyan-300">{value}%</strong>
          </div>
          <div className="h-3 overflow-hidden rounded-full border border-white/10 bg-[#020817]" role="progressbar" aria-label="Preparación de MILTVPLUS" aria-valuemin={0} aria-valuemax={100} aria-valuenow={value}>
            <div className="startup-progress-fill h-full rounded-full bg-gradient-to-r from-blue-600 via-cyan-300 to-violet-500 shadow-[0_0_22px_rgba(34,211,238,.7)] transition-[width] duration-500" style={{ width: `${value}%` }} />
          </div>
          <div className="mt-5 flex flex-wrap items-center justify-between gap-3 text-[11px] text-slate-400">
            <span className="flex items-center gap-2"><Cpu className="h-4 w-4 text-cyan-300" />{deviceLabel}</span>
            <span className="flex items-center gap-2">{completed ? <CheckCircle2 className="h-4 w-4 text-emerald-400" /> : <span className="h-2 w-2 animate-pulse rounded-full bg-cyan-300" />}{completed ? 'Preparación completada' : 'Procesando tareas de inicio'}</span>
          </div>
          <p className="mt-4 flex items-center justify-center gap-2 border-t border-white/10 pt-4 text-[10px] text-slate-500"><ShieldCheck className="h-3.5 w-3.5" />El progreso acompaña las tareas de preparación del dispositivo.</p>
        </div>
      </section>
    </main>
  );
};
