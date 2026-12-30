import { isSupabaseConfigured, supabase } from '../lib/supabase'
import { getLocalPlaylists } from '../lib/playlistStore'

export type StartupStep = {
  id: string
  label: string
  weight: number
  run: () => Promise<void>
}

export type StartupUpdate = {
  percent: number
  current: string
  completed: string[]
  error?: string
}

const requiredModules = ['live_tv', 'radio', 'music'] as const

export async function runStartup(onUpdate: (state: StartupUpdate) => void) {
  const completed: string[] = []
  const steps: StartupStep[] = [
    {
      id: 'runtime',
      label: 'Comprobando entorno y compatibilidad',
      weight: 15,
      run: async () => {
        if (typeof window === 'undefined' || typeof document === 'undefined') {
          throw new Error('MILTVPLUS necesita un entorno de navegador compatible.')
        }
        if (typeof window.fetch !== 'function') {
          throw new Error('Este dispositivo no dispone de soporte de conexión HTTP.')
        }
      },
    },
    {
      id: 'storage',
      label: 'Verificando almacenamiento local',
      weight: 15,
      run: async () => {
        const key = '__miltvplus_storage_probe__'
        try {
          window.localStorage.setItem(key, 'ok')
          if (window.localStorage.getItem(key) !== 'ok') {
            throw new Error('La lectura del almacenamiento local no devolvió el valor esperado.')
          }
        } finally {
          window.localStorage.removeItem(key)
        }
        await getLocalPlaylists()
      },
    },
    {
      id: 'configuration',
      label: 'Validando la configuración de Supabase',
      weight: 15,
      run: async () => {
        if (!isSupabaseConfigured || !supabase) {
          throw new Error('Configurá VITE_SUPABASE_URL y VITE_SUPABASE_PUBLISHABLE_KEY en .env.local.')
        }
      },
    },
    {
      id: 'backend',
      label: 'Comprobando la conexión segura al backend',
      weight: 25,
      run: async () => {
        if (!supabase) throw new Error('El cliente Supabase no está disponible.')
        const { data, error } = await supabase
          .from('content_categories')
          .select('slug,title,sort_order')
          .eq('is_enabled', true)
          .order('sort_order', { ascending: true })

        if (error) throw new Error(`No se pudo consultar Supabase: ${error.message}`)
        const actual = new Set((data ?? []).map((item) => item.slug))
        const missing = requiredModules.filter((slug) => !actual.has(slug))
        const unexpected = [...actual].filter((slug) => !requiredModules.includes(slug as typeof requiredModules[number]))
        if (missing.length || unexpected.length) {
          const details = [
            missing.length ? `faltan ${missing.join(', ')}` : '',
            unexpected.length ? `hay módulos no permitidos: ${unexpected.join(', ')}` : '',
          ].filter(Boolean).join('; ')
          throw new Error(`El catálogo de módulos no coincide con MILTVPLUS (${details}).`)
        }
      },
    },
    {
      id: 'catalog',
      label: 'Verificando catálogo, géneros y guía de TV',
      weight: 20,
      run: async () => {
        if (!supabase) throw new Error('El cliente Supabase no está disponible.')
        const [items, genres, guide] = await Promise.all([
          supabase.from('content_items').select('id,title,category_id,is_active').limit(1),
          supabase.from('content_genres').select('id,slug').eq('is_enabled', true).limit(1),
          supabase.from('epg_programs').select('id,content_item_id,starts_at,ends_at').limit(1),
        ])
        const failure = items.error ?? genres.error ?? guide.error
        if (failure) throw new Error(`No se pudo comprobar el catálogo: ${failure.message}`)
      },
    },
    {
      id: 'ready',
      label: 'Guardando el resultado del diagnóstico',
      weight: 10,
      run: async () => {
        window.sessionStorage.setItem('miltvplus_last_successful_startup', new Date().toISOString())
        if (!window.sessionStorage.getItem('miltvplus_last_successful_startup')) {
          throw new Error('No se pudo registrar la finalización del arranque.')
        }
      },
    },
  ]

  const totalWeight = steps.reduce((total, step) => total + step.weight, 0)
  let completedWeight = 0
  onUpdate({ percent: 0, current: 'Iniciando diagnóstico…', completed: [] })

  for (const step of steps) {
    onUpdate({ percent: Math.floor((completedWeight / totalWeight) * 100), current: step.label, completed: [...completed] })
    try {
      await step.run()
      completedWeight += step.weight
      completed.push(step.id)
      onUpdate({ percent: Math.floor((completedWeight / totalWeight) * 100), current: step.label, completed: [...completed] })
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : 'Error desconocido durante el arranque.'
      onUpdate({ percent: Math.floor((completedWeight / totalWeight) * 100), current: step.label, completed: [...completed], error: message })
      throw new Error(message, { cause })
    }
  }

  onUpdate({ percent: 100, current: 'MILTVPLUS está listo', completed: [...completed] })
}
