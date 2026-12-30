import type { M3UChannel } from './m3uParser'
import type { XMLTVProgram } from './xmltvParser'

export type LocalPlaylist = {
  id: string
  name: string
  sourceUrl: string | null
  importedAt: string
  refreshedAt: string
  channels: M3UChannel[]
  catalogType?: 'public' | 'personal'
  epgSourceUrl?: string | null
  epgImportedAt?: string | null
  epgProgramCount?: number
}

const DATABASE_NAME = 'miltvplus-local-playlists'
const DATABASE_VERSION = 2
const STORE_NAME = 'playlists'
const EPG_STORE_NAME = 'epg_programs'
let databasePromise: Promise<IDBDatabase> | null = null

function openDatabase(): Promise<IDBDatabase> {
  if (typeof indexedDB === 'undefined') {
    return Promise.reject(new Error('Este dispositivo no ofrece almacenamiento local IndexedDB.'))
  }
  if (databasePromise) return databasePromise

  databasePromise = new Promise((resolve, reject) => {
    const request = indexedDB.open(DATABASE_NAME, DATABASE_VERSION)
    request.onupgradeneeded = () => {
      const database = request.result
      if (!database.objectStoreNames.contains(STORE_NAME)) {
        database.createObjectStore(STORE_NAME, { keyPath: 'id' })
      }
      if (!database.objectStoreNames.contains(EPG_STORE_NAME)) {
        const programs = database.createObjectStore(EPG_STORE_NAME, { keyPath: 'id' })
        programs.createIndex('playlistId', 'playlistId', { unique: false })
        programs.createIndex('channelId', 'channelId', { unique: false })
      }
    }
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => {
      databasePromise = null
      reject(request.error ?? new Error('No se pudo abrir el almacenamiento de listas.'))
    }
    request.onblocked = () => {
      databasePromise = null
      reject(new Error('Cerrá otras pestañas de MILTVPLUS para actualizar el almacenamiento local.'))
    }
  })
  return databasePromise
}

function transactionFinished(transaction: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    transaction.oncomplete = () => resolve()
    transaction.onerror = () => reject(transaction.error ?? new Error('Falló la operación de almacenamiento.'))
    transaction.onabort = () => reject(transaction.error ?? new Error('La operación de almacenamiento fue cancelada.'))
  })
}

export async function getLocalPlaylists(): Promise<LocalPlaylist[]> {
  const database = await openDatabase()
  const transaction = database.transaction(STORE_NAME, 'readonly')
  const request = transaction.objectStore(STORE_NAME).getAll()
  const result = await new Promise<LocalPlaylist[]>((resolve, reject) => {
    request.onsuccess = () => resolve((request.result as LocalPlaylist[]).sort((a, b) => b.refreshedAt.localeCompare(a.refreshedAt)))
    request.onerror = () => reject(request.error ?? new Error('No se pudieron leer las listas.'))
  })
  await transactionFinished(transaction)
  return result
}

export async function getLocalPlaylist(id: string): Promise<LocalPlaylist | null> {
  const database = await openDatabase()
  const transaction = database.transaction(STORE_NAME, 'readonly')
  const request = transaction.objectStore(STORE_NAME).get(id)
  const result = await new Promise<LocalPlaylist | null>((resolve, reject) => {
    request.onsuccess = () => resolve((request.result as LocalPlaylist | undefined) ?? null)
    request.onerror = () => reject(request.error ?? new Error('No se pudo leer la lista.'))
  })
  await transactionFinished(transaction)
  return result
}

export async function saveLocalPlaylist(playlist: LocalPlaylist): Promise<void> {
  const database = await openDatabase()
  const transaction = database.transaction(STORE_NAME, 'readwrite')
  transaction.objectStore(STORE_NAME).put(playlist)
  await transactionFinished(transaction)
}

export async function getLocalEpgProgramsForPlaylist(playlistId: string): Promise<XMLTVProgram[]> {
  const database = await openDatabase()
  const transaction = database.transaction(EPG_STORE_NAME, 'readonly')
  const request = transaction.objectStore(EPG_STORE_NAME).index('playlistId').getAll(playlistId)
  const result = await new Promise<XMLTVProgram[]>((resolve, reject) => {
    request.onsuccess = () => resolve((request.result as XMLTVProgram[]).sort((a, b) => a.startsAt.localeCompare(b.startsAt)))
    request.onerror = () => reject(request.error ?? new Error('No se pudo leer la guía de programación.'))
  })
  await transactionFinished(transaction)
  return result
}

export async function saveLocalEpgPrograms(
  playlistId: string,
  programs: XMLTVProgram[],
  sourceUrl: string | null,
): Promise<void> {
  const database = await openDatabase()
  const transaction = database.transaction([STORE_NAME, EPG_STORE_NAME], 'readwrite')
  const playlistStore = transaction.objectStore(STORE_NAME)
  const epgStore = transaction.objectStore(EPG_STORE_NAME)
  const keysRequest = epgStore.index('playlistId').getAllKeys(playlistId)
  keysRequest.onsuccess = () => {
    for (const key of keysRequest.result) epgStore.delete(key)
    for (const program of programs) epgStore.put(program)
  }
  const playlistRequest = playlistStore.get(playlistId)
  playlistRequest.onsuccess = () => {
    const playlist = playlistRequest.result as LocalPlaylist | undefined
    if (!playlist) {
      transaction.abort()
      return
    }
    playlist.epgSourceUrl = sourceUrl
    playlist.epgImportedAt = new Date().toISOString()
    playlist.epgProgramCount = programs.length
    playlistStore.put(playlist)
  }
  await transactionFinished(transaction)
}

export async function deleteLocalPlaylist(id: string): Promise<void> {
  const database = await openDatabase()
  const transaction = database.transaction([STORE_NAME, EPG_STORE_NAME], 'readwrite')
  const epgStore = transaction.objectStore(EPG_STORE_NAME)
  const keysRequest = epgStore.index('playlistId').getAllKeys(id)
  keysRequest.onsuccess = () => {
    for (const key of keysRequest.result) epgStore.delete(key)
  }
  transaction.objectStore(STORE_NAME).delete(id)
  await transactionFinished(transaction)
}

export async function setLocalChannelFavorite(
  playlistId: string,
  channelId: string,
  favorite: boolean,
): Promise<void> {
  const playlist = await getLocalPlaylist(playlistId)
  if (!playlist) throw new Error('La lista ya no existe en este dispositivo.')
  const channel = playlist.channels.find(item => item.id === channelId)
  if (!channel) throw new Error('El canal ya no existe en esta lista.')
  channel.favorite = favorite
  await saveLocalPlaylist(playlist)
}

export function createLocalPlaylistId(): string {
  return typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `playlist-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`
}
