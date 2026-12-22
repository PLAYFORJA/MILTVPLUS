import React, { useState } from 'react';
import { ArrowLeft, ArrowRight, Baby, CircleHelp, Film, Info, Mail, Radio, ShieldCheck, Sparkles, Trophy, Tv } from 'lucide-react';
import { BrandLogo } from './BrandLogo';

interface InformationViewProps {
  onOpenAbout: () => void;
  onOpenUpdates: () => void;
}

export const InformationView: React.FC<InformationViewProps> = ({ onOpenAbout, onOpenUpdates }) => {
  const [helpOpen, setHelpOpen] = useState(false);

  return (
    <main className="information-v6" aria-label="Información de MILTVPLUS">
      <section className="information-v6-hero">
        <div className="information-v6-brand"><BrandLogo /></div>
        <div className="information-v6-copy">
          <span>INFORMACIÓN OFICIAL</span>
          <h1>MILTVPLUS</h1>
          <p>Tu entretenimiento sin límites. Un solo lugar para tus señales en vivo, deportes, radios y contenido familiar.</p>
        </div>
        <ul className="information-v6-features" aria-label="Secciones disponibles">
          <li><ShieldCheck aria-hidden="true" />Canales en Vivo</li>
          <li><ShieldCheck aria-hidden="true" />Modo Cine</li>
          <li><ShieldCheck aria-hidden="true" />Deportes</li>
          <li><ShieldCheck aria-hidden="true" />Infantil</li>
          <li><ShieldCheck aria-hidden="true" />Radios</li>
          <li><ShieldCheck aria-hidden="true" />Zona Privada (+18)</li>
        </ul>
      </section>

      <section className="information-v6-grid" aria-label="Opciones de información">
        <button type="button" className="information-v6-card tv-focus" onClick={onOpenAbout}>
          <span className="information-v6-card-icon"><Info aria-hidden="true" /></span>
          <span><strong>Acerca de</strong><p>Conocé MILTVPLUS, sus funciones y versión.</p></span>
          <ArrowRight className="information-v6-card-arrow" aria-hidden="true" />
        </button>
        <button type="button" className="information-v6-card tv-focus" onClick={onOpenUpdates}>
          <span className="information-v6-card-icon"><Sparkles aria-hidden="true" /></span>
          <span><strong>Novedades</strong><p>Consultá cambios, mejoras y actualizaciones.</p></span>
          <ArrowRight className="information-v6-card-arrow" aria-hidden="true" />
        </button>
        <button type="button" className="information-v6-card tv-focus" onClick={() => setHelpOpen((open) => !open)} aria-expanded={helpOpen}>
          <span className="information-v6-card-icon"><CircleHelp aria-hidden="true" /></span>
          <span><strong>Ayuda</strong><p>Guías de navegación, reproducción y privacidad.</p></span>
          <ArrowRight className="information-v6-card-arrow" aria-hidden="true" />
        </button>
        <a className="information-v6-card tv-focus" href="https://github.com/PLAYFORJA/MILTVPLUS/issues/new" target="_blank" rel="noopener noreferrer">
          <span className="information-v6-card-icon"><Mail aria-hidden="true" /></span>
          <span><strong>Contacto</strong><p>Reportá un problema o enviá una consulta al proyecto.</p></span>
          <ArrowRight className="information-v6-card-arrow" aria-hidden="true" />
        </a>
      </section>

      {helpOpen && (
        <section className="information-v6-help" aria-label="Centro de ayuda">
          <div className="flex items-center justify-between gap-3">
            <div><span className="text-[9px] font-black uppercase tracking-[.2em] text-[#d9b45c]">CENTRO DE AYUDA</span><h2 className="mt-1 font-display text-lg font-black text-white">¿En qué podemos ayudarte?</h2></div>
            <button type="button" className="tv-focus inline-flex items-center gap-2 rounded-xl border border-[#ffc83d]/30 px-3 py-2 text-xs font-bold text-[#f4d98d]" onClick={() => setHelpOpen(false)}><ArrowLeft className="h-4 w-4" />Volver</button>
          </div>
          <div className="information-v6-help-grid">
            <article className="information-v6-help-item"><h3><Tv className="mr-1 inline h-3.5 w-3.5 text-[#ffc83d]" />Canales en vivo</h3><p>Elegí una categoría, seleccioná el país y probá otra señal si la fuente actual no está disponible. La disponibilidad puede variar según la fuente y la región.</p></article>
            <article className="information-v6-help-item"><h3><Film className="mr-1 inline h-3.5 w-3.5 text-[#ffc83d]" />Modo Cine</h3><p>El catálogo y sus metadatos dependen del servicio configurado. La reproducción solo estará disponible cuando exista una fuente autorizada compatible.</p></article>
            <article className="information-v6-help-item"><h3><Radio className="mr-1 inline h-3.5 w-3.5 text-[#ffc83d]" />Audio y radios</h3><p>Elegí una emisora y usá los controles del reproductor. Algunas señales no ofrecen pistas alternativas de audio o subtítulos.</p></article>
            <article className="information-v6-help-item"><h3><Baby className="mr-1 inline h-3.5 w-3.5 text-[#ffc83d]" />Infantil y mando</h3><p>En Android TV y TV Box, usá las flechas para moverte, OK/Enter para seleccionar y Atrás/Escape para volver.</p></article>
            <article className="information-v6-help-item"><h3><ShieldCheck className="mr-1 inline h-3.5 w-3.5 text-[#ffc83d]" />Zona Privada (+18)</h3><p>El acceso requiere el PIN parental. Al salir de la sección o bloquear la sesión, el contenido vuelve a quedar protegido.</p></article>
            <article className="information-v6-help-item"><h3><Sparkles className="mr-1 inline h-3.5 w-3.5 text-[#ffc83d]" />Problemas de reproducción</h3><p>Comprobá tu conexión, actualizá la lista de canales y probá otra señal. Una respuesta de error de una fuente no confirma que todas las señales estén fuera de servicio.</p></article>
          </div>
        </section>
      )}
    </main>
  );
};
