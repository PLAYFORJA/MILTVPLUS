import React, { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, BookOpen, Check, Film, Gamepad2, Globe, Home, ShieldCheck, Settings, Sparkles, X, Wifi, CircleHelp } from 'lucide-react';
import type { DeviceProfile } from '../utils/deviceProfile';
import type { NavTab, SettingsSubView } from '../types/tv';

interface WelcomeGuideProps {
  deviceProfile: DeviceProfile;
  onClose: () => void;
  onNavigate: (tab: NavTab, settingsView?: SettingsSubView) => void;
}

const GUIDE_PAGES: {
  title: string;
  section: string;
  description: string;
  detail: string;
  bullets: string[];
  tip: string;
  icon: React.ComponentType<{ className?: string }>;
  tab?: NavTab;
  settingsView?: SettingsSubView;
}[] = [
  {
    title: 'Bienvenido a MILTVPLUS',
    section: 'Conocé la aplicación',
    description: 'Un solo lugar para explorar tus secciones y accesos principales.',
    detail: 'La pantalla Inicio funciona como punto de partida. Desde allí podés entrar a TV en Vivo, Modo Cine, Radios, deportes, infantil, música, favoritos y Zona Privada (+18). La barra de navegación mantiene visibles las áreas principales y el botón de ayuda vuelve a abrir esta guía cuando la necesites. La interfaz adapta su distribución al tamaño de pantalla y al tipo de dispositivo que informa el navegador.',
    bullets: ['Usá las tarjetas de Inicio para abrir una sección.', 'Volvé a Inicio desde la navegación principal cuando quieras.', 'La disponibilidad de cada función depende de la versión y del dispositivo.'],
    tip: 'En Windows, usá el mouse o las flechas del teclado; Enter activa la opción enfocada.',
    icon: Home,
    tab: 'inicio',
  },
  {
    title: 'TV en Vivo y listas de canales',
    section: 'Explorá señales',
    description: 'Filtrá por país y categoría, buscá señales o importá una lista compatible.',
    detail: 'TV en Vivo organiza las señales disponibles. El selector de país y los filtros ayudan a reducir el listado; la búsqueda permite encontrar un canal por nombre. Si tenés una lista M3U propia, usá la opción de importar y pegá una dirección HTTPS o seleccioná un archivo local cuando la pantalla lo permita. MILTVPLUS analiza el formato y las entradas, pero no controla las transmisiones externas ni garantiza que cada enlace siga activo.',
    bullets: ['Elegí un país o una categoría antes de recorrer la lista.', 'La estrella agrega o quita una señal de Favoritos.', 'Importá únicamente listas que tengas derecho a utilizar y cuyo origen conozcas.'],
    tip: 'Si una señal no abre, probá otra fuente o revisá si el proveedor sigue publicando el enlace.',
    icon: Globe,
    tab: 'tv',
  },
  {
    title: 'Modo Cine, radios y favoritos',
    section: 'Encontrá qué mirar',
    description: 'Explorá películas y series, escuchá emisoras en directo y guardá tus accesos preferidos.',
    detail: 'Modo Cine muestra información de catálogo, como títulos, imágenes, sinopsis y datos descriptivos. El catálogo informativo no equivale a una licencia de reproducción: una película o serie solo puede reproducirse cuando existe una fuente autorizada y compatible disponible. Radios ofrece un directorio público de emisoras HTTPS y un reproductor de audio independiente del reproductor de video. Favoritos reúne los canales y elementos que guardaste para volver a encontrarlos sin buscarlos otra vez.',
    bullets: ['Usá los filtros y la búsqueda para explorar el catálogo.', 'En Radios, elegí un género o buscá una emisora y usá sus controles de audio.', 'Si una fuente no está disponible, probá otra emisora o volvé a intentarlo más tarde.'],
    tip: 'Guardar un favorito no descarga el contenido ni garantiza que la fuente continúe disponible.',
    icon: Film,
    tab: 'cine',
  },
  {
    title: 'Reproductor y controles',
    section: 'Manejo de la reproducción',
    description: 'Controles claros para teclado, mouse, pantalla táctil y mandos compatibles.',
    detail: 'Al abrir una señal, el reproductor intenta utilizar el formato que admite el navegador o la aplicación. Algunas transmisiones permiten cambiar calidad, audio, subtítulos, volumen o pantalla completa; otras no ofrecen todas esas opciones. En computadora podés usar los controles en pantalla y las teclas que el reproductor reconozca. En móviles, los gestos y el modo de pantalla completa dependen del sistema operativo. En televisores, la navegación depende de las teclas que exponga el mando.',
    bullets: ['Probá reproducir otra señal si el proveedor devuelve un error.', 'La calidad y las pistas disponibles dependen del flujo original.', 'No compartas enlaces privados ni credenciales de listas.'],
    tip: 'Una conexión estable y un navegador actualizado mejoran la compatibilidad, pero no corrigen una fuente caída.',
    icon: Gamepad2,
    tab: 'tv',
  },
  {
    title: 'Configuración, perfiles y privacidad',
    section: 'Personalizá tu experiencia',
    description: 'Ajustá la apariencia, región, controles, cuenta y protecciones.',
    detail: 'En Configuración vas a encontrar secciones separadas para Cuentas y perfiles, Privacidad y seguridad, Apariencia, Controles y preferencias, Idioma y región, Reproducción, Notificaciones, Dispositivos y almacenamiento, Actualizaciones y Acerca de. Los cambios visuales se aplican a la interfaz. Las funciones vinculadas a la nube requieren una cuenta y conexión. El bloqueo de Zona Privada (+18) debe mantenerse protegido con el PIN parental; no compartas el PIN con otras personas.',
    bullets: ['Elegí un tema, modo claro u oscuro y tamaño de letra en Apariencia.', 'Revisá país y zona horaria en Idioma y región.', 'Administrá sesiones, permisos y protección parental desde las secciones correspondientes.'],
    tip: 'Si una opción aparece como no disponible, puede depender de permisos del navegador o de servicios aún no configurados.',
    icon: Settings,
    tab: 'config',
    settingsView: 'menu',
  },
  {
    title: 'Actualizaciones, ayuda y uso seguro',
    section: 'Mantené la app al día',
    description: 'Qué hacer ante problemas y cómo entender los límites de la plataforma.',
    detail: 'Instalá MILTVPLUS desde canales oficiales y mantené el navegador o Windows actualizado. La sección Actualizaciones informa qué método está disponible para la instalación actual: PWA, escritorio o Android. Si la app no carga, comprobá la conexión, cerrá y volvé a abrirla y verificá si hay una actualización. Los catálogos, señales y proveedores externos pueden cambiar, bloquear regiones o dejar de funcionar. MILTVPLUS organiza la experiencia, pero no es la emisora ni propietaria de las señales de terceros.',
    bullets: ['No instales archivos recibidos de sitios desconocidos.', 'No introduzcas contraseñas, PIN o claves en formularios que no reconozcas.', 'Al informar un problema, indicá dispositivo, versión y pasos para reproducirlo; nunca envíes secretos.'],
    tip: 'Esta guía tiene seis páginas. Podés volver a abrirla desde el acceso de ayuda de la aplicación.',
    icon: ShieldCheck,
    tab: 'config',
    settingsView: 'actualizaciones',
  },
];

