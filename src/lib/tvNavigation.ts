export type TvDirection = 'left' | 'right' | 'up' | 'down'

export type TvFocusRect = {
  left: number
  top: number
  width: number
  height: number
}

export type TvFocusCandidate<T> = {
  value: T
  rect: TvFocusRect
}

function center(rect: TvFocusRect) {
  return {
    x: rect.left + rect.width / 2,
    y: rect.top + rect.height / 2,
  }
}

/**
 * Chooses the nearest visible focus target in the requested direction.
 * Candidates behind the current target are ignored; reaching an edge never
 * causes an unexpected jump to the opposite side of the screen.
 */
export function findDirectionalFocusTarget<T>(
  currentRect: TvFocusRect,
  candidates: readonly TvFocusCandidate<T>[],
  direction: TvDirection,
): T | null {
  const origin = center(currentRect)
  const scored = candidates.flatMap(candidate => {
    const { width, height } = candidate.rect
    if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) {
      return []
    }

    const target = center(candidate.rect)
    const deltaX = target.x - origin.x
    const deltaY = target.y - origin.y
    const primary = direction === 'right' ? deltaX
      : direction === 'left' ? -deltaX
        : direction === 'down' ? deltaY : -deltaY
    const perpendicular = direction === 'left' || direction === 'right'
      ? Math.abs(deltaY)
      : Math.abs(deltaX)

    if (primary <= 1) return []

    return [{
      value: candidate.value,
      score: primary + perpendicular * 1.75,
      primary,
      perpendicular,
    }]
  })

  scored.sort((a, b) =>
    a.score - b.score ||
    a.perpendicular - b.perpendicular ||
    a.primary - b.primary,
  )
  return scored[0]?.value ?? null
}

/**
 * Text fields keep horizontal arrows for cursor editing, while vertical arrows
 * remain available to move focus through the TV interface.
 */
export function shouldPreserveNativeInputArrowKey(inputType: string, direction: TvDirection): boolean {
  if (['range', 'number', 'color'].includes(inputType)) return true
  if (['text', 'search', 'url', 'email', 'tel', 'password'].includes(inputType)) {
    return direction === 'left' || direction === 'right'
  }
  return false
}
