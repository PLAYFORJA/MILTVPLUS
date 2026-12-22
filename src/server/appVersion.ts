export interface MiltvplusVersionSources {
  releaseVersion?: string | null;
  packageVersion?: string | null;
  buildVersion?: string | null;
}

/** Resolve the API version consistently in npm, Vercel, and bundled desktop runtimes. */
export function resolveMiltvplusVersion(sources: MiltvplusVersionSources): string {
  for (const candidate of [sources.releaseVersion, sources.packageVersion, sources.buildVersion]) {
    if (typeof candidate === 'string' && candidate.trim()) return candidate.trim();
  }
  return 'development';
}
