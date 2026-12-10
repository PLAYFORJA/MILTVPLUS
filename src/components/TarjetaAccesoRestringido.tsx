import React, { useEffect, useState } from 'react';
import { ArrowRight, ShieldAlert } from 'lucide-react';

interface TarjetaAccesoRestringidoProps {
  onVerifyPin: (pin: string) => Promise<{ valid: boolean; error?: string }>;
  parentalLockEnabled: boolean;
  isUnlocked: boolean;
  privateCount: number;
  onDesbloquear: () => void;
  onEntrarZonaPrivada: () => void;
  onBloquear: () => void;
}

export function TarjetaAccesoRestringido({
  onVerifyPin,
  parentalLockEnabled,
  isUnlocked,
  privateCount,
  onDesbloquear,
  onEntrarZonaPrivada,
  onBloquear,
}: TarjetaAccesoRestringidoProps) {
  const [mostrarModal, setMostrarModal] = useState(false);
  const [pin, setPin] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isVerifying, setIsVerifying] = useState(false);

  const locked = parentalLockEnabled && !isUnlocked;

  useEffect(() => {
    if (!mostrarModal) return;
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMostrarModal(false);
        setPin('');
        setError(null);
      }
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [mostrarModal]);

  const manejarValidacion = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!/^\d{4}$/.test(pin) || isVerifying) return;
    setIsVerifying(true);
    try {
      const result = await onVerifyPin(pin);
      if (result.valid) {
        setError(null);
        setPin('');
        setMostrarModal(false);
        onDesbloquear();
      } else {
        setError(result.error || 'PIN incorrecto o acceso temporalmente bloqueado.');
        setPin('');
      }
    } catch {
      setError('No se pudo verificar el PIN. Intentá nuevamente.');
    } finally {
      setIsVerifying(false);
    }
  };

  return (
    <>
      {/* Tarjeta destacada con estética Neón Rojo/Magenta */}
      {locked ? (
        <button
          type="button"
          onClick={() => {
            setError(null);
            setPin('');
            setMostrarModal(true);
          }}
          className="tv-focus group relative w-full cursor-pointer overflow-hidden rounded-2xl border border-rose-500/50 bg-gradient-to-br from-[#1a0510] via-[#2b0818] to-[#0d0a1a] p-6 text-left shadow-[0_0_25px_rgba(244,63,94,0.25)] transition-all duration-300 hover:scale-[1.01] hover:border-rose-400 hover:shadow-[0_0_35px_rgba(244,63,94,0.5)]"
        >
          <div className="flex items-center justify-between gap-4">
            <div>
              <span className="inline-block rounded-full border border-rose-500/40 bg-rose-500/20 px-3 py-1 text-xs font-bold tracking-wider text-rose-300 uppercase">
                Acceso Restringido • +18
              </span>
              <h3 className="mt-3 text-2xl font-extrabold tracking-tight text-white">
                ZONA PRIVADA
              </h3>
              <p className="mt-1 text-sm text-rose-200/70">
                Sección aislada protegida por PIN de 4 dígitos ({privateCount} señales privadas)
              </p>
            </div>

            <div
              aria-hidden="true"
              className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl border border-rose-500/40 bg-rose-950/60 text-2xl shadow-[0_0_15px_rgba(244,63,94,0.4)] transition-colors group-hover:bg-rose-600/30"
            >
              🔒
            </div>
          </div>
        </button>
      ) : (
        <div className="relative overflow-hidden rounded-2xl border border-rose-500/50 bg-gradient-to-br from-[#1a0510] via-[#2b0818] to-[#0d0a1a] p-6 shadow-[0_0_25px_rgba(244,63,94,0.25)]">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <span className="inline-block rounded-full border border-fuchsia-400/50 bg-fuchsia-500/20 px-3 py-1 text-xs font-bold tracking-wider text-fuchsia-200 uppercase">
                Sesión Habilitada • +18
              </span>
              <h3 className="mt-3 text-2xl font-extrabold tracking-tight text-white">
                ZONA PRIVADA
              </h3>
              <p className="mt-1 text-sm text-rose-200/75">
                Acceso desbloqueado · {privateCount} canales y enlaces privados listos
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={onEntrarZonaPrivada}
                className="tv-focus inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-rose-600 to-pink-600 px-5 py-2.5 text-xs font-bold text-white shadow-[0_0_18px_rgba(244,63,94,0.45)] transition hover:from-rose-500 hover:to-pink-500"
              >
                <span>Entrar a Zona Privada (+18)</span>
                <ArrowRight className="h-4 w-4" />
              </button>

              {parentalLockEnabled && (
                <button
                  type="button"
                  onClick={onBloquear}
                  className="tv-focus inline-flex items-center gap-2 rounded-xl border border-rose-500/50 bg-rose-950/70 px-4 py-2.5 text-xs font-semibold text-rose-200 transition hover:bg-rose-600/30"
                >
                  <ShieldAlert className="h-4 w-4 text-rose-400" />
                  <span>Bloquear +18</span>
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Modal de verificación de PIN conectado a app_settings.parental_pin */}
      {mostrarModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="zona-privada-pin-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-md"
        >
          <div className="w-full max-w-sm rounded-2xl border border-rose-500/50 bg-[#0b1120] p-6 text-center shadow-[0_0_40px_rgba(244,63,94,0.3)]">
            <h4 id="zona-privada-pin-title" className="text-xl font-bold text-white">
              Ingresá tu PIN
            </h4>
            <p className="mt-1 text-xs text-slate-400">
              Se requiere autorización para acceder a Zona Privada (+18)
            </p>

            <form onSubmit={manejarValidacion} className="mt-5">
              <input
                type="password"
                inputMode="numeric"
                maxLength={4}
                value={pin}
                onChange={(e) => {
                  setPin(e.target.value.replace(/\D/g, '').slice(0, 4));
                  setError(null);
                }}
                placeholder="••••"
                autoFocus
                className="w-full rounded-xl border border-rose-500/40 bg-slate-900/90 py-3 text-center text-2xl tracking-[0.5em] text-white outline-none focus:border-rose-400 focus:shadow-[0_0_15px_rgba(244,63,94,0.4)]"
              />
              {error && (
                <p className="mt-2 text-xs font-medium text-rose-400">{error}</p>
              )}

              <div className="mt-6 flex gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setMostrarModal(false);
                    setPin('');
                    setError(null);
                  }}
                  className="tv-focus w-1/2 rounded-xl border border-slate-700 bg-slate-800/60 py-2.5 text-sm font-semibold text-slate-300 hover:bg-slate-800"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={isVerifying || pin.length !== 4}
                  className="tv-focus w-1/2 rounded-xl bg-gradient-to-r from-rose-600 to-pink-600 py-2.5 text-sm font-bold text-white shadow-[0_0_15px_rgba(244,63,94,0.4)] hover:from-rose-500 hover:to-pink-500"
                >
                  {isVerifying ? 'Verificando…' : 'Entrar'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}

export default TarjetaAccesoRestringido;
