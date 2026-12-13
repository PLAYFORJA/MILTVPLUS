import React, { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, BookOpen, Check, Film, Gamepad2, Globe, Home, Monitor, ShieldCheck, Settings, Sparkles, Star, Tv, UserRound, X } from 'lucide-react';
import type { DeviceProfile } from '../utils/deviceProfile';
import type { NavTab, SettingsSubView } from '../types/tv';

interface WelcomeGuideProps {
  deviceProfile: DeviceProfile;
  onClose: () => void;
  onNavigate: (tab: NavTab, settingsView?: SettingsSubView) => void;
}

const GUIDE_STEPS: {
  title: string;
  section: string;
  description: string;
  detail: string;
  icon: React.ComponentType<{ className?: string }>;
  tab?: NavTab;
  settingsView?: SettingsSubView;
}[] = [
  { title: 'Inicio: tu centro de entretenimiento', section: 'Botón Inicio', description: 'Volvé a la pantalla principal cuando quieras.', detail: 'Desde acá entrás a TV en Vivo, Radio, Modo Cine, deportes, infantil, música, favoritos, privacidad y tus accesos rápidos.', icon: Home, tab: 'inicio' },
  { title: 'Accesos rápidos', section: 'Tarjetas de Inicio', description: 'Cada tarjeta abre una sección distinta.', detail: 'TV en Vivo abre canales en directo por país o categoría (Noticias, Cultura, Entretenimiento); Modo Cine muestra películas y series; Deportes, Infantil y Música abren sus propias secciones dedicadas; Radio reúne emisoras en directo.', icon: Tv, tab: 'inicio' },
  { title: 'Descubrí señales', section: 'Recomendaciones', description: 'Encontrá opciones nuevas sin empezar desde cero.', detail: 'Las sugerencias se relacionan con el país o grupo de tus favoritos. Si todavía no guardaste ninguno, se muestran señales destacadas para explorar. No se inventan canales ni se garantiza que una señal siga activa.', icon: Sparkles, tab: 'inicio' },
  { title: 'TV en Vivo: países y categorías', section: 'Selector de país y filtros', description: 'Elegí un país o una categoría para ordenar los canales.', detail: 'El selector de país filtra exclusivamente canales pertenecientes al país elegido sin mezclar otros orígenes. Las categorías reúnen señales en vivo como Noticias, Cultura, Entretenimiento, Documentales, Comedia, Cocina, Viajes, Ciencia, Educación, Negocios, Clima, TV clásica y Autos.', icon: Globe, tab: 'tv' },
  { title: 'Cargar listas M3U', section: 'Botón Cargar listas M3U', description: 'Importá una lista pegando su dirección web.', detail: 'Pegá una URL HTTPS de una lista M3U o de un manifiesto M3U8 compatible y tocá importar. MILTVPLUS analiza el formato, procesa las entradas y comprueba la estructura y los enlaces seguros. Eso no garantiza que cada canal emita o sea compatible con todos los reproductores.', icon: Tv, tab: 'tv' },
  { title: 'Tarjetas de canales', section: 'Reproducir y Favoritos', description: 'Abrí una señal o guardala para después.', detail: 'Seleccioná la tarjeta o el botón Reproducir para abrir el canal. La estrella agrega o quita el canal de Favoritos. Los indicadores de disponibilidad son orientativos porque las fuentes pueden cambiar.', icon: Star, tab: 'tv' },
  { title: 'Controles del reproductor', section: 'Barra de reproducción', description: 'Usá los controles que la transmisión permita.', detail: 'Podés pausar, cambiar de señal o servidor, elegir calidad, audio, subtítulos, volumen y pantalla completa cuando estén disponibles. En teclado o mando: CH+ / Page Up va al canal anterior; CH− / Page Down al siguiente; M silencia; F cambia pantalla completa; K reproduce o pausa. Algunos mandos envían teclas distintas.', icon: Gamepad2, tab: 'tv' },
  { title: 'Modo Cine', section: 'Botón Modo Cine', description: 'Explorá películas y series.', detail: 'Los filtros y la búsqueda permiten explorar fichas de películas y series. En esta versión el catálogo ofrece metadatos; la reproducción queda pendiente hasta configurar un proveedor VOD autorizado. No se inventan enlaces ni fuentes.', icon: Film, tab: 'cine' },
  { title: 'Favoritos', section: 'Botón Favoritos', description: 'Todo lo que guardaste queda reunido en un solo lugar.', detail: 'Podés volver a reproducir un canal o título y quitarlo de la lista con la estrella. Los favoritos sincronizados requieren una sesión válida; como invitado se guardan localmente.', icon: Star, tab: 'favoritos' },
  { title: 'Configuración: menú general', section: 'Botón Configuración', description: 'Entrá a las tarjetas para ajustar la aplicación.', detail: 'El menú contiene Cuentas, Privacidad y Seguridad, Apariencia, Controles y Preferencias, Idioma y Región, Reproducción, Notificaciones, Dispositivos y Almacenamiento, Actualizaciones y Acerca de.', icon: Settings, tab: 'config' },
  { title: 'Cuentas y perfiles', section: 'Configuración → Cuentas', description: 'Administrá tu sesión y los perfiles disponibles.', detail: 'Desde esta pantalla podés iniciar o cerrar sesión y gestionar perfiles. Las opciones de nube dependen de la conexión y de la configuración de la cuenta.', icon: UserRound, tab: 'config', settingsView: 'cuentas' },
  { title: 'Privacidad y seguridad', section: 'Configuración → Privacidad', description: 'Revisá las protecciones de tu cuenta.', detail: 'Esta sección reúne las opciones de privacidad, historial y control parental. El PIN se verifica de forma segura; nunca debe mostrarse en pantalla. El bloqueo +18 permanece protegido si no se puede verificar la preferencia del servidor.', icon: ShieldCheck, tab: 'config', settingsView: 'privacidad' },
  { title: 'Apariencia', section: 'Configuración → Apariencia', description: 'Ajustá la presentación visual.', detail: 'Podés elegir el tema, el modo de pantalla y el tamaño de letra. Los efectos visuales también se pueden ajustar; los equipos de bajo rendimiento usan un perfil gráfico más liviano.', icon: Monitor, tab: 'config', settingsView: 'apariencia' },
  { title: 'Controles y preferencias', section: 'Configuración → Controles', description: 'Configurá las ayudas de navegación y protección.', detail: 'La guía de mando muestra las indicaciones de navegación. El control parental permite administrar el bloqueo +18, sujeto a verificación del PIN y la sesión.', icon: Gamepad2, tab: 'config', settingsView: 'controles' },
  { title: 'Idioma y región', section: 'Configuración → Idioma', description: 'Elegí las preferencias regionales disponibles.', detail: 'Podés ajustar el país principal y la zona horaria. La interfaz completa de esta versión está en español; otros idiomas que aparezcan como pendientes todavía no traducen todas las pantallas.', icon: Globe, tab: 'config', settingsView: 'idioma' },
  { title: 'Reproducción', section: 'Configuración → Reproducción', description: 'Revisá las preferencias del reproductor.', detail: 'Esta pantalla contiene los ajustes de reproducción disponibles en la versión actual. La calidad y las pistas de audio o subtítulos dependen también de las capacidades de la señal.', icon: Tv, tab: 'config', settingsView: 'reproduccion' },
  { title: 'Notificaciones', section: 'Configuración → Notificaciones', description: 'Revisá las preferencias de avisos.', detail: 'Las preferencias de notificaciones se guardan. La entrega automática todavía requiere configurar las claves de envío y conectar los eventos del servicio, además de los permisos del sistema o navegador.', icon: Monitor, tab: 'config', settingsView: 'notificaciones' },
  { title: 'Dispositivos y almacenamiento', section: 'Configuración → Dispositivos', description: 'Consultá las opciones vinculadas a tus equipos.', detail: 'Esta pantalla muestra dispositivos registrados, almacenamiento y la copia de seguridad/restauración de ajustes en JSON. El navegador puede limitar los datos de espacio que informa; el archivo de ajustes no incluye contraseñas ni tokens.', icon: Monitor, tab: 'config', settingsView: 'dispositivos' },
  { title: 'Actualizaciones', section: 'Configuración → Actualizaciones', description: 'Consultá la versión y la sincronización.', detail: 'Esta pantalla reúne la información de versión, cambios y opciones de actualización disponibles en la instalación actual.', icon: BookOpen, tab: 'config', settingsView: 'actualizaciones' },
  { title: 'Acerca de MILTVPLUS', section: 'Configuración → Acerca de', description: 'Conocé la aplicación y sus funciones.', detail: 'Esta sección explica las funciones, compatibilidades y condiciones de uso de MILTVPLUS. Las funciones pueden variar según el dispositivo, la versión y las fuentes de contenido.', icon: BookOpen, tab: 'config', settingsView: 'acerca' },
  { title: 'Zona Privada (+18)', section: 'Acceso restringido', description: 'La sección para adultos está protegida.', detail: 'El acceso está separado del resto del catálogo y siempre exige una cuenta conectada y un PIN personal: primero se crea y confirma; en los siguientes accesos se verifica. Si no se puede validar la cuenta o el servidor, la sección permanece cerrada. Al salir, la sesión +18 se bloquea automáticamente.', icon: ShieldCheck, tab: 'zona-privada' },
  { title: 'Control remoto y teclado', section: 'Flechas + OK / Enter', description: 'Navegá por los controles sin usar un mouse.', detail: 'Las flechas mueven el foco entre elementos y Enter / OK activa el botón seleccionado. Escape o Atrás cierra esta guía. Page Up / Page Down y CH+ / CH− cambian de canal cuando el reproductor está activo. La compatibilidad final depende del modelo y del navegador del televisor.', icon: Gamepad2 },
  { title: 'Detección y rendimiento', section: 'Adaptación del dispositivo', description: 'MILTVPLUS selecciona un perfil según las capacidades que informa el sistema.', detail: 'La app distingue PC, móvil, tablet, Smart TV y Android TV Box cuando el navegador aporta datos suficientes. Si detecta CPU, memoria o ahorro de datos limitados, reduce algunos efectos gráficos. No todos los navegadores permiten conocer el modelo exacto del equipo.', icon: BookOpen },
];

