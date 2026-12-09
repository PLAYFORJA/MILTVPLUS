import React, { useState } from 'react';
import { Upload, X } from 'lucide-react';
import { Channel, ChannelCategory } from '../types/tv';
import { parseM3uPlaylist } from '../utils/m3uParser';

interface ImportM3uModalProps {
  onImportChannels: (channels: Channel[]) => void;
  onClose: () => void;
}

export const ImportM3uModal: React.FC<ImportM3uModalProps> = ({
  onImportChannels,
  onClose,
}) => {
  const [mode, setMode] = useState<'single' | 'm3u'>('single');
  const [name, setName] = useState('');
  const [streamUrl, setStreamUrl] = useState('');
  const [countryName, setCountryName] = useState('España');
  const [category, setCategory] = useState<Exclude<ChannelCategory, 'Todas'>>('Entretenimiento');
  const [m3uText, setM3uText] = useState('');
  const [error, setError] = useState<string | null>(null);

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    setM3uText(text);
    setMode('m3u');
    setError(null);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (mode === 'single') {
      if (!name.trim() || !streamUrl.trim()) {
        setError('Introduce el nombre del canal y una URL válida (.m3u8 o .mp4).');
        return;
      }
      if (!/^https?:\/\//i.test(streamUrl.trim())) {
        setError('La URL debe comenzar con http:// o https://');
        return;
      }

      const newChannel: Channel = {
        id: `custom-${Date.now()}`,
        number: String(Math.floor(900 + Math.random() * 90)),
        name: name.trim(),
        countryCode: countryName.slice(0, 2).toUpperCase(),
        countryName,
        category,
        resolution: '1080p',
        language: 'Multi',
        streamUrl: streamUrl.trim(),
        isAdult: category === '+18',
        isCustom: true,
        currentProgram: {
          title: 'Señal en directo personalizada',
          startTime: '00:00',
          endTime: '23:59',
          description: 'Canal añadido manualmente por el usuario.',
          progressPercent: 50,
        },
        nextProgram: {
          title: 'Emisión continua',
          startTime: '00:00',
        },
      };

      onImportChannels([newChannel]);
      onClose();
      return;
    }

    const parsed = parseM3uPlaylist(m3uText);
    if (parsed.length === 0) {
      setError('No se encontraron URLs válidas de transmisión en el texto M3U.');
      return;
    }
    onImportChannels(parsed);
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="import-m3u-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
    >
      <div className="w-full max-w-lg rounded-xl border border-slate-800 bg-[#131822] p-6">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 id="import-m3u-title" className="font-display text-lg font-bold text-white">
              Importar Canal o Lista M3U
            </h2>
            <p className="mt-0.5 text-xs text-slate-400">
              Añade flujos HLS (.m3u8) o MP4 locales a tu guía de canales.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-5 flex items-center gap-1 rounded-lg bg-[#0B0E14] p-1">
          <button
            type="button"
            onClick={() => {
              setMode('single');
              setError(null);
            }}
            className={`flex-1 rounded-md py-1.5 text-xs font-medium transition-colors ${
              mode === 'single' ? 'bg-slate-800 text-white' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            Canal individual
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('m3u');
              setError(null);
            }}
            className={`flex-1 rounded-md py-1.5 text-xs font-medium transition-colors ${
              mode === 'm3u' ? 'bg-slate-800 text-white' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            Lista #EXTM3U
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          {mode === 'single' ? (
            <>
              <div>
                <label className="block text-xs font-medium text-slate-300">Nombre del canal</label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Ej. Canal Cultural HD"
                  className="mt-1.5 w-full rounded-lg border border-slate-700 bg-[#0B0E14] px-3 py-2 text-sm text-white placeholder:text-slate-500 focus:border-blue-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-300">
                  URL de transmisión (.m3u8 / .mp4)
                </label>
                <input
                  type="url"
                  value={streamUrl}
                  onChange={(e) => setStreamUrl(e.target.value)}
                  placeholder="https://ejemplo.com/live/stream.m3u8"
                  className="mt-1.5 w-full rounded-lg border border-slate-700 bg-[#0B0E14] px-3 py-2 text-sm text-white placeholder:text-slate-500 focus:border-blue-500 focus:outline-none"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-300">País</label>
                  <select
                    value={countryName}
                    onChange={(e) => setCountryName(e.target.value)}
                    className="mt-1.5 w-full rounded-lg border border-slate-700 bg-[#0B0E14] px-3 py-2 text-sm text-white focus:border-blue-500 focus:outline-none"
                  >
                    <option value="España">España</option>
                    <option value="México">México</option>
                    <option value="Argentina">Argentina</option>
                    <option value="Colombia">Colombia</option>
                    <option value="Estados Unidos">Estados Unidos</option>
                    <option value="Reino Unido">Reino Unido</option>
                    <option value="Brasil">Brasil</option>
                    <option value="Personalizado">Personalizado</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-300">Categoría</label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value as Exclude<ChannelCategory, 'Todas'>)}
                    className="mt-1.5 w-full rounded-lg border border-slate-700 bg-[#0B0E14] px-3 py-2 text-sm text-white focus:border-blue-500 focus:outline-none"
                  >
                    <option value="Entretenimiento">Entretenimiento</option>
                    <option value="Noticias">Noticias</option>
                    <option value="Deportes">Deportes</option>
                    <option value="Cine">Cine</option>
                    <option value="Documentales">Documentales</option>
                    <option value="Música">Música</option>
                    <option value="Infantil">Infantil</option>
                    <option value="+18">+18</option>
                  </select>
                </div>
              </div>
            </>
          ) : (
            <>
              <div className="flex items-center justify-between">
                <label className="text-xs font-medium text-slate-300">
                  Pega el contenido #EXTM3U o sube un archivo .m3u
                </label>
                <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-slate-700 px-2.5 py-1 text-xs font-medium text-slate-200 hover:bg-slate-800">
                  <Upload className="h-3.5 w-3.5" />
                  <span>Cargar archivo</span>
                  <input
                    type="file"
                    accept=".m3u,.m3u8,.txt"
                    onChange={handleFileUpload}
                    className="sr-only"
                  />
                </label>
              </div>
              <textarea
                rows={6}
                value={m3uText}
                onChange={(e) => setM3uText(e.target.value)}
                placeholder={'#EXTM3U\n#EXTINF:-1 group-title="Deportes",Canal Deportivo\nhttps://ejemplo.com/stream.m3u8'}
                className="w-full rounded-lg border border-slate-700 bg-[#0B0E14] p-3 font-mono text-xs text-slate-200 placeholder:text-slate-600 focus:border-blue-500 focus:outline-none"
              />
            </>
          )}

          {error && (
            <p role="alert" className="text-xs font-medium text-red-400">
              {error}
            </p>
          )}

          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-700 px-4 py-2 text-xs font-medium text-slate-300 hover:bg-slate-800"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="rounded-lg bg-blue-600 px-5 py-2 text-xs font-semibold text-white hover:bg-blue-500"
            >
              Guardar en guía
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
