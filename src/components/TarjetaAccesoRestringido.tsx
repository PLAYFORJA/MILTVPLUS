import { ArrowRight, ShieldAlert } from 'lucide-react';

interface TarjetaAccesoRestringidoProps {
  parentalLockEnabled: boolean;
  isUnlocked: boolean;
  privateCount: number;
  onEntrarZonaPrivada: () => void;
  onBloquear: () => void;
}

export function TarjetaAccesoRestringido({
  parentalLockEnabled,
  isUnlocked,
  privateCount,
  onEntrarZonaPrivada,
  onBloquear,
}: TarjetaAccesoRestringidoProps) {
  const locked = parentalLockEnabled && !isUnlocked;

  return (
    <>
      {/* Tarjeta destacada con estética Neón Rojo/Magenta; utiliza el flujo unificado PinGateModal (+18 + PIN) */}
      {locked ? (
        <button
          type="button"
          onClick={onEntrarZonaPrivada}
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
                Sección aislada protegida por PIN de 4 dígitos y verificación +18 ({privateCount} señales privadas)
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
    </>
  );
}

export default TarjetaAccesoRestringido;
