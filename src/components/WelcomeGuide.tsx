import React, { useState } from 'react';
import { ArrowLeft, ArrowRight, BookOpen, Check, Gamepad2, Home, Monitor, Settings, Star, Tv, UserRound, X } from 'lucide-react';
import type { DeviceProfile } from '../utils/deviceProfile';
import type { NavTab } from '../types/tv';

interface WelcomeGuideProps {
  deviceProfile: DeviceProfile;
  onClose: () => void;
  onNavigate: (tab: NavTab) => void;
}

const GUIDE_STEPS: {
  title: string;
  section: string;
  description: string;
  detail: string;
  icon: React.ComponentType<{ className?: string }>;
  tab?: NavTab;
}[] = [
  { title: 'Inicio: tu centro de entretenimiento', section: 'Botón Inicio', description: 'Volvé a la pantalla principal cuando quieras.', detail: 'Desde aquí tenés accesos a TV en Vivo, Modo Cine, deportes, infantil, música, canales destacados, favoritos e importación de listas.', icon: Home, tab: 'inicio' },
  { title: 'TV en Vivo', section: 'Botón TV en Vivo', description: 'Entrá a los canales y elegí cómo explorar la programación.', detail: 'Podés seleccionar un país, buscar canales, abrir una señal y usar las opciones del reproductor que estén disponibles para esa transmisión. La importación M3U está en el acceso correspondiente de esta sección.', icon: Tv, tab: 'tv' },
  { title: 'Accesos rápidos de Inicio', section: 'Tarjetas y accesos de Inicio', description: 'Cada tarjeta te lleva a una zona concreta del entretenimiento.', detail: 'TV en Vivo abre los canales; Modo Cine lleva a películas y series; Deportes, Infantil y Música abren sus grupos. La franja de canales destacados permite reproducir una señal directamente y los accesos inferiores llevan a bibliotecas y herramientas disponibles.', icon: Home, tab: 'inicio' },
  { title: 'Controles del reproductor', section: 'Botones de reproducción', description: 'Controlá la señal desde la barra del reproductor.', detail: 'Según la fuente, podés reproducir o pausar, cambiar de canal o servidor, elegir calidad, pista de audio, subtítulos, volumen y pantalla completa. Los idiomas y subtítulos alternativos solo aparecen si la transmisión los ofrece.', icon: Gamepad2, tab: 'tv' },
  { title: 'Modo Cine', section: 'Botón Modo Cine', description: 'Explorá el catálogo de películas y series.', detail: 'Usá las categorías y fichas para encontrar contenido. Las opciones de reproducción dependen de que la fuente del título esté disponible.', icon: Monitor, tab: 'cine' },
  { title: 'Favoritos', section: 'Botón Favoritos', description: 'Guardá accesos a tus canales y títulos preferidos.', detail: 'Cuando marques el ícono de estrella en un contenido compatible, aparecerá en esta biblioteca para volver a encontrarlo más rápido.', icon: Star, tab: 'favoritos' },
  { title: 'Configuración', section: 'Botón Configuración', description: 'Ajustá la aplicación a tu forma de usarla.', detail: 'Encontrarás cuenta, privacidad y control parental, apariencia, idioma, controles, reproducción, notificaciones, dispositivos e información de la aplicación.', icon: Settings, tab: 'config' },
  { title: 'Perfil y cuenta', section: 'Ícono de usuario', description: 'Accedé a tu perfil desde la esquina superior.', detail: 'Desde allí podés administrar tu cuenta y las opciones vinculadas a tu sesión. Si usás la aplicación como invitado, algunas funciones de sincronización pueden no estar disponibles.', icon: UserRound, tab: 'config' },
  { title: 'Control remoto y teclado', section: 'Flechas + OK / Enter', description: 'La navegación está preparada para moverte por foco y seleccionar controles.', detail: 'Usá las flechas para desplazarte y OK/Enter para activar. En TV en Vivo, CH+ / CH− o Page Up / Page Down pueden cambiar de canal cuando el reproductor tiene esos controles habilitados. En pantallas táctiles, tocá los elementos directamente.', icon: Gamepad2 },
  { title: 'Adaptación automática', section: 'Detección del dispositivo', description: 'MILTVPLUS identifica la clase de dispositivo y sus capacidades disponibles en el navegador.', detail: 'La aplicación selecciona un perfil de rendimiento según CPU, memoria y ahorro de datos cuando esos datos están disponibles. El modelo exacto del televisor o mando no siempre puede identificarse desde una web; algunas funciones dependen del navegador y del fabricante.', icon: BookOpen },
];