export const WelcomeGuide: React.FC<WelcomeGuideProps> = ({ deviceProfile, onClose, onNavigate }) => {
  const [step, setStep] = useState(0);
  const sectionRef = useRef<HTMLElement | null>(null);
  const current = GUIDE_STEPS[step];

  const handleGuideKeyDown = (event: React.KeyboardEvent<HTMLElement>) => {
    if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(event.key)) return;
    const controls = Array.from(sectionRef.current?.querySelectorAll<HTMLButtonElement>('button:not([disabled])') || []);
    if (controls.length === 0) return;
    const currentButton = (event.target as HTMLElement).closest('button');
    const currentIndex = currentButton ? controls.indexOf(currentButton) : -1;
    const backwards = event.key === 'ArrowLeft' || event.key === 'ArrowUp';
    const nextIndex = currentIndex < 0
      ? 0
      : (currentIndex + (backwards ? -1 : 1) + controls.length) % controls.length;
    event.preventDefault();
    controls[nextIndex]?.focus();
  };
  const Icon = current.icon;

  useEffect(() => {
    const handleBack = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' && event.key !== 'Backspace' && event.key !== 'BrowserBack' && event.key !== 'GoBack') return;
      const target = event.target as HTMLElement | null;
      if (target?.closest('input, textarea, select, [contenteditable="true"]')) return;
      event.preventDefault();
      onClose();
    };
    window.addEventListener('keydown', handleBack);
    return () => window.removeEventListener('keydown', handleBack);
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-[#020612]/90 p-4 backdrop-blur-sm" role="dialog" aria-modal="true" aria-labelledby="miltv-guide-title">
      <section ref={sectionRef} onKeyDown={handleGuideKeyDown} className="miltv-panel relative w-full max-w-2xl rounded-3xl p-6 shadow-[var(--glow-active)] sm:p-8">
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
          {current.tab && <button type="button" onClick={() => onNavigate(current.tab!, current.settingsView)} className="tv-focus rounded-lg border border-[var(--border-neon)] px-3 py-2 font-semibold text-white hover:bg-white/10">Abrir esta sección</button>}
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