export const WelcomeGuide: React.FC<WelcomeGuideProps> = ({ deviceProfile, onClose, onNavigate }) => {
  const [page, setPage] = useState(0);
  const sectionRef = useRef<HTMLElement | null>(null);
  const current = GUIDE_PAGES[page];
  const Icon = current.icon;
  const PageIcon = current.icon;

  const handleGuideKeyDown = (event: React.KeyboardEvent<HTMLElement>) => {
    if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(event.key)) return;
    const controls = Array.from(sectionRef.current?.querySelectorAll<HTMLButtonElement>('button:not([disabled])') || []);
    if (!controls.length) return;
    const currentButton = (event.target as HTMLElement).closest('button');
    const currentIndex = currentButton ? controls.indexOf(currentButton) : -1;
    const backwards = event.key === 'ArrowLeft' || event.key === 'ArrowUp';
    const nextIndex = currentIndex < 0 ? 0 : (currentIndex + (backwards ? -1 : 1) + controls.length) % controls.length;
    event.preventDefault();
    controls[nextIndex]?.focus();
  };

  useEffect(() => {
    const handleBack = (event: KeyboardEvent) => {
      if (!['Escape', 'Backspace', 'BrowserBack', 'GoBack'].includes(event.key)) return;
      const target = event.target as HTMLElement | null;
      if (target?.closest('input, textarea, select, [contenteditable="true"]')) return;
      event.preventDefault();
      onClose();
    };
    window.addEventListener('keydown', handleBack);
    return () => window.removeEventListener('keydown', handleBack);
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-[#020612]/90 p-3 backdrop-blur-md sm:p-6" role="dialog" aria-modal="true" aria-labelledby="miltv-guide-title">
      <section ref={sectionRef} onKeyDown={handleGuideKeyDown} className="miltv-panel relative flex max-h-[94vh] w-full max-w-4xl flex-col overflow-hidden rounded-[2rem] shadow-[var(--glow-active)]">
        <div className="relative overflow-hidden border-b border-[var(--border-subtle)] bg-gradient-to-br from-[var(--accent)]/20 via-transparent to-violet-500/10 px-6 py-5 sm:px-8">
          <div aria-hidden="true" className="pointer-events-none absolute -right-10 -top-20 h-60 w-60 rounded-full bg-cyan-400/10 blur-3xl" />
          <button type="button" onClick={onClose} aria-label="Cerrar guía" className="tv-focus absolute right-5 top-5 z-10 flex h-10 w-10 items-center justify-center rounded-xl border border-white/15 bg-black/20 text-slate-300 hover:bg-white/10"><X className="h-4 w-4" /></button>
          <div className="relative flex items-center gap-4 pr-12">
            <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl border border-[var(--border-neon)] bg-[#06183b] text-[var(--accent-cyan)] shadow-[var(--glow-active)]"><BookOpen className="h-7 w-7" /></div>
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[0.24em] text-[var(--accent-cyan)]">Centro de ayuda · Manual de usuario</p>
              <h2 id="miltv-guide-title" className="font-display text-2xl font-extrabold text-white sm:text-3xl">Guía de MILTVPLUS</h2>
              <p className="mt-1 text-xs text-[var(--text-secondary)]">Seis páginas para conocer, configurar y usar la aplicación con confianza.</p>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 px-6 pt-5 sm:px-8">
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-300"><span className="rounded-full border border-[var(--border-neon)] bg-[var(--accent)]/10 px-3 py-1 text-[var(--accent-cyan)]">Página {page + 1} de 6</span><span>{current.section}</span></div>
          <span className="text-[10px] text-slate-400">{deviceProfile.label} · Perfil {deviceProfile.performanceMode === 'lite' ? 'ligero' : 'equilibrado'}</span>
        </div>
        <div className="mx-6 mt-3 h-1.5 overflow-hidden rounded-full bg-white/10 sm:mx-8"><div className="h-full rounded-full bg-gradient-to-r from-blue-500 via-cyan-400 to-violet-500 transition-[width] duration-300" style={{ width: `${((page + 1) / GUIDE_PAGES.length) * 100}%` }} /></div>

        <div className="min-h-0 flex-1 overflow-y-auto px-6 py-5 sm:px-8">
          <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_260px]">
            <article className="rounded-3xl border border-[var(--border-subtle)] bg-gradient-to-br from-[#071a3b]/95 to-[#050d20]/95 p-5 sm:p-7">
              <div className="mb-5 flex h-14 w-14 items-center justify-center rounded-2xl border border-[var(--border-neon)]/50 bg-[var(--accent)]/15 text-[var(--accent-cyan)] shadow-[var(--glow-panel)]"><Icon className="h-7 w-7" /></div>
              <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[var(--accent-cyan)]">{current.section}</p>
              <h3 className="mt-2 font-display text-2xl font-extrabold leading-tight text-white sm:text-3xl">{current.title}</h3>
              <p className="mt-3 text-sm font-semibold leading-6 text-slate-200">{current.description}</p>
              <p className="mt-4 text-sm leading-7 text-slate-300">{current.detail}</p>
              <div className="mt-6 border-t border-white/10 pt-5">
                <h4 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-white"><Sparkles className="h-4 w-4 text-[var(--accent-cyan)]" />Pasos recomendados</h4>
                <ul className="mt-3 space-y-3">
                  {current.bullets.map((bullet) => <li key={bullet} className="flex gap-3 text-sm leading-6 text-slate-300"><Check className="mt-1 h-4 w-4 shrink-0 text-emerald-300" />{bullet}</li>)}
                </ul>
              </div>
            </article>
            <aside className="space-y-4">
              <div className="rounded-3xl border border-[var(--border-neon)]/50 bg-[var(--accent)]/10 p-5">
                <div className="flex items-center gap-2 text-xs font-bold text-[var(--accent-cyan)]"><CircleHelp className="h-4 w-4" />Consejo útil</div>
                <p className="mt-3 text-sm leading-6 text-slate-200">{current.tip}</p>
              </div>
              <div className="rounded-3xl border border-white/10 bg-black/15 p-5">
                <div className="flex items-center gap-2 text-xs font-bold text-white"><Wifi className="h-4 w-4 text-[var(--accent-cyan)]" />Recordatorio</div>
                <p className="mt-3 text-xs leading-6 text-slate-400">Las funciones en línea requieren conectividad. Los permisos, el rendimiento y la compatibilidad pueden variar entre Windows, navegador, Android y Smart TV.</p>
              </div>
              {current.tab && <button type="button" onClick={() => { onNavigate(current.tab!, current.settingsView); onClose(); }} className="tv-focus flex w-full items-center justify-center gap-2 rounded-2xl border border-[var(--border-neon)] px-4 py-3 text-xs font-bold text-white transition hover:bg-white/10"><PageIcon className="h-4 w-4 text-[var(--accent-cyan)]" />Abrir esta sección</button>}
            </aside>
          </div>
        </div>

        <div className="flex items-center justify-between gap-3 border-t border-[var(--border-subtle)] bg-black/15 px-6 py-4 sm:px-8">
          <button type="button" onClick={() => setPage((value) => Math.max(0, value - 1))} disabled={page === 0} className="tv-focus inline-flex items-center gap-2 rounded-xl border border-white/20 px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-40"><ArrowLeft className="h-4 w-4" />Anterior</button>
          <div className="hidden items-center gap-1.5 sm:flex" aria-label="Páginas de la guía">
            {GUIDE_PAGES.map((item, index) => <span key={item.title} className={`h-1.5 rounded-full transition-all ${index === page ? 'w-7 bg-[var(--accent-cyan)]' : index < page ? 'w-3 bg-emerald-400/70' : 'w-3 bg-white/20'}`} />)}
          </div>
          {page < GUIDE_PAGES.length - 1 ? (
            <button type="button" onClick={() => setPage((value) => Math.min(GUIDE_PAGES.length - 1, value + 1))} className="tv-focus miltv-active-btn inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-bold">Siguiente<ArrowRight className="h-4 w-4" /></button>
          ) : (
            <button type="button" onClick={onClose} className="tv-focus miltv-active-btn inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-bold">Comenzar<Check className="h-4 w-4" /></button>
          )}
        </div>
      </section>
    </div>
  );
};
