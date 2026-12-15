export const TV_FOCUSABLE_SELECTOR =
  'button:not([disabled]), a[href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

export type TVSpatialDirection = 'ArrowUp' | 'ArrowDown' | 'ArrowLeft' | 'ArrowRight';

export function isVisibleRemoteFocusable(element: HTMLElement): boolean {
  if (element.matches(':disabled, [aria-disabled="true"]') || element.tabIndex < 0) {
    return false;
  }

  if (element.closest('[aria-hidden="true"], [inert]')) {
    return false;
  }

  if (element.getClientRects().length === 0) {
    return false;
  }

  const rect = element.getBoundingClientRect();
  if (rect.width <= 0 || rect.height <= 0) {
    return false;
  }

  const style = element.ownerDocument?.defaultView?.getComputedStyle(element);
  return !style || (style.display !== 'none' && style.visibility !== 'hidden');
}

export function getRemoteFocusableElements(root: ParentNode): HTMLElement[] {
  return Array.from(root.querySelectorAll<HTMLElement>(TV_FOCUSABLE_SELECTOR))
    .filter(isVisibleRemoteFocusable);
}

export function findNextRemoteFocusableElement(
  root: ParentNode,
  current: HTMLElement | null,
  direction: TVSpatialDirection,
): HTMLElement | null {
  const focusable = getRemoteFocusableElements(root);
  if (focusable.length === 0) return null;

  if (!current || !focusable.includes(current)) {
    return direction === 'ArrowUp' || direction === 'ArrowLeft'
      ? focusable[focusable.length - 1]
      : focusable[0];
  }

  const currentRect = current.getBoundingClientRect();
  const currentX = currentRect.left + currentRect.width / 2;
  const currentY = currentRect.top + currentRect.height / 2;
  let best: HTMLElement | null = null;
  let bestScore = Number.POSITIVE_INFINITY;

  for (const candidate of focusable) {
    if (candidate === current) continue;

    const rect = candidate.getBoundingClientRect();
    const dx = rect.left + rect.width / 2 - currentX;
    const dy = rect.top + rect.height / 2 - currentY;
    let primary = 0;
    let secondary = 0;

    if (direction === 'ArrowRight') {
      primary = dx;
      secondary = Math.abs(dy);
    } else if (direction === 'ArrowLeft') {
      primary = -dx;
      secondary = Math.abs(dy);
    } else if (direction === 'ArrowDown') {
      primary = dy;
      secondary = Math.abs(dx);
    } else {
      primary = -dy;
      secondary = Math.abs(dx);
    }

    if (primary <= 4) continue;

    const score = primary + secondary * 1.6;
    if (score < bestScore) {
      bestScore = score;
      best = candidate;
    }
  }

  return best;
}
