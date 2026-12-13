export interface PushDeliveryResult {
  sent?: number;
  expired?: number;
  failed?: number;
}

export interface PushDeliveryFailure {
  status: 409 | 502;
  message: string;
}

export function getPushDeliveryFailure(result: PushDeliveryResult): PushDeliveryFailure | null {
  if (!Number.isFinite(result.sent)) {
    return { status: 502, message: 'El servicio push devolvió una respuesta inválida.' };
  }

  const sent = Math.max(0, Number(result.sent));
  const expired = Number.isFinite(result.expired) ? Math.max(0, Number(result.expired)) : 0;
  const failed = Number.isFinite(result.failed) ? Math.max(0, Number(result.failed)) : 0;

  if (sent > 0) return null;
  if (expired > 0) {
    return { status: 409, message: 'La suscripción del navegador venció. Desactivá y volvé a activar las notificaciones.' };
  }
  if (failed > 0) {
    return { status: 502, message: 'Hay una suscripción registrada, pero el servicio no pudo entregar la notificación. Revisá la configuración VAPID del servidor.' };
  }
  return { status: 409, message: 'No hay una suscripción push activa para esta cuenta.' };
}
