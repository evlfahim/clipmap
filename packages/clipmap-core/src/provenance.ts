import type { ClipProvenance } from './clip.js';
import { ClipValidationError } from './clip.js';

export interface ProvenanceInput {
  sourceUrl?: string;
  sourceApp?: string;
  capturedAt?: string;
}

/** Normalize a source URL: trims, returns undefined for empty/missing, throws on invalid. */
export function normalizeSourceUrl(url: unknown): string | undefined {
  if (url === undefined || url === null) return undefined;
  if (typeof url !== 'string') throw new ClipValidationError(['sourceUrl must be a string']);
  const trimmed = url.trim();
  if (trimmed.length === 0) return undefined;
  try {
    return new URL(trimmed).toString();
  } catch {
    throw new ClipValidationError([`sourceUrl is not a valid URL: "${trimmed}"`]);
  }
}

/** Normalize a source app/context label. */
export function normalizeSourceApp(app: unknown): string | undefined {
  if (app === undefined || app === null) return undefined;
  if (typeof app !== 'string') throw new ClipValidationError(['sourceApp must be a string']);
  const trimmed = app.trim();
  return trimmed.length === 0 ? undefined : trimmed;
}

/**
 * Capture provenance for a clip. Missing/unknown sources are tolerated:
 * they are stored as undefined ("unknown") rather than failing capture.
 * Throws ClipValidationError only for malformed values (bad URL, bad timestamp).
 */
export function captureProvenance(input: ProvenanceInput = {}, now: Date = new Date()): ClipProvenance {
  const capturedAt = input.capturedAt ?? now.toISOString();
  const t = Date.parse(capturedAt);
  if (Number.isNaN(t)) throw new ClipValidationError(['capturedAt must be a valid date string']);
  return {
    sourceUrl: normalizeSourceUrl(input.sourceUrl),
    sourceApp: normalizeSourceApp(input.sourceApp),
    capturedAt: new Date(t).toISOString(),
  };
}

/** Human-readable provenance label, e.g. "example.com · Chrome" or "Unknown source". */
export function describeProvenance(prov: ClipProvenance | undefined | null): string {
  if (!prov) return 'Unknown source';
  const app = normalizeSourceApp(prov.sourceApp);
  let host: string | undefined;
  try {
    if (prov.sourceUrl) host = new URL(prov.sourceUrl).host;
  } catch {
    host = undefined;
  }
  if (!host && !app) return 'Unknown source';
  if (host && app) return `${host} · ${app}`;
  return host ?? app ?? 'Unknown source';
}

/** True when the clip has no usable source information. */
export function isUnknownSource(prov: ClipProvenance | undefined | null): boolean {
  if (!prov) return true;
  return !normalizeSourceApp(prov.sourceApp) && !normalizeSourceUrl(prov.sourceUrl);
}
