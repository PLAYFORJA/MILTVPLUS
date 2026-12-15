import React from 'react';
import { Activity, CheckCircle2, Circle, Cpu, Database, HardDrive, Layers3, Loader2, MonitorSmartphone, ShieldCheck, Wifi, WifiOff, Zap } from 'lucide-react';

export type StartupActivityStatus = 'pending' | 'running' | 'done' | 'warning';
export interface StartupActivity { id: string; label: string; detail: string; status: StartupActivityStatus; }
interface StartupScreenProps {
  activities: StartupActivity[];
  status: string;
  deviceLabel: string;
  performanceLabel: string;
  connectionLabel: string;
}
const activityIcons: Record<string, React.ElementType> = {
  runtime: Activity, device: MonitorSmartphone, performance: Cpu, storage: HardDrive,
  preferences: Database, screens: Layers3, connectivity: Wifi, session: ShieldCheck, ready: Zap,
};
export const createStartupActivities = (): StartupActivity[] => [
  { id: 'runtime', label: 'Motor de aplicación', detail: 'Comprobando APIs del navegador y entorno de ejecución', status: 'pending' },
  { id: 'device', label: 'Identificación del dispositivo', detail: 'Detectando plataforma, pantalla, entrada táctil y mando', status: 'pending' },
  { id: 'performance', label: 'Perfil de rendimiento', detail: 'Evaluando memoria, procesador y modo de ahorro', status: 'pending' },
  { id: 'storage', label: 'Almacenamiento local', detail: 'Verificando disponibilidad de almacenamiento del dispositivo', status: 'pending' },
  { id: 'preferences', label: 'Preferencias y configuración', detail: 'Leyendo ajustes guardados en este dispositivo', status: 'pending' },
  { id: 'screens', label: 'Módulos de navegación', detail: 'Preparando las pantallas necesarias para entrar', status: 'pending' },
  { id: 'connectivity', label: 'Conectividad', detail: 'Consultando el estado de conexión del dispositivo', status: 'pending' },
  { id: 'session', label: 'Servicios de cuenta', detail: 'La verificación de sesión y sincronización continúa en segundo plano', status: 'pending' },
  { id: 'ready', label: 'Inicio de MILTVPLUS', detail: 'Comprobando que la interfaz pueda mostrarse', status: 'pending' },
];
export const StartupScreen: React.FC<StartupScreenProps> = ({ activities, status, deviceLabel, performanceLabel, connectionLabel }) => {
  const settled = activities.filter((item) => item.status === 'done' || item.status === 'warning').length;
  const progress = activities.length ? Math.round((settled / activities.length) * 100) : 0;
  const activeActivity = activities.find((item) => item.status === 'running');
  const warningCount = activities.filter((item) => item.status === 'warning').length;
  return (
    <main className="miltv-bg startup-ultra min-h-screen px-4 py-8 text-white sm:px-6 sm:py-12" aria-live="polite">
      <div className="mx-auto flex min-h-[calc(100vh-4rem)] w-full max-w-5xl items-center">
        <section className="startup-ultra-panel w-full overflow-hidden rounded-[30px] border p-5 sm:p-8 lg:p-10">
          <header className="mb-8 flex flex-col items-center text-center">
            <div className="startup-ultra-logo mb-5 flex h-20 w-20 items-center justify-center rounded-[23px] border">
              <span className="font-display text-[21px] font-black italic tracking-tight">MILTV<span>PLUS</span></span>
            </div>
            <p className="text-[10px] font-bold uppercase tracking-[0.36em] text-[#e7c98f]">Sistema de inicialización</p>
            <h1 className="mt-3 font-display text-3xl font-extrabold tracking-tight sm:text-4xl">Preparando tu experiencia</h1>
            <p className="mt-3 max-w-2xl text-sm leading-6 text-slate-300">Comprobamos el dispositivo, recuperamos tus preferencias y preparamos los módulos de MILTVPLUS. Cada etapa cambia cuando su tarea termina.</p>
          </header>
          <div className="startup-ultra-status mb-4 flex flex-col gap-3 rounded-2xl border p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex min-w-0 items-center gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#d9b878]/30 bg-[#d9b878]/10 text-[#f0d7a8]">{activeActivity ? <Loader2 className="h-5 w-5 animate-spin" /> : <Activity className="h-5 w-5" />}</span>
              <div className="min-w-0">
                <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#d7b779]">Actividad actual</p>
                <p className="mt-1 truncate text-sm font-semibold text-white">{activeActivity?.label || status}</p>
                <p className="mt-1 text-xs text-slate-400">{status}</p>
              </div>
            </div>
            <div className="flex items-end gap-2 sm:flex-col sm:items-end sm:gap-0">
              <strong className="font-display text-4xl font-black tabular-nums text-[#efd6a3]">{progress}%</strong>
              <span className="text-[10px] font-semibold uppercase tracking-widest text-slate-400">{settled} de {activities.length} etapas</span>
            </div>
          </div>
          <div className="startup-ultra-track mb-7 h-2.5 overflow-hidden rounded-full" role="progressbar" aria-label="Etapas reales completadas" aria-valuemin={0} aria-valuemax={100} aria-valuenow={progress}>
            <div className="startup-ultra-fill h-full rounded-full transition-[width] duration-300" style={{ width: `${progress}%` }} />
          </div>
          <div className="mb-7 grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="startup-ultra-stat rounded-2xl border p-3.5"><MonitorSmartphone className="mb-2 h-4 w-4 text-[#e8c98e]" /><p className="text-[10px] font-bold uppercase tracking-widest text-slate-500">Dispositivo</p><p className="mt-1 text-xs font-semibold leading-5 text-slate-100">{deviceLabel}</p></div>
            <div className="startup-ultra-stat rounded-2xl border p-3.5"><Cpu className="mb-2 h-4 w-4 text-[#e8c98e]" /><p className="text-[10px] font-bold uppercase tracking-widest text-slate-500">Rendimiento</p><p className="mt-1 text-xs font-semibold leading-5 text-slate-100">{performanceLabel}</p></div>
            <div className="startup-ultra-stat rounded-2xl border p-3.5">{connectionLabel === 'Sin conexión' ? <WifiOff className="mb-2 h-4 w-4 text-amber-300" /> : <Wifi className="mb-2 h-4 w-4 text-[#e8c98e]" />}<p className="text-[10px] font-bold uppercase tracking-widest text-slate-500">Red</p><p className="mt-1 text-xs font-semibold leading-5 text-slate-100">{connectionLabel}</p></div>
          </div>
          <div className="mb-3 flex items-center justify-between"><h2 className="text-xs font-bold uppercase tracking-[0.22em] text-[#e7c98f]">Registro de actividades</h2><span className="text-[10px] font-semibold text-slate-500">{warningCount ? `${warningCount} aviso(s)` : 'Diagnóstico en vivo'}</span></div>
          <ol className="startup-ultra-activities grid grid-cols-1 gap-2 sm:grid-cols-2">
            {activities.map((item, index) => {
              const Icon = activityIcons[item.id] || Circle;
              const isDone = item.status === 'done', isWarning = item.status === 'warning', isRunning = item.status === 'running';
              return <li key={item.id} className={`startup-ultra-activity flex min-w-0 items-start gap-3 rounded-xl border p-3 ${isRunning ? 'is-running' : ''} ${isDone ? 'is-done' : ''} ${isWarning ? 'is-warning' : ''}`}>
                <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border">{isDone ? <CheckCircle2 className="h-4 w-4" /> : isWarning ? <WifiOff className="h-4 w-4" /> : isRunning ? <Loader2 className="h-4 w-4 animate-spin" /> : <Icon className="h-4 w-4" />}</span>
                <div className="min-w-0 flex-1"><div className="flex items-center justify-between gap-2"><p className="text-xs font-bold text-slate-100">{String(index + 1).padStart(2, '0')}. {item.label}</p><span className="shrink-0 text-[9px] font-bold uppercase tracking-wider">{isDone ? 'Listo' : isWarning ? 'Aviso' : isRunning ? 'En curso' : 'Pendiente'}</span></div><p className="mt-1 text-[11px] leading-4 text-slate-400">{item.detail}</p></div>
              </li>;
            })}
          </ol>
          <footer className="mt-6 flex items-center justify-center gap-2 text-center text-[10px] text-slate-500"><ShieldCheck className="h-3.5 w-3.5 text-[#d7b779]" />El inicio refleja las tareas que realmente se van completando.</footer>
        </section>
      </div>
    </main>
  );
};
