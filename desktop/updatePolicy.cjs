const NO_PUBLISHED_RELEASE = /No published versions on GitHub/i;
function getDesktopUpdateErrorStatus(error) {
  const message = error instanceof Error ? error.message.trim() : typeof error === 'string' ? error.trim() : '';
  if (NO_PUBLISHED_RELEASE.test(message)) return {
    state: 'unavailable',
    message: 'Todavía no hay una versión estable publicada en GitHub Releases. MILTVPLUS sigue funcionando y volverá a comprobar cuando exista una versión oficial.',
  };
  return { state: 'error', message: message || 'No se pudo comprobar la disponibilidad de actualizaciones.' };
}
module.exports = { getDesktopUpdateErrorStatus };
