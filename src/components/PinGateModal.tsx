import React, { useEffect, useState } from 'react';
import { Lock, ShieldCheck, X } from 'lucide-react';

type PinConfigurationResult = { configured: boolean; error?: string };

interface PinGateModalProps {
  onCheckPin: () => Promise<PinConfigurationResult>;
  onCreatePin: (pin: string) => Promise<{ error?: string }>;
  onVerifyPin: (pin: string) => Promise<{ valid: boolean; error?: string }>;
  onUnlock: () => void;
  onCancel: () => void;
  onRequireAccount: () => void;
  onForgotPin: () => Promise<{ error?: string; message?: string }>;
}

type GateMode = 'checking' | 'create' | 'verify' | 'blocked';

export const PinGateModal: React.FC<PinGateModalProps> = ({
  onCheckPin,
  onCreatePin,
  onVerifyPin,
  onUnlock,
  onCancel,
  onRequireAccount,
  onForgotPin,
}) => {
  const [mode, setMode] = useState<GateMode>('checking');
  const [pin, setPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [ageConfirmed, setAgeConfirmed] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [recoveryBusy, setRecoveryBusy] = useState(false);
  const [recoveryMessage, setRecoveryMessage] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    void onCheckPin()
      .then((result) => {
        if (!active) return;
        if (result.error) {
          setError(result.error);
          setMode('blocked');
          return;
        }
        setMode(result.configured ? 'verify' : 'create');
      })
      .catch(() => {
        if (!active) return;
        setError('No se pudo comprobar el PIN con el servidor. La Zona Privada permanece cerrada.');
        setMode('blocked');
      });
    return () => { active = false; };
  }, [onCheckPin]);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!ageConfirmed || isSubmitting || mode === 'checking' || mode === 'blocked') return;
    if (!/^\d{4}$/.test(pin)) {
      setError('El PIN debe tener exactamente cuatro dígitos.');
      return;
    }
    if (mode === 'create' && pin !== confirmPin) {
      setError('Los dos PIN no coinciden. Volvé a ingresarlos.');
      setPin('');
      setConfirmPin('');
      return;
    }

    setIsSubmitting(true);
    setError(null);
    try {
      if (mode === 'create') {
        const result = await onCreatePin(pin);
        if (result.error) {
          setError(result.error);
          setPin('');
          setConfirmPin('');
          return;
        }
      } else {
        const result = await onVerifyPin(pin);
        if (!result.valid) {
          setError(result.error || 'PIN incorrecto o acceso temporalmente bloqueado.');
          setPin('');
          return;
        }
      }
      onUnlock();
    } catch {
      setError('No se pudo completar la verificación segura. Intentá nuevamente.');
      setPin('');
      setConfirmPin('');
    } finally {
      setIsSubmitting(false);
    }
  };

  const updateDigits = (value: string, setter: (next: string) => void) => {
    setter(value.replace(/\D/g, '').slice(0, 4));
    setError(null);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="pin-gate-title"
      onKeyDown={(event) => {
        if (event.key === 'Escape' || event.key === 'BrowserBack' || event.key === 'GoBack') {
          event.preventDefault();
          event.stopPropagation();
          onCancel();
        }
      }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4 backdrop-blur-sm"
    >
      <div className="miltv-panel w-full max-w-md rounded-2xl p-6">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--border-neon)] bg-[#06183b] text-[var(--accent-cyan)]">
              <Lock className="h-5 w-5" />
            </div>
            <div>
              <h2 id="pin-gate-title" className="font-display text-lg font-bold text-white">
                Protección obligatoria · +18
              </h2>
              <p className="text-xs text-[var(--text-secondary)]">
                {mode === 'create'
                  ? 'Creá tu PIN personal para habilitar esta sección.'
                  : mode === 'verify'
                    ? 'Ingresá tu PIN personal para continuar.'
                    : 'Comprobando la protección de tu cuenta…'}
              </p>
            </div>
          </div>
          <button type="button" onClick={onCancel} aria-label="Cerrar" className="rounded-lg p-1.5 text-slate-300 hover:bg-white/10">
            <X className="h-4 w-4" />
          </button>
        </div>

        {mode === 'checking' && (
          <p role="status" className="mt-5 text-sm text-[var(--text-secondary)]">Verificando la configuración segura del PIN…</p>
        )}

        {mode === 'blocked' && (
          <div className="mt-5 space-y-3">
            <p role="alert" className="text-sm text-amber-300">{error || 'No se puede verificar tu cuenta.'}</p>
            <p className="text-xs text-[var(--text-secondary)]">Por seguridad, no se permite entrar sin una cuenta autenticada y una comprobación válida del servidor.</p>
            <button type="button" onClick={onRequireAccount} className="w-full rounded-xl miltv-active-btn px-4 py-3 text-sm font-semibold text-white">
              Ir a mi cuenta y seguridad
            </button>
          </div>
        )}

        {(mode === 'create' || mode === 'verify') && (
          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            {mode === 'create' && (
              <p className="rounded-xl border border-[var(--border-neon)]/50 bg-[#06183b]/60 p-3 text-xs leading-relaxed text-slate-200">
                Este PIN será personal y se guardará protegido en tu cuenta. No se puede omitir este paso ni usar un PIN predeterminado.
              </p>
            )}
            <label className="block space-y-1.5">
              <span className="text-xs font-semibold text-slate-200">{mode === 'create' ? 'Elegí un PIN de 4 dígitos' : 'PIN personal'}</span>
              <input
                type="password"
                inputMode="numeric"
                autoComplete="off"
                maxLength={4}
                value={pin}
                onChange={(event) => updateDigits(event.target.value, setPin)}
                placeholder="••••"
                autoFocus
                className="w-full rounded-xl border border-[var(--border-neon)] bg-[#040B1A] px-4 py-3 text-center font-mono text-2xl tracking-[0.6em] text-white"
              />
            </label>
            {mode === 'create' && (
              <label className="block space-y-1.5">
                <span className="text-xs font-semibold text-slate-200">Confirmá tu PIN</span>
                <input
                  type="password"
                  inputMode="numeric"
                  autoComplete="off"
                  maxLength={4}
                  value={confirmPin}
                  onChange={(event) => updateDigits(event.target.value, setConfirmPin)}
                  placeholder="••••"
                  className="w-full rounded-xl border border-[var(--border-neon)] bg-[#040B1A] px-4 py-3 text-center font-mono text-2xl tracking-[0.6em] text-white"
                />
              </label>
            )}

            <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-[var(--border-subtle)] bg-[#040B1A]/75 p-3 text-xs text-slate-200">
              <input type="checkbox" checked={ageConfirmed} onChange={(event) => setAgeConfirmed(event.target.checked)} className="mt-0.5 h-4 w-4 accent-[var(--accent-bright)]" />
              <span>Confirmo que soy mayor de 18 años y autorizo el acceso a esta sección.</span>
            </label>

            {mode === 'verify' && (
              <div className="space-y-2">
                <button type="button" disabled={recoveryBusy} onClick={async () => {
                  setRecoveryBusy(true);
                  setRecoveryMessage(null);
                  try {
                    const result = await onForgotPin();
                    setRecoveryMessage(result.error || result.message || 'Revisá el correo de tu cuenta.');
                  } catch {
                    setRecoveryMessage('No se pudo solicitar la recuperación del PIN.');
                  } finally {
                    setRecoveryBusy(false);
                  }
                }} className="text-xs font-semibold text-[var(--accent-cyan)] underline underline-offset-4 disabled:opacity-50">
                  {recoveryBusy ? 'Enviando enlace…' : '¿Olvidaste tu PIN? Recuperarlo por correo'}
                </button>
                {recoveryMessage && <p role="status" className="text-xs text-slate-300">{recoveryMessage}</p>}
              </div>
            )}
            {error && <p role="alert" className="text-xs font-semibold text-red-400">{error}</p>}

            <div className="flex justify-end gap-3">
              <button type="button" onClick={onCancel} className="rounded-xl border border-[var(--border-subtle)] px-4 py-2 text-xs font-semibold text-slate-300">
                Cancelar
              </button>
              <button
                type="submit"
                disabled={isSubmitting || !ageConfirmed || pin.length !== 4 || (mode === 'create' && confirmPin.length !== 4)}
                className="inline-flex items-center gap-2 rounded-xl miltv-active-btn px-5 py-2 text-xs font-semibold text-white disabled:opacity-50"
              >
                <ShieldCheck className="h-4 w-4" />
                <span>{isSubmitting ? 'Guardando…' : mode === 'create' ? 'Crear PIN y entrar' : 'Desbloquear'}</span>
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
