import publicChannelsM3U from '../data/argentina-public.m3u?raw'
import { parseM3U } from './m3uParser'
import { getLocalPlaylist, saveLocalPlaylist, type LocalPlaylist } from './playlistStore'

export const DEFAULT_PUBLIC_PLAYLIST_ID = 'miltvplus-public-ar-v1'
const IMPORT_MARKER = 'miltvplus-public-catalog-imported-v1'

function buildPlaylist(existing?: LocalPlaylist | null): LocalPlaylist {
  const parsed = parseM3U(publicChannelsM3U)
  const favoriteStreams = new Set(existing?.channels.filter(channel => channel.favorite).map(channel => channel.streamUrl) ?? [])
  const now = new Date().toISOString()
  return {
    id: DEFAULT_PUBLIC_PLAYLIST_ID,
    name: 'Canales abiertos · Argentina',
    sourceUrl: null,
    catalogType: 'public',
    importedAt: existing?.importedAt ?? now,
    refreshedAt: now,
    channels: parsed.channels.map(channel => ({
      ...channel,
      id: `${DEFAULT_PUBLIC_PLAYLIST_ID}:${channel.id}`,
      favorite: favoriteStreams.has(channel.streamUrl),
    })),
    epgSourceUrl: existing?.epgSourceUrl ?? null,
    epgImportedAt: existing?.epgImportedAt ?? null,
    epgProgramCount: existing?.epgProgramCount ?? 0,
  }
}

export async function ensureDefaultPublicPlaylist(): Promise<boolean> {
  const existing = await getLocalPlaylist(DEFAULT_PUBLIC_PLAYLIST_ID)
  if (existing) return false
  try {
    if (window.localStorage.getItem(IMPORT_MARKER) === 'true') return false
  } catch {
    // IndexedDB remains the source of truth when localStorage is unavailable.
  }
  await saveLocalPlaylist(buildPlaylist())
  try { window.localStorage.setItem(IMPORT_MARKER, 'true') } catch { /* IndexedDB record already exists */ }
  return true
}

export async function refreshDefaultPublicPlaylist(): Promise<LocalPlaylist> {
  const existing = await getLocalPlaylist(DEFAULT_PUBLIC_PLAYLIST_ID)
  const refreshed = buildPlaylist(existing)
  await saveLocalPlaylist(refreshed)
  try { window.localStorage.setItem(IMPORT_MARKER, 'true') } catch { /* IndexedDB record already updated */ }
  return refreshed
}
