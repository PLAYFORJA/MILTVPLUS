import { writeFile } from 'node:fs/promises';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { FEATURED_PUBLIC_CHANNELS } from '../src/data/playlists.ts';
import { fingerprintAuditUrl, redactAuditUrl, redactUrlsInText } from './iptv-audit-redaction.ts';
import { retryPlaybackProbeOnce } from '../src/utils/iptvPlaybackRetry.ts';

const execFileAsync = promisify(execFile);
const DECODE_SECONDS = 5;
const TIMEOUT_MS = 35_000;
const RETRY_DELAY_MS = 1_000;

type PlaybackResult = {
  name: string;
  country: string;
  streamUrl: string;
  ok: boolean;
  attempts: number;
  detail: string;
};

async function probeChannelOnce(channel: (typeof FEATURED_PUBLIC_CHANNELS)[number]): Promise<Omit<PlaybackResult, 'attempts'>> {
  try {
    await execFileAsync('ffmpeg', [
      '-nostdin',
      '-hide_banner',
      '-loglevel', 'error',
      '-xerror',
      '-rw_timeout', '15000000',
      '-user_agent', 'MILTVPLUS-IPTV-Playback/1.0',
      '-reconnect', '1',
      '-reconnect_streamed', '1',
      '-reconnect_delay_max', '3',
      '-i', channel.streamUrl,
      '-t', String(DECODE_SECONDS),
      '-map', '0:v:0',
      '-map', '0:a:0?',
      '-f', 'null',
      '-',
    ], {
      timeout: TIMEOUT_MS,
      maxBuffer: 1024 * 1024,
      windowsHide: true,
    });
    return {
      name: channel.name,
      country: channel.country || 'Global',
      streamUrl: channel.streamUrl,
      ok: true,
      detail: DECODE_SECONDS + ' seconds of video decoded successfully',
    };
  } catch (error) {
    const details = error as { message?: string; stderr?: string; killed?: boolean; signal?: string };
    const stderr = typeof details.stderr === 'string' ? details.stderr.trim() : '';
    return {
      name: channel.name,
      country: channel.country || 'Global',
      streamUrl: channel.streamUrl,
      ok: false,
      detail: details.killed
        ? 'Decoder timed out after ' + TIMEOUT_MS + ' ms'
        : (stderr || details.message || 'FFmpeg could not decode this stream').slice(-1200),
    };
  }
}

async function probeChannel(channel: (typeof FEATURED_PUBLIC_CHANNELS)[number]): Promise<PlaybackResult> {
  const retry = await retryPlaybackProbeOnce(
    () => probeChannelOnce(channel),
    (milliseconds) => new Promise((resolve) => setTimeout(resolve, milliseconds)),
    RETRY_DELAY_MS,
  );
  const detail = retry.attempts === 1
    ? retry.result.detail
    : retry.result.ok
      ? DECODE_SECONDS + ' seconds of video decoded successfully on retry; first attempt failed: ' + retry.firstResult.detail.slice(0, 240)
      : 'First attempt: ' + retry.firstResult.detail + ' | Retry: ' + retry.result.detail;

  return {
    ...retry.result,
    attempts: retry.attempts,
    detail: detail.slice(-1200),
  };
}

async function mapWithConcurrency<T, R>(
  items: T[],
  limit: number,
  worker: (item: T) => Promise<R>,
): Promise<R[]> {
  const results: R[] = new Array(items.length);
  let cursor = 0;
  async function runWorker() {
    while (cursor < items.length) {
      const index = cursor++;
      results[index] = await worker(items[index]);
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, items.length || 1) }, runWorker));
  return results;
}

const results = await mapWithConcurrency(FEATURED_PUBLIC_CHANNELS, 2, probeChannel);
const safeResults = results.map((item) => ({
  ...item,
  streamFingerprint: fingerprintAuditUrl(item.streamUrl),
  streamUrl: redactAuditUrl(item.streamUrl),
  detail: redactUrlsInText(item.detail),
}));
const report = {
  checkedAt: new Date().toISOString(),
  decodeSecondsPerChannel: DECODE_SECONDS,
  channelsChecked: safeResults.length,
  totalDecodeAttempts: safeResults.reduce((total, item) => total + item.attempts, 0),
  channelsRetried: safeResults.filter((item) => item.attempts > 1).length,
  passed: safeResults.filter((item) => item.ok).length,
  failed: safeResults.filter((item) => !item.ok).length,
  urlRedaction: 'origin-only; path, query, credentials and fragment removed; streamFingerprint is SHA-256 of origin+path',
  results: safeResults,
};

await writeFile('iptv-playback-report.json', JSON.stringify(report, null, 2));
console.log(JSON.stringify(report, null, 2));

if (report.passed === 0) {
  console.error('No featured IPTV channel could be decoded by FFmpeg after the retry.');
  process.exitCode = 1;
}
