export type StartupActivityStatus = 'pending' | 'running' | 'done' | 'warning';

export interface StartupActivity {
  id: string;
  label: string;
  detail: string;
  status: StartupActivityStatus;
}

const STARTUP_ACTIVITY_TEMPLATES: ReadonlyArray<Omit<StartupActivity, 'status'>> = [
  { id: 'runtime', label: 'Motor de aplicación', detail: 'Comprobando APIs del navegador y entorno de ejecución' },
  { id: 'device', label: 'Identificación del dispositivo', detail: 'Detectando plataforma, pantalla, entrada táctil y mando' },
  { id: 'performance', label: 'Perfil de rendimiento', detail: 'Evaluando memoria, procesador y modo de ahorro' },
  { id: 'storage', label: 'Almacenamiento local', detail: 'Verificando disponibilidad de almacenamiento del dispositivo' },
  { id: 'preferences', label: 'Preferencias y configuración', detail: 'Leyendo ajustes guardados en este dispositivo' },
  { id: 'screens', label: 'Módulos de navegación', detail: 'Preparando las pantallas necesarias para entrar' },
  { id: 'connectivity', label: 'Conectividad', detail: 'Consultando el estado de conexión del dispositivo' },
  { id: 'ready', label: 'Inicio de MILTVPLUS', detail: 'Comprobando que la interfaz pueda mostrarse' },
];

/** Returns fresh status records for a new application initialization cycle. */
export function createStartupActivities(): StartupActivity[] {
  return STARTUP_ACTIVITY_TEMPLATES.map((activity) => ({
    ...activity,
    status: 'pending',
  }));
}
