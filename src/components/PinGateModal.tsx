import React, { useState } from 'react';
import { Lock, ShieldCheck, X } from 'lucide-react';

interface PinGateModalProps {
  onVerifyPin: (pin: string) => Promise<{ valid: boolean; error?: string }>;
  onUnlock: () => void;
  onCancel: () => void;
}

export const PinGateModal: React.FC<PinGateModalProps> = ({
  onVerifyPin,
  onUnlock,
  onCancel,
}) => {
  const [pin, setPin] = useState('');
  const [ageConfirmed, setAgeConfirmed] = useState(() => {
    try {
      return window.localStorage.getItem('miltvplus_adult_consent_v1') === 'accepted';
    } catch {
      return false;
    }
  });
  const [error, setError] = useState<string | null>(null);
  const [isVerifying, setIsVerifying] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ageConfirmed) {
      setError('Debes confirmar que eres mayor de 18 años.');
      return;
    }
    if (!/^\d{4}$/.test(pin) || isVerifying) return;
    setIsVerifying(true);
    try {
      const result = await onVerifyPin(pin);
      if (!result.valid) {
        setError(result.error || 'PIN incorrecto o acceso temporalmente bloqueado.');
        setPin('');
        return;
      }
      setError(null);
      try {
        window.localStorage.setItem('miltvplus_adult_consent_v1', 'accepted');
      } catch {
        // The consent remains valid for this session if browser storage is unavailable.
      }
      onUnlock();
    } catch {
      setError('No se pudo verificar el PIN. Intentá nuevamente.');
    } finally {
      setIsVerifying(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="pin-gate-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
    >
      <div className="miltv-panel w-full max-w-md rounded-2xl p-6">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--border-neon)] bg-[#06183b] text-[var(--accent-cyan)]">
              <Lock className="h-5 w-5" />
            </div>
            <div>
              <h2 id="pin-gate-title" className="font-display text-lg font-bold text-white">
                Bloqueo de Contenido · +18
              </h2>
              <p className="text-xs text-[var(--text-secondary)]">
                Introduce el PIN parental configurado en los ajustes de privacidad.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onCancel}
            aria-label="Cerrar"
            className="rounded-lg p-1.5 text-slate-300 hover:bg-white/10"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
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
            className="w-full rounded-xl border border-[var(--border-neon)] bg-[#040B1A] px-4 py-3 text-center font-mono text-2xl tracking-[0.6em] text-white"
          />

          <div className="grid grid-cols-3 gap-2">
            {['1', '2', '3', '4', '5', '6', '7', '8', '9', 'Borrar', '0', 'Limpiar'].map(
              (key) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => {
                    if (key === 'Borrar') setPin((p) => p.slice(0, -1));
                    else if (key === 'Limpiar') setPin('');
                    else if (pin.length < 4) setPin((p) => p + key);
                  }}
                  className="tv-focus rounded-xl border border-[var(--border-subtle)] bg-[#040B1A]/75 py-2 text-sm font-semibold text-white hover:border-[var(--border-neon)]"
                >
                  {key}
                </button>
              )
            )}
          </div>

          <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-[var(--border-subtle)] bg-[#040B1A]/75 p-3 text-xs text-slate-200">
            <input
              type="checkbox"
              checked={ageConfirmed}
              onChange={(e) => {
                setAgeConfirmed(e.target.checked);
                if (!e.target.checked) {
                  try {
                    window.localStorage.removeItem('miltvplus_adult_consent_v1');
                  } catch {
                    // Browser storage can be disabled.
                  }
                }
                setError(null);
              }}
              className="mt-0.5 h-4 w-4 accent-[var(--accent-bright)]"
            />
            <span>Declaro que soy mayor de 18 años, entiendo que este espacio puede incluir contenido para adultos y acepto acceder bajo mi responsabilidad. La confirmación se conserva en este dispositivo.</span>
          </label>

          <p className="text-[10px] leading-relaxed text-[var(--text-secondary)]">Esta declaración y el PIN son controles internos de la aplicación; no constituyen una verificación legal de edad.</p>

          {error && <p className="text-xs font-semibold text-red-400">{error}</p>}

          <div className="flex justify-end gap-3">
            <button
              type="button"
              onClick={onCancel}
              className="rounded-xl border border-[var(--border-subtle)] px-4 py-2 text-xs font-semibold text-slate-300"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={isVerifying || pin.length !== 4 || !ageConfirmed}
              className="inline-flex items-center gap-2 rounded-xl miltv-active-btn px-5 py-2 text-xs font-semibold text-white"
            >
              <ShieldCheck className="h-4 w-4" />
              <span>{isVerifying ? 'Verificando…' : 'Desbloquear'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
