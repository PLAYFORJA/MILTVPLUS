import React, { useEffect, useState } from 'react';
import { ArrowLeft, KeyRound, Lock, ShieldCheck, ShieldEllipsis, Sparkles, X } from 'lucide-react';

type PinConfigurationResult = { configured: boolean; error?: string };

interface PinGateModalProps {
  onCheckPin: () => Promise<PinConfigurationResult>;
  onCreatePin: (pin: string) => Promise<{ error?: string }>;
  onVerifyPin: (pin: string) => Promise<{ valid: boolean; error?: string }>;
  onResetPin: (pin: string) => Promise<{ error?: string }>;
  onUnlock: () => void;
  onCancel: () => void;
  onRequireAccount: () => void;
}

type GateMode = 'checking' | 'create' | 'verify' | 'reset' | 'blocked';

export const PinGateModal: React.FC<PinGateModalProps> = ({
  onCheckPin,
  onCreatePin,
  onVerifyPin,
  onResetPin,
  onUnlock,
  onCancel,
  onRequireAccount,
}) => {
  const [mode, setMode] = useState<GateMode>('checking');
  const [pin, setPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [ageConfirmed, setAgeConfirmed] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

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

  const changeMode = (next: 'verify' | 'reset') => {
    setMode(next);
    setPin('');
    setConfirmPin('');
    setError(null);
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!ageConfirmed || isSubmitting || !['create', 'verify', 'reset'].includes(mode)) return;
    if (!/^\\d{4}$/.test(pin)) {
      setError('El PIN debe tener exactamente cuatro dígitos.');
      return;
    }
    if ((mode === 'create' || mode === 'reset') && pin !== confirmPin) {
      setError('Los dos PIN no coinciden. Volvé a ingresarlos.');
      setPin('');
      setConfirmPin('');
      return;
    }

    setIsSubmitting(true);
    setError(null);
    try {
      if (mode === 'create' || mode === 'reset') {
        const result = mode === 'create' ? await onCreatePin(pin) : await onResetPin(pin);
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
    setter(value.replace(/\\D/g, '').slice(0, 4));
    setError(null);
  };

  const isPinEntry = mode === 'create' || mode === 'verify' || mode === 'reset';
  const isNewPin = mode === 'create' || mode === 'reset';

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
      className="pin-premium-overlay fixed inset-0 z-50 flex items-center justify-center overflow-y-auto p-4"
    >
      <div className="pin-premium-dialog relative my-auto w-full max-w-md overflow-hidden rounded-[28px] p-6 sm:p-7">
        <div aria-hidden="true" className="pointer-events-none absolute -right-20 -top-24 h-64 w-64 rounded-full bg-rose-500/15 blur-3xl" />
        <div aria-hidden="true" className="pointer-events-none absolute -bottom-24 -left-20 h-56 w-56 rounded-full bg-amber-400/10 blur-3xl" />
        <div className="relative">
          <div className="flex items-start justify-between gap-4">
            <div className="flex items-center gap-3.5">
              <div className="pin-premium-emblem flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl">
                {mode === 'reset' ? <KeyRound className="h-6 w-6" /> : <Lock className="h-6 w-6" />}
              </div>
              <div>
                <p className="text-[9px] font-black uppercase tracking-[0.28em] text-[#e8c98a]">MILTVPLUS · PRIVATE CLUB</p>
                <h2 id="pin-gate-title" className="mt-1 font-display text-xl font-black tracking-tight text-[#fff1dc]">
                  {mode === 'create' ? 'Activá tu acceso +18' : mode === 'verify' ? 'Acceso exclusivo' : mode === 'reset' ? 'Restablecer tu PIN' : mode === 'blocked' ? 'Acceso protegido' : 'Verificando acceso'}
                </h2>
                <p className="mt-1 text-[11px] leading-relaxed text-[#c8b7a5]">
                  {mode === 'create'
                    ? 'Es tu primera vez. Creá tu clave privada para entrar.'
                    : mode === 'verify'
                      ? 'Ingresá tu PIN para desbloquear tu espacio privado.'
                      : mode === 'reset'
                        ? 'Verificamos tu cuenta antes de reemplazar el PIN olvidado.'
                        : 'La protección de tu cuenta se comprueba de forma segura.'}
                </p>
              </div>
            </div>
            <button type="button" onClick={onCancel} aria-label="Cerrar" className="pin-premium-icon-button rounded-xl p-2 text-[#d9c8b5]">
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="mt-6 flex items-center gap-2 rounded-xl border border-[#d6b77d]/20 bg-black/25 px-3 py-2.5">
            <ShieldEllipsis className="h-4 w-4 shrink-0 text-[#e8c98a]" />
            <p className="text-[10px] leading-relaxed text-[#d7c7b5]">Acceso privado, PIN protegido en tu cuenta y bloqueo automático al salir.</p>
          </div>

          {mode === 'checking' && (
            <p role="status" className="mt-6 text-sm text-[#d7c7b5]">Verificando la configuración segura del PIN…</p>
          )}

          {mode === 'blocked' && (
            <div className="mt-5 space-y-4">
              <p role="alert" className="rounded-xl border border-amber-300/25 bg-amber-950/30 p-3 text-xs text-amber-100">{error || 'No se puede verificar tu cuenta.'}</p>
              <p className="text-xs leading-relaxed text-[#c8b7a5]">Por seguridad, no se permite entrar sin una cuenta autenticada y una comprobación válida del servidor.</p>
              <button type="button" onClick={onRequireAccount} className="pin-premium-primary w-full rounded-xl px-4 py-3 text-sm font-bold">
                Ir a mi cuenta y seguridad
              </button>
            </div>
          )}

          {isPinEntry && (
            <form onSubmit={handleSubmit} className="mt-5 space-y-4">
              {mode === 'create' && (
                <p className="rounded-xl border border-[#d6b77d]/25 bg-[#3b2b1c]/35 p-3 text-xs leading-relaxed text-[#e7d6c1]">
                  Elegí un PIN que puedas recordar. No uses claves obvias como 0000 o 1234. Se guarda como hash seguro en tu cuenta.
                </p>
              )}
              {mode === 'reset' && (
                <div className="rounded-xl border border-[#d6b77d]/25 bg-[#3b2b1c]/35 p-3">
                  <p className="text-xs font-bold text-[#f3dfbd]">Recuperación verificada</p>
                  <p className="mt-1 text-[11px] leading-relaxed text-[#c8b7a5]">El servidor valida tu sesión y el segundo factor si tu cuenta tiene TOTP activado. Si falta esa verificación, el PIN anterior se conserva y no se permite el cambio.</p>
                </div>
              )}
              <label className="block space-y-2">
                <span className="text-[11px] font-bold text-[#ead8c2]">{isNewPin ? 'Nuevo PIN · 4 dígitos' : 'Tu PIN personal'}</span>
                <input
                  type="password"
                  inputMode="numeric"
                  autoComplete="off"
                  maxLength={4}
                  value={pin}
                  onChange={(event) => updateDigits(event.target.value, setPin)}
                  placeholder="••••"
                  autoFocus
                  className="pin-premium-input w-full rounded-2xl px-4 py-4 text-center font-mono text-3xl tracking-[0.7em] text-[#fff3df]"
                />
              </label>
              {isNewPin && (
                <label className="block space-y-2">
                  <span className="text-[11px] font-bold text-[#ead8c2]">Confirmá el nuevo PIN</span>
                  <input
                    type="password"
                    inputMode="numeric"
                    autoComplete="off"
                    maxLength={4}
                    value={confirmPin}
                    onChange={(event) => updateDigits(event.target.value, setConfirmPin)}
                    placeholder="••••"
                    className="pin-premium-input w-full rounded-2xl px-4 py-4 text-center font-mono text-3xl tracking-[0.7em] text-[#fff3df]"
                  />
                </label>
              )}

              <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-[#d6b77d]/20 bg-black/20 p-3 text-[11px] leading-relaxed text-[#d7c7b5]">
                <input type="checkbox" checked={ageConfirmed} onChange={(event) => setAgeConfirmed(event.target.checked)} className="mt-0.5 h-4 w-4 accent-amber-300" />
                <span>Confirmo que soy mayor de 18 años y autorizo el acceso a esta sección.</span>
              </label>

              {error && <p role="alert" className="rounded-xl border border-rose-400/25 bg-rose-950/30 p-3 text-xs font-semibold text-rose-200">{error}</p>}

              <button
                type="submit"
                disabled={isSubmitting || !ageConfirmed || pin.length !== 4 || (isNewPin && confirmPin.length !== 4)}
                className="pin-premium-primary inline-flex w-full items-center justify-center gap-2 rounded-xl px-5 py-3.5 text-sm font-black disabled:cursor-not-allowed disabled:opacity-45"
              >
                <ShieldCheck className="h-4 w-4" />
                <span>{isSubmitting ? 'Verificando…' : mode === 'create' ? 'Crear PIN y entrar' : mode === 'reset' ? 'Guardar nuevo PIN' : 'Desbloquear mi espacio'}</span>
              </button>

              {mode === 'verify' && (
                <button type="button" onClick={() => changeMode('reset')} className="pin-premium-recovery flex w-full items-center justify-center gap-2 rounded-xl px-4 py-3 text-xs font-bold">
                  <KeyRound className="h-4 w-4" />
                  Olvidé mi PIN · Restablecer
                </button>
              )}
              {mode === 'reset' && (
                <button type="button" onClick={() => changeMode('verify')} className="flex w-full items-center justify-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold text-[#d7c7b5] hover:text-white">
                  <ArrowLeft className="h-3.5 w-3.5" />
                  Volver al ingreso del PIN
                </button>
              )}
              {mode === 'create' && <p className="text-center text-[10px] text-[#b8a58f]"><Sparkles className="mr-1 inline h-3 w-3 text-[#e8c98a]" />Tu espacio privado quedará protegido por este PIN.</p>}
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
