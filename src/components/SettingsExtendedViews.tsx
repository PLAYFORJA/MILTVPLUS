import React, { useEffect, useRef, useState } from 'react';
import { ArrowLeft, HardDrive, PlayCircle } from 'lucide-react';
import {
  DEFAULT_PLAYBACK_PREFERENCES,
  type PlaybackPreferences,
} from '../utils/playbackPreferences';
import {
  loadPlaybackPreferencesLocal,
  savePlaybackPreferencesLocal,
} from '../lib/localState';
import { createSerializedWriter } from '../utils/serializedPreferenceWriter';

type SettingsExtendedView = 'reproduccion' | 'almacenamiento';

interface SettingsExtendedViewsProps {
  view: SettingsExtendedView;
  onBack: () => void;
}

function formatBytes(value: number): string {
  if (!Number.isFinite(value) || value < 0) return '—';
  if (value < 1024) return `${Math.round(value)} B`;
  const units = ['KB', 'MB', 'GB', 'TB'];
  let size = value / 1024;
  let unit = 0;
  while (size >= 1024 && unit < units.length - 1) {
    size /= 1024;
    unit += 1;
  }
  return `${size.toFixed(1)} ${units[unit]}`;
}

export const SettingsExtendedViews: React.FC<SettingsExtendedViewsProps> = ({ view, onBack }) => {
  const [preferences, setPreferences] = useState<PlaybackPreferences>(DEFAULT_PLAYBACK_PREFERENCES);
  const preferencesRef = useRef<PlaybackPreferences>(DEFAULT_PLAYBACK_PREFERENCES);
  const saveQueueRef = useRef(createSerializedWriter(savePlaybackPreferencesLocal));
  const saveRevisionRef = useRef(0);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [storage, setStorage] = useState<{ usage: number; quota: number } | null>(null);

  useEffect(() => {
    let active = true;
    void loadPlaybackPreferencesLocal().then((value) => {
      if (active) {
        preferencesRef.current = value;
        setPreferences(value);
      }
    });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (view !== 'almacenamiento' || !navigator.storage?.estimate) return;
    let active = true;
    void navigator.storage.estimate().then((estimate) => {
      if (!active) return;
      setStorage({
        usage: estimate.usage ?? 0,
        quota: estimate.quota ?? 0,
      });
    }).catch(() => setStorage(null));
    return () => { active = false; };
  }, [view]);

  const updatePreferences = async (patch: Partial<PlaybackPreferences>) => {
    // Merge against the latest snapshot: rapid remote-control changes must not
    // overwrite a different preference before React renders the next frame.
    const next = { ...preferencesRef.current, ...patch };
    preferencesRef.current = next;
    setPreferences(next);
    const revision = ++saveRevisionRef.current;
    setSaving(true);
    setMessage(null);
    try {
      await saveQueueRef.current(next);
      if (revision === saveRevisionRef.current) setMessage('Preferencias guardadas en este dispositivo.');
    } catch {
      if (revision === saveRevisionRef.current) {
        setMessage('No se pudieron guardar las preferencias locales. Revisá el espacio disponible e intentá nuevamente.');
      }
    } finally {
      if (revision === saveRevisionRef.current) setSaving(false);
    }
  };

  const title = view === 'reproduccion' ? 'Reproducción' : 'Almacenamiento';
  const Icon = view === 'reproduccion' ? PlayCircle : HardDrive;

  return (
    <section className="pb-20 md:pb-6">
      <div className="miltv-panel space-y-6 rounded-3xl p-6 sm:p-8">
        <div className="flex items-center gap-4">
          <button
            type="button"
            onClick={onBack}
            aria-label="Volver a Configuración"
            className="tv-focus flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--border-neon)] bg-[var(--bg-card)] text-white hover:bg-white/10"
          >
            <ArrowLeft className="h-5 w-5" />
          </button>
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-[var(--border-neon)] bg-[var(--bg-card)] text-[var(--accent-cyan)]">
            <Icon className="h-6 w-6" />
          </div>
          <div>
            <h1 className="font-display text-2xl font-bold text-[var(--text-primary)]">{title}</h1>
            <p className="text-xs text-[var(--text-secondary)]">
              {view === 'reproduccion'
                ? 'Calidad, velocidad, audio y subtítulos'
                : 'Datos guardados en este equipo'}
            </p>
          </div>
        </div>

        {view === 'reproduccion' ? (
          <div className="grid gap-5 sm:grid-cols-2">
            <label className="space-y-2 text-sm font-semibold text-[var(--text-primary)]">
              <span>Calidad de video</span>
              <select
                value={preferences.playbackQuality}
                onChange={(event) => void updatePreferences({
                  playbackQuality: event.target.value as PlaybackPreferences['playbackQuality'],
                })}
                className="tv-focus w-full rounded-xl border border-[var(--border-subtle)] bg-[#07101e] px-3 py-3 text-sm text-white"
              >
                <option value="auto">Automática</option>
                <option value="1080p">1080p</option>
                <option value="720p">720p</option>
                <option value="480p">480p</option>
              </select>
            </label>

            <label className="space-y-2 text-sm font-semibold text-[var(--text-primary)]">
              <span>Velocidad de reproducción</span>
              <select
                value={String(preferences.playbackSpeed)}
                onChange={(event) => void updatePreferences({
                  playbackSpeed: Number(event.target.value) as PlaybackPreferences['playbackSpeed'],
                })}
                className="tv-focus w-full rounded-xl border border-[var(--border-subtle)] bg-[#07101e] px-3 py-3 text-sm text-white"
              >
                <option value="0.5">0,5×</option>
                <option value="0.75">0,75×</option>
                <option value="1">1× · Normal</option>
                <option value="1.25">1,25×</option>
                <option value="1.5">1,5×</option>
                <option value="2">2×</option>
              </select>
            </label>

            <label className="space-y-2 text-sm font-semibold text-[var(--text-primary)]">
              <span>Idioma de audio preferido</span>
              <select
                value={preferences.audioLanguage}
                onChange={(event) => void updatePreferences({
                  audioLanguage: event.target.value as PlaybackPreferences['audioLanguage'],
                })}
                className="tv-focus w-full rounded-xl border border-[var(--border-subtle)] bg-[#07101e] px-3 py-3 text-sm text-white"
              >
                <option value="Español">Español</option>
                <option value="English">English</option>
                <option value="Português">Português</option>
                <option value="Original">Original</option>
              </select>
            </label>

            <div className="space-y-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-4 text-sm font-semibold text-[var(--text-primary)] sm:col-span-2">
              <div className="flex items-center justify-between gap-3">
                <span>Volumen preferido</span>
                <strong className="font-mono text-[var(--accent-cyan)]">{preferences.volume}%</strong>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                step={1}
                value={preferences.volume}
                onChange={(event) => void updatePreferences({ volume: Number(event.target.value) })}
                aria-label="Volumen preferido"
                className="tv-focus w-full accent-[var(--accent-cyan)]"
              />
            </div>

            <label className="flex cursor-pointer items-center justify-between gap-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-4 text-sm font-semibold text-[var(--text-primary)] sm:col-span-2">
              <span>Iniciar la reproducción en silencio</span>
              <input
                type="checkbox"
                checked={preferences.muted}
                onChange={(event) => void updatePreferences({ muted: event.target.checked })}
                className="h-5 w-5 accent-[var(--accent-cyan)]"
              />
            </label>

            <label className="space-y-2 text-sm font-semibold text-[var(--text-primary)]">
              <span>Idioma de subtítulos preferido</span>
              <select
                value={preferences.subtitleLanguage}
                onChange={(event) => void updatePreferences({
                  subtitleLanguage: event.target.value as PlaybackPreferences['subtitleLanguage'],
                })}
                className="tv-focus w-full rounded-xl border border-[var(--border-subtle)] bg-[#07101e] px-3 py-3 text-sm text-white"
              >
                <option value="original">Original</option>
                <option value="es">Español</option>
                <option value="en">English</option>
                <option value="pt">Português</option>
                <option value="fr">Français</option>
                <option value="de">Deutsch</option>
                <option value="it">Italiano</option>
                <option value="ja">日本語</option>
              </select>
            </label>

            <label className="flex cursor-pointer items-center justify-between gap-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-4 text-sm font-semibold text-[var(--text-primary)] sm:col-span-2">
              <span>Activar subtítulos cuando haya una pista disponible</span>
              <input
                type="checkbox"
                checked={preferences.subtitlesEnabled}
                onChange={(event) => void updatePreferences({
                  subtitlesEnabled: event.target.checked,
                })}
                className="h-5 w-5 accent-[var(--accent-cyan)]"
              />
            </label>
          </div>
        ) : (
          <div className="space-y-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-5">
            <p className="text-sm text-[var(--text-secondary)]">
              Los favoritos, el historial y las preferencias se guardan en el almacenamiento de este dispositivo.
            </p>
            {storage ? (
              <>
                <div className="flex items-center justify-between gap-3 text-sm">
                  <span className="text-[var(--text-secondary)]">Espacio utilizado</span>
                  <strong className="text-[var(--text-primary)]">{formatBytes(storage.usage)}</strong>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-white/10">
                  <div
                    className="h-full rounded-full bg-[var(--accent-cyan)]"
                    style={{ width: `${storage.quota > 0 ? Math.min(100, (storage.usage / storage.quota) * 100) : 0}%` }}
                  />
                </div>
                <div className="flex items-center justify-between gap-3 text-xs text-[var(--text-secondary)]">
                  <span>Cuota informada por el dispositivo</span>
                  <span>{formatBytes(storage.quota)}</span>
                </div>
              </>
            ) : (
              <p className="text-xs text-[var(--text-secondary)]">
                Este dispositivo no informa el espacio disponible mediante el navegador.
              </p>
            )}
          </div>
        )}

        {message && <p role="status" className="text-xs font-semibold text-[var(--accent-cyan)]">{message}</p>}
        {saving && <p className="text-xs text-[var(--text-secondary)]">Guardando preferencias…</p>}
      </div>
    </section>
  );
};
