import React from 'react';
import type { StartupActivity } from '../utils/startupActivities';
import { BrandLogo } from './BrandLogo';
import {
  Activity,
  CheckCircle2,
  Circle,
  Cpu,
  Database,
  HardDrive,
  Layers3,
  Loader2,
  MonitorSmartphone,
  ShieldCheck,
  Wifi,
  WifiOff,
  Zap,
} from 'lucide-react';

interface StartupScreenProps {
  activities: StartupActivity[];
  status: string;
  deviceLabel: string;
  performanceLabel: string;
  connectionLabel: string;
}

const activityIcons: Record<string, React.ElementType> = {
  runtime: Activity,
  device: MonitorSmartphone,
  performance: Cpu,
  storage: HardDrive,
  preferences: Database,
  screens: Layers3,
  connectivity: Wifi,
  ready: Zap,
};

export const StartupScreen: React.FC<StartupScreenProps> = ({
  activities,
  status,
  deviceLabel,
  performanceLabel,
  connectionLabel,
}) => {
  const settled = activities.filter((item) => item.status === 'done' || item.status === 'warning').length;
  const progress = activities.length ? Math.round((settled / activities.length) * 100) : 0;
  const activeActivity = activities.find((item) => item.status === 'running');
  const warningCount = activities.filter((item) => item.status === 'warning').length;

  return (
    <main className="startup-experience" aria-live="polite">
      <div className="startup-ambient startup-ambient-a" aria-hidden="true" />
      <div className="startup-ambient startup-ambient-b" aria-hidden="true" />
      <section className="startup-experience-panel">
        <header className="startup-experience-header">
          <div className="startup-brand-frame">
            <BrandLogo />
          </div>
          <p className="startup-eyebrow">TU PLATAFORMA DE ENTRETENIMIENTO</p>
          <h1>Tu televisión, a tu manera.</h1>
          <p className="startup-intro">
            Estamos preparando MILTVPLUS para tu dispositivo. En breve vas a poder seguir
            disfrutando de tus canales y contenidos.
          </p>
        </header>

        <div className="startup-current">
          <div className="startup-current-copy">
            <span className="startup-current-icon">
              {activeActivity ? <Loader2 className="h-5 w-5 animate-spin" /> : <Activity className="h-5 w-5" />}
            </span>
            <div className="min-w-0">
              <p className="startup-current-label">Preparando tu experiencia</p>
              <p className="startup-current-status">{activeActivity?.label || status}</p>
              <p className="startup-current-detail">{status}</p>
            </div>
          </div>
          <strong className="startup-progress-value">{progress}%</strong>
        </div>

        <div
          className="startup-progress-track"
          role="progressbar"
          aria-label="Etapas reales completadas"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={progress}
        >
          <div className="startup-progress-fill" style={{ width: `${progress}%` }} />
        </div>

        <div className="startup-device-grid">
          <div className="startup-device-card">
            <MonitorSmartphone aria-hidden="true" />
            <span>DISPOSITIVO</span>
            <strong>{deviceLabel}</strong>
          </div>
          <div className="startup-device-card">
            <Cpu aria-hidden="true" />
            <span>RENDIMIENTO</span>
            <strong>{performanceLabel}</strong>
          </div>
          <div className="startup-device-card">
            {connectionLabel === 'Sin conexión' ? <WifiOff aria-hidden="true" /> : <Wifi aria-hidden="true" />}
            <span>CONEXIÓN</span>
            <strong>{connectionLabel}</strong>
          </div>
        </div>

        <details className="startup-diagnostics">
          <summary>
            <span>Detalles de inicialización</span>
            <span>{settled} de {activities.length} etapas · {warningCount} avisos</span>
          </summary>
          <ol className="startup-activity-list">
            {activities.map((item, index) => {
              const Icon = activityIcons[item.id] || Circle;
              const isDone = item.status === 'done';
              const isWarning = item.status === 'warning';
              const isRunning = item.status === 'running';
              return (
                <li
                  key={item.id}
                  className={`startup-activity-item ${isRunning ? 'is-running' : ''} ${isDone ? 'is-done' : ''} ${isWarning ? 'is-warning' : ''}`}
                >
                  <span className="startup-activity-icon">
                    {isDone ? <CheckCircle2 /> : isWarning ? <WifiOff /> : isRunning ? <Loader2 className="animate-spin" /> : <Icon />}
                  </span>
                  <span className="startup-activity-copy">
                    <strong>{String(index + 1).padStart(2, '0')}. {item.label}</strong>
                    <span>{item.detail}</span>
                  </span>
                  <span className="startup-activity-state">
                    {isDone ? 'LISTO' : isWarning ? 'AVISO' : isRunning ? 'EN CURSO' : 'PENDIENTE'}
                  </span>
                </li>
              );
            })}
          </ol>
        </details>

        <footer className="startup-experience-footer">
          <ShieldCheck aria-hidden="true" />
          <span>Inicio verificado · MILTVPLUS OFICIAL</span>
        </footer>
      </section>
    </main>
  );
};
