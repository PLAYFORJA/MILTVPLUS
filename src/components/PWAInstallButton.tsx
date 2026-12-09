import React, { useState } from 'react';
import { Download } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

export const PWAInstallButton: React.FC = () => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={install}
        className="tv-focus inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-semibold text-white miltv-active-btn transition"
      >
        <Download className="h-3.5 w-3.5" />
        <span className="whitespace-nowrap">Instalar App</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className="tv-focus inline-flex items-center gap-2 rounded-xl border border-[var(--border-neon)] bg-[var(--bg-card)] px-3 py-1.5 text-xs font-medium text-white"
        >
          <Download className="h-3.5 w-3.5 text-[var(--accent-cyan)]" />
          <span className="whitespace-nowrap">Instalar en iOS</span>
        </button>

        {showIOSGuide && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
            <div className="miltv-panel w-full max-w-sm rounded-2xl p-6">
              <h3 className="font-display text-lg font-bold text-white">
                Instalar MILTVPLUS en iPhone / iPad
              </h3>
              <p className="mt-2 text-sm text-[var(--text-secondary)]">
                1. Pulsa el botón <strong>Compartir</strong> en Safari.
                <br />
                2. Selecciona <strong>Añadir a pantalla de inicio</strong>.
              </p>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="mt-5 w-full rounded-xl py-2.5 text-sm font-semibold miltv-active-btn"
              >
                Cerrar
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};
