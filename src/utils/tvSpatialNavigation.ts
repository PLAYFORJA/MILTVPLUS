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

/** Returns the last visible dialog so remote navigation never escapes into the page behind it. */
export function getTopVisibleRemoteDialog(root: ParentNode): HTMLElement | null {
  const dialogs = Array.from(root.querySelectorAll<HTMLElement>('[role="dialog"], [aria-modal="true"]'));
  const visibleDialogs = dialogs.filter((dialog) => {
    if (dialog.getAttribute('aria-hidden') === 'true' || dialog.closest('[aria-hidden="true"], [inert]')) {
      return false;
    }
    if (dialog.getClientRects().length === 0) return false;
    const rect = dialog.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return false;
    const style = dialog.ownerDocument?.defaultView?.getComputedStyle(dialog);
    return !style || (style.display !== 'none' && style.visibility !== 'hidden');
  });
  return visibleDialogs[visibleDialogs.length - 1] ?? null;
}

/** True only when the focused element belongs to a player inside the active dialog. */
export function isRemotePlayerInActiveDialog(
  activeElement: HTMLElement | null,
  activeDialog: HTMLElement,
): boolean {
  const player = activeElement?.closest<HTMLElement>('[data-player-container]');
  return Boolean(player && activeDialog.contains(player));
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

export function getRemoteFocusableButtons(root: ParentNode): HTMLButtonElement[] {
  return Array.from(root.querySelectorAll<HTMLButtonElement>('button:not([disabled])'))
    .filter(isVisibleRemoteFocusable);
}

export function findNextRemoteFocusableButton(
  root: ParentNode,
  current: HTMLButtonElement | null,
  direction: 'ArrowLeft' | 'ArrowRight',
): HTMLButtonElement | null {
  const buttons = getRemoteFocusableButtons(root);
  if (buttons.length === 0) return null;

  const currentIndex = current ? buttons.indexOf(current) : -1;
  if (currentIndex < 0) {
    return direction === 'ArrowRight' ? buttons[0] : buttons[buttons.length - 1];
  }

  const nextIndex = direction === 'ArrowRight'
    ? Math.min(buttons.length - 1, currentIndex + 1)
    : Math.max(0, currentIndex - 1);
  return buttons[nextIndex] ?? null;
}
