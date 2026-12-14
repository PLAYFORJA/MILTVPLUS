import { writeFile } from 'node:fs/promises';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { FEATURED_PUBLIC_CHANNELS, UNVERIFIED_PUBLIC_CHANNELS } from '../src/data/playlists.ts';
import { redactAuditUrl, redactUrlsInText } from './iptv-audit-redaction.ts';
import { classifyIptvPlaybackFailure, type IptvPlaybackFailureStatus } from '../src/utils/iptvPlaybackClassification.ts';

const execFileAsync = promisify(execFile);
const DECODE_SECONDS = 5;
const TIMEOUT_MS = 35_000;

type PlaybackResult = {
  name: string;
  country: string;
  streamUrl: string;
  ok: boolean;
  status: 'passed' | IptvPlaybackFailureStatus;
  detail: string;
};

async function probeChannel(channel: (typeof FEATURED_PUBLIC_CHANNELS)[number]): Promise<PlaybackResult> {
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
      status: 'passed',
      detail: DECODE_SECONDS + ' seconds of video decoded successfully',
    };
  } catch (error) {
    const details = error as { message?: string; stderr?: string; killed?: boolean; signal?: string };
    const stderr = typeof details.stderr === 'string' ? details.stderr.trim() : '';
    const detail = details.killed
      ? 'Decoder timed out after ' + TIMEOUT_MS + ' ms'
      : (stderr || details.message || 'FFmpeg could not decode this stream').slice(-1200);
    return {
      name: channel.name,
      country: channel.country || 'Global',
      streamUrl: channel.streamUrl,
      ok: false,
      status: classifyIptvPlaybackFailure(detail, details.message),
      detail,
    };
  }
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
const candidateResults = await mapWithConcurrency(UNVERIFIED_PUBLIC_CHANNELS, 2, probeChannel);
const safeResults = results.map((item) => ({
  ...item,
  streamUrl: redactAuditUrl(item.streamUrl),
  detail: redactUrlsInText(item.detail),
}));
const safeCandidateResults = candidateResults.map((item) => ({
  ...item,
  streamUrl: redactAuditUrl(item.streamUrl),
  detail: redactUrlsInText(item.detail),
}));
const report = {
  checkedAt: new Date().toISOString(),
  decodeSecondsPerChannel: DECODE_SECONDS,
  channelsChecked: safeResults.length,
  passed: safeResults.filter((item) => item.status === 'passed').length,
  blocked: safeResults.filter((item) => item.status === 'blocked').length,
  inconclusive: safeResults.filter((item) => item.status === 'inconclusive').length,
  failed: safeResults.filter((item) => item.status === 'failed').length,
  urlRedaction: 'origin-only; path, query, credentials and fragment removed',
  results: safeResults,
  candidateRevalidation: {
    channelsChecked: safeCandidateResults.length,
    passed: safeCandidateResults.filter((item) => item.status === 'passed').length,
    blocked: safeCandidateResults.filter((item) => item.status === 'blocked').length,
    inconclusive: safeCandidateResults.filter((item) => item.status === 'inconclusive').length,
    failed: safeCandidateResults.filter((item) => item.status === 'failed').length,
    note: 'Candidates remain excluded from the active catalog until they are reviewed and promoted manually.',
    results: safeCandidateResults,
  },
};

await writeFile('iptv-playback-report.json', JSON.stringify(report, null, 2));
console.log(JSON.stringify(report, null, 2));
console.log(`Candidate revalidation: ${report.candidateRevalidation.passed}/${report.candidateRevalidation.channelsChecked} decoded; candidates are not promoted automatically.`);

if (report.failed > 0) {
  console.error(`${report.failed} featured IPTV source(s) returned a definitive missing/invalid-stream error.`);
  process.exitCode = 1;
} else if (report.passed === 0) {
  console.error('No featured IPTV channel could be decoded by FFmpeg.');
  process.exitCode = 1;
} else if (report.blocked > 0 || report.inconclusive > 0) {
  console.warn(`${report.blocked} blocked and ${report.inconclusive} inconclusive IPTV source(s) require regional/manual verification.`);
}
