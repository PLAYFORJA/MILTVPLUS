import React, { useState } from 'react';
import { Lock, ShieldCheck, X } from 'lucide-react';

interface PinGateModalProps {
  expectedPin: string;
  onUnlock: () => void;
  onCancel: () => void;
}

export const PinGateModal: React.FC<PinGateModalProps> = ({
  expectedPin,
  onUnlock,
  onCancel,
}) => {
  const [pin, setPin] = useState('');
  const [ageConfirmed, setAgeConfirmed] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!ageConfirmed) {
      setError('Debes confirmar que eres mayor de 18 años.');
      return;
    }
    if (pin !== expectedPin) {
      setError('PIN incorrecto. El PIN predeterminado es 1818.');
      setPin('');
      return;
    }
    setError(null);
    onUnlock();
  };

  const appendDigit = (digit: string) => {
    if (pin.length < 4) {
      setPin((prev) => prev + digit);
      setError(null);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="pin-gate-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
    >
      <div className="w-full max-w-md rounded-xl border border-slate-800 bg-[#131822] p-6">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-slate-800 text-blue-400">
              <Lock className="h-5 w-5" />
            </div>
            <div>
              <h2 id="pin-gate-title" className="font-display text-lg font-bold text-white">
                Control Parental · Sección +18
              </h2>
              <p className="text-xs text-slate-400">
                Introduce el PIN de acceso (predeterminado: <span className="font-mono">1818</span>)
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onCancel}
            aria-label="Cerrar"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-6 space-y-5">
          <div>
            <label htmlFor="parental-pin-input" className="block text-xs font-medium text-slate-300">
              PIN de 4 dígitos
            </label>
            <input
              id="parental-pin-input"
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
              className="mt-1.5 w-full rounded-lg border border-slate-700 bg-[#0B0E14] px-4 py-3 text-center font-mono text-2xl tracking-[0.6em] text-white focus:border-blue-500 focus:outline-none"
            />
          </div>

          {/* Smart TV friendly numeric keypad */}
          <div className="grid grid-cols-3 gap-2">
            {['1', '2', '3', '4', '5', '6', '7', '8', '9', 'Borrar', '0', 'Limpiar'].map(
              (keyLabel) => (
                <button
                  key={keyLabel}
                  type="button"
                  onClick={() => {
                    if (keyLabel === 'Borrar') {
                      setPin((prev) => prev.slice(0, -1));
                    } else if (keyLabel === 'Limpiar') {
                      setPin('');
                    } else {
                      appendDigit(keyLabel);
                    }
                  }}
                  className="rounded-lg border border-slate-800 bg-[#0B0E14] py-2.5 text-sm font-medium text-slate-200 transition-colors hover:border-slate-600 hover:bg-slate-800"
                >
                  {keyLabel}
                </button>
              )
            )}
          </div>

          <label className="flex cursor-pointer items-start gap-3 rounded-lg border border-slate-800 bg-[#0B0E14] p-3 text-xs text-slate-300">
            <input
              type="checkbox"
              checked={ageConfirmed}
              onChange={(e) => {
                setAgeConfirmed(e.target.checked);
                setError(null);
              }}
              className="mt-0.5 h-4 w-4 rounded border-slate-600 accent-blue-600"
            />
            <span>Confirmo que soy mayor de 18 años y deseo desbloquear la sección para adultos.</span>
          </label>

          {error && (
            <p role="alert" className="text-xs font-medium text-red-400">
              {error}
            </p>
          )}

          <div className="flex items-center justify-end gap-3 pt-1">
            <button
              type="button"
              onClick={onCancel}
              className="rounded-lg border border-slate-700 px-4 py-2 text-xs font-medium text-slate-300 hover:bg-slate-800"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-5 py-2 text-xs font-semibold text-white hover:bg-blue-500"
            >
              <ShieldCheck className="h-4 w-4" />
              <span>Desbloquear</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