export const WelcomeGuide: React.FC<WelcomeGuideProps> = ({ deviceProfile, onClose, onNavigate }) => {
  const [step, setStep] = useState(0);
  const current = GUIDE_STEPS[step];
  const Icon = current.icon;

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-[#020612]/90 p-4 backdrop-blur-sm" role="dialog" aria-modal="true" aria-labelledby="miltv-guide-title">
      <section className="miltv-panel relative w-full max-w-2xl rounded-3xl p-6 shadow-[var(--glow-active)] sm:p-8">
        <button type="button" onClick={onClose} aria-label="Cerrar guía" className="tv-focus absolute right-4 top-4 flex h-9 w-9 items-center justify-center rounded-full border border-white/15 text-slate-300 hover:bg-white/10"><X className="h-4 w-4" /></button>
        <div className="mb-6 flex items-center gap-3 pr-10">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-[var(--border-neon)] bg-[#06183b]"><BookOpen className="h-5 w-5 text-[var(--accent-cyan)]" /></div>
          <div><p className="text-[10px] font-bold uppercase tracking-[0.22em] text-[var(--accent-cyan)]">Centro de ayuda</p><h2 id="miltv-guide-title" className="font-display text-xl font-extrabold text-white">Guía de MILTVPLUS</h2></div>
        </div>

        <div className="mb-5 flex items-center justify-between gap-3">
          <span className="text-xs font-semibold text-slate-300">{current.section}</span>
          <span className="font-mono text-xs tabular-nums text-[var(--accent-cyan)]">{step + 1} / {GUIDE_STEPS.length}</span>
        </div>
        <div className="mb-5 h-1.5 overflow-hidden rounded-full bg-white/10"><div className="h-full rounded-full bg-gradient-to-r from-blue-500 to-violet-500 transition-[width]" style={{ width: `${((step + 1) / GUIDE_STEPS.length) * 100}%` }} /></div>

        <div className="min-h-52 rounded-2xl border border-[var(--border-subtle)] bg-[#06132b]/75 p-5 sm:p-6">
          <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-[var(--accent)]/20 text-[var(--accent-cyan)]"><Icon className="h-6 w-6" /></div>
          <h3 className="font-display text-2xl font-bold text-white">{current.title}</h3>
          <p className="mt-2 text-sm font-semibold text-[var(--accent-cyan)]">{current.description}</p>
          <p className="mt-3 text-sm leading-6 text-slate-300">{current.detail}</p>
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 text-[11px] text-slate-400">
          <span>Tu dispositivo: <strong className="text-slate-200">{deviceProfile.label}</strong> · Perfil {deviceProfile.performanceMode === 'lite' ? 'ligero' : 'equilibrado'}</span>
          {current.tab && <button type="button" onClick={() => onNavigate(current.tab!)} className="tv-focus rounded-lg border border-[var(--border-neon)] px-3 py-2 font-semibold text-white hover:bg-white/10">Abrir esta sección</button>}
        </div>
        <div className="mt-6 flex items-center justify-between gap-3">
          <button type="button" onClick={() => setStep((value) => Math.max(0, value - 1))} disabled={step === 0} className="tv-focus inline-flex items-center gap-2 rounded-xl border border-white/20 px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-40"><ArrowLeft className="h-4 w-4" />Anterior</button>
          {step < GUIDE_STEPS.length - 1 ? (
            <button type="button" onClick={() => setStep((value) => Math.min(GUIDE_STEPS.length - 1, value + 1))} className="tv-focus miltv-active-btn inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-bold">Siguiente<ArrowRight className="h-4 w-4" /></button>
          ) : (
            <button type="button" onClick={onClose} className="tv-focus miltv-active-btn inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-bold">Comenzar<Check className="h-4 w-4" /></button>
          )}
        </div>
      </section>
    </div>
  );
};
