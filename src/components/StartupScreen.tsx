import React from 'react';
import { CheckCircle2, Cpu, Loader2, ShieldCheck, Wifi, WifiOff } from 'lucide-react';

interface StartupScreenProps {
  progress: number;
  status: string;
  deviceLabel: string;
}

export const StartupScreen: React.FC<StartupScreenProps> = ({ progress, status, deviceLabel }) => {
  const value = Math.max(0, Math.min(100, Math.round(progress)));
  const completed = value >= 100;
  const online = typeof navigator === 'undefined' ? true : navigator.onLine;

  return (
    <main className="miltv-bg relative isolate flex min-h-screen items-center justify-center overflow-hidden px-4 py-8 text-white sm:px-6">
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 overflow-hidden">
        <div className="absolute -left-32 top-[-12rem] h-[30rem] w-[30rem] rounded-full bg-amber-500/10 blur-[110px]" />
        <div className="absolute -right-40 bottom-[-14rem] h-[34rem] w-[34rem] rounded-full bg-slate-400/10 blur-[120px]" />
        <div className="absolute inset-0 opacity-[0.12] [background-image:linear-gradient(rgba(255,255,255,.06)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,.06)_1px,transparent_1px)] [background-size:48px_48px] [mask-image:radial-gradient(ellipse_at_center,black,transparent_78%)]" />
      </div>

      <section className="relative w-full max-w-3xl overflow-hidden rounded-[2rem] border border-amber-300/20 bg-[#0b0e14]/90 shadow-[0_32px_120px_rgba(0,0,0,.65),0_0_55px_rgba(217,119,6,.10)] backdrop-blur-2xl" aria-live="polite">
        <div className="h-1 w-full bg-white/[0.06]">
          <div className="h-full bg-gradient-to-r from-amber-700 via-amber-300 to-yellow-100 shadow-[0_0_22px_rgba(245,158,11,.7)] transition-[width] duration-500 ease-out" style={{ width: `${value}%` }} />
        </div>

        <div className="p-6 sm:p-10 lg:p-12">
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-2xl border border-amber-200/30 bg-gradient-to-br from-amber-300/20 to-amber-900/20 shadow-[inset_0_1px_0_rgba(255,255,255,.12)]">
                <span className="font-display text-[10px] font-black tracking-tight text-amber-100">M+</span>
              </div>
              <div>
                <p className="font-display text-sm font-extrabold tracking-[0.22em] text-white">MILTVPLUS</p>
                <p className="text-[9px] font-semibold uppercase tracking-[0.28em] text-amber-200/70">Obsidiana Premium</p>
              </div>
            </div>
            <div className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.04] px-3 py-2 text-[10px] font-semibold tracking-wide text-slate-300">
              {online ? <Wifi className="h-3.5 w-3.5 text-emerald-300" /> : <WifiOff className="h-3.5 w-3.5 text-amber-300" />}
              {online ? 'CONECTIVIDAD DISPONIBLE' : 'MODO SIN CONEXIÓN'}
            </div>
          </div>

          <div className="mt-12 grid gap-9 lg:grid-cols-[1.15fr_.85fr] lg:items-end">
            <div>
              <p className="mb-4 inline-flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.32em] text-amber-200">
                <span className="h-px w-7 bg-amber-300/70" />
                Experiencia privada de entretenimiento
              </p>
              <h1 className="max-w-xl font-display text-4xl font-semibold leading-[1.04] tracking-tight text-white sm:text-5xl">
                Todo listo para
                <span className="mt-1 block bg-gradient-to-r from-amber-100 via-amber-300 to-yellow-600 bg-clip-text text-transparent">entrar en escena.</span>
              </h1>
              <p className="mt-5 max-w-lg text-sm leading-7 text-slate-400">
                Estamos preparando tu espacio, adaptando la interfaz al dispositivo y recuperando las preferencias disponibles.
              </p>
            </div>

            <div className="rounded-3xl border border-white/10 bg-gradient-to-br from-white/[0.07] to-white/[0.02] p-5 shadow-[inset_0_1px_0_rgba(255,255,255,.06)]">
              <div className="flex items-end justify-between gap-3">
                <div>
                  <p className="text-[9px] font-bold uppercase tracking-[0.24em] text-slate-500">Inicialización</p>
                  <p className="mt-2 text-sm font-semibold text-white">{completed ? 'Experiencia preparada' : 'Preparando tu espacio'}</p>
                </div>
                <strong className="font-display text-4xl font-semibold tabular-nums text-amber-200">{value}<span className="text-base text-amber-200/60">%</span></strong>
              </div>
              <div className="mt-5 h-1.5 overflow-hidden rounded-full bg-black/50">
                <div className="h-full rounded-full bg-gradient-to-r from-amber-700 via-amber-300 to-yellow-100 shadow-[0_0_18px_rgba(245,158,11,.65)] transition-[width] duration-500 ease-out" style={{ width: `${value}%` }} />
              </div>
              <p className="mt-4 min-h-10 text-xs leading-5 text-slate-300">{status}</p>
              <div className="mt-4 flex items-center gap-2 border-t border-white/10 pt-4 text-[10px] text-slate-500">
                {completed ? <CheckCircle2 className="h-4 w-4 text-emerald-300" /> : <Loader2 className="h-4 w-4 animate-spin text-amber-200" />}
                <span>{completed ? 'Inicio completado' : 'Proceso en curso · No cierres la aplicación'}</span>
              </div>
            </div>
          </div>

          <div className="mt-9 grid gap-3 border-t border-white/10 pt-6 sm:grid-cols-2">
            <div className="flex min-w-0 items-center gap-3 rounded-2xl border border-white/[0.07] bg-black/20 px-4 py-3">
              <Cpu className="h-4 w-4 shrink-0 text-amber-200" />
              <div className="min-w-0">
                <p className="text-[9px] font-bold uppercase tracking-[0.2em] text-slate-500">Dispositivo detectado</p>
                <p className="mt-1 truncate text-xs font-semibold text-slate-200">{deviceLabel}</p>
              </div>
            </div>
            <div className="flex items-center gap-3 rounded-2xl border border-white/[0.07] bg-black/20 px-4 py-3">
              <ShieldCheck className="h-4 w-4 shrink-0 text-amber-200" />
              <div>
                <p className="text-[9px] font-bold uppercase tracking-[0.2em] text-slate-500">Protección</p>
                <p className="mt-1 text-xs font-semibold text-slate-200">Preferencias y sesión bajo resguardo</p>
              </div>
            </div>
          </div>
        </div>
        <div className="flex items-center justify-between border-t border-white/[0.07] bg-black/20 px-6 py-3 text-[9px] font-semibold uppercase tracking-[0.2em] text-slate-600 sm:px-10">
          <span>Diseñado para MILTVPLUS</span>
          <span>Premium interface</span>
        </div>
      </section>
    </main>
  );
};
