export interface PlaybackProbeState {
  ok: boolean;
}

export interface PlaybackProbeRetryResult<T extends PlaybackProbeState> {
  result: T;
  firstResult: T;
  attempts: 1 | 2;
}

export async function retryPlaybackProbeOnce<T extends PlaybackProbeState>(
  probe: () => Promise<T>,
  wait: (milliseconds: number) => Promise<void> = (milliseconds) =>
    new Promise((resolve) => setTimeout(resolve, milliseconds)),
  delayMs = 750,
): Promise<PlaybackProbeRetryResult<T>> {
  const firstResult = await probe();
  if (firstResult.ok) {
    return { result: firstResult, firstResult, attempts: 1 };
  }

  await wait(delayMs);
  const result = await probe();
  return { result, firstResult, attempts: 2 };
}
