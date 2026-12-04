import { captureProvenance } from './provenance.js';

export type ClipType = 'text' | 'image' | 'link' | 'code';

export const CLIP_TYPES: readonly ClipType[] = ['text', 'image', 'link', 'code'];

export interface ClipImage {
  /** base64-encoded image data (no data: prefix) */
  data: string;
  mimeType: string;
  width?: number;
  height?: number;
}

export interface ClipProvenance {
  /** source URL of the page/app the clip came from */
  sourceUrl?: string;
  /** source app/context, e.g. "Chrome", "Terminal" */
  sourceApp?: string;
  /** ISO 8601 timestamp of capture */
  capturedAt: string;
}

export interface Clip {
  id: string;
  type: ClipType;
  /** text content (for text/link/code); may be empty for image clips */
  content: string;
  image?: ClipImage;
  provenance: ClipProvenance;
  tags: string[];
  createdAt: string;
  updatedAt: string;
}

export interface CreateClipInput {
  id?: string;
  type: ClipType;
  content?: string;
  image?: ClipImage;
  sourceUrl?: string;
  sourceApp?: string;
  capturedAt?: string;
  tags?: string[];
}

export class ClipValidationError extends Error {
  readonly issues: string[];
  constructor(issues: string[]) {
    super(`Invalid clip: ${issues.join('; ')}`);
    this.name = 'ClipValidationError';
    this.issues = issues;
  }
}

const ID_RE = /^[A-Za-z0-9_-]{1,128}$/;
const TAG_RE = /^[\p{L}\p{N}][\p{L}\p{N} _-]{0,63}$/u;

function isValidDateString(s: string): boolean {
  if (typeof s !== 'string' || s.length === 0) return false;
  const t = Date.parse(s);
  return !Number.isNaN(t);
}

function normalizeTags(tags: unknown): string[] {
  if (tags === undefined || tags === null) return [];
  if (!Array.isArray(tags)) throw new ClipValidationError(['tags must be an array of strings']);
  const out: string[] = [];
  for (const t of tags) {
    if (typeof t !== 'string') throw new ClipValidationError(['tags must be an array of strings']);
    const tag = t.trim().toLowerCase();
    if (tag.length === 0) continue;
    if (!TAG_RE.test(tag)) throw new ClipValidationError([`invalid tag: "${t}"`]);
    if (!out.includes(tag)) out.push(tag);
  }
  return out;
}

export function validateClip(input: unknown): string[] {
  const issues: string[] = [];
  if (typeof input !== 'object' || input === null) return ['clip must be an object'];
  const c = input as Record<string, unknown>;

  if (typeof c.id !== 'string' || !ID_RE.test(c.id)) issues.push('id must match /^[A-Za-z0-9_-]{1,128}$/');
  if (typeof c.type !== 'string' || !CLIP_TYPES.includes(c.type as ClipType)) issues.push(`type must be one of ${CLIP_TYPES.join(', ')}`);
  if (typeof c.content !== 'string') issues.push('content must be a string');
  if (c.type === 'image' && !c.image) issues.push('image clips require an image');
  if (c.type !== 'image' && typeof c.content === 'string' && c.content.trim().length === 0) issues.push('non-image clips require non-empty content');
  if (c.type === 'link' && typeof c.content === 'string' && c.content.trim().length > 0) {
    try { new URL(c.content); } catch { issues.push('link clip content must be a valid URL'); }
  }
  if (c.image !== undefined) {
    const img = c.image as Record<string, unknown>;
    if (typeof img !== 'object' || img === null) issues.push('image must be an object');
    else {
      if (typeof img.data !== 'string' || img.data.length === 0) issues.push('image.data must be a non-empty base64 string');
      else if (!/^[A-Za-z0-9+/=\r\n]+$/.test(img.data)) issues.push('image.data must be base64');
      if (typeof img.mimeType !== 'string' || !/^image\/[a-z0-9.+-]+$/i.test(img.mimeType)) issues.push('image.mimeType must be an image/* MIME type');
      if (img.width !== undefined && (typeof img.width !== 'number' || img.width <= 0)) issues.push('image.width must be a positive number');
      if (img.height !== undefined && (typeof img.height !== 'number' || img.height <= 0)) issues.push('image.height must be a positive number');
    }
  }
  const prov = c.provenance as Record<string, unknown> | undefined;
  if (typeof prov !== 'object' || prov === null) issues.push('provenance is required');
  else {
    if (typeof prov.capturedAt !== 'string' || !isValidDateString(prov.capturedAt)) issues.push('provenance.capturedAt must be a valid date string');
    if (prov.sourceUrl !== undefined) {
      if (typeof prov.sourceUrl !== 'string') issues.push('provenance.sourceUrl must be a string');
      else { try { new URL(prov.sourceUrl); } catch { issues.push('provenance.sourceUrl must be a valid URL'); } }
    }
    if (prov.sourceApp !== undefined && typeof prov.sourceApp !== 'string') issues.push('provenance.sourceApp must be a string');
  }
  if (!Array.isArray(c.tags)) issues.push('tags must be an array');
  else {
    for (const t of c.tags) if (typeof t !== 'string') issues.push('tags must be strings');
  }
  if (typeof c.createdAt !== 'string' || !isValidDateString(c.createdAt)) issues.push('createdAt must be a valid date string');
  if (typeof c.updatedAt !== 'string' || !isValidDateString(c.updatedAt)) issues.push('updatedAt must be a valid date string');
  return issues;
}

function newId(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return crypto.randomUUID();
  return `clip-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

export function createClip(input: CreateClipInput): Clip {
  if (typeof input !== 'object' || input === null) throw new ClipValidationError(['input must be an object']);
  const issues: string[] = [];
  if (!CLIP_TYPES.includes(input.type)) issues.push(`type must be one of ${CLIP_TYPES.join(', ')}`);
  const tags = normalizeTags(input.tags);
  const now = new Date().toISOString();
  const capturedAt = input.capturedAt ?? now;
  if (!isValidDateString(capturedAt)) issues.push('capturedAt must be a valid date string');
  if (input.image !== undefined) {
    const img = input.image;
    if (typeof img.data !== 'string' || img.data.length === 0) issues.push('image.data must be a non-empty base64 string');
    if (typeof img.mimeType !== 'string' || !/^image\/[a-z0-9.+-]+$/i.test(img.mimeType)) issues.push('image.mimeType must be an image/* MIME type');
  }
  if (input.type === 'image' && !input.image) issues.push('image clips require an image');
  if (input.type !== 'image' && (input.content ?? '').trim().length === 0) issues.push('non-image clips require non-empty content');
  if (input.type === 'link' && (input.content ?? '').trim().length > 0) {
    try { new URL(input.content as string); } catch { issues.push('link clip content must be a valid URL'); }
  }
  if (issues.length > 0) throw new ClipValidationError(issues);

  const clip: Clip = {
    id: input.id ?? newId(),
    type: input.type,
    content: input.content ?? '',
    image: input.image,
    provenance: captureProvenance({ sourceUrl: input.sourceUrl, sourceApp: input.sourceApp, capturedAt }),
    tags,
    createdAt: now,
    updatedAt: now,
  };
  const problems = validateClip(clip);
  if (problems.length > 0) throw new ClipValidationError(problems);
  return clip;
}

export function updateClip(clip: Clip, patch: Partial<CreateClipInput>): Clip {
  const merged: Clip = {
    ...clip,
    ...(patch.type !== undefined ? { type: patch.type } : {}),
    ...(patch.content !== undefined ? { content: patch.content } : {}),
    ...(patch.image !== undefined ? { image: patch.image } : {}),
    provenance: {
      ...clip.provenance,
      ...(patch.sourceUrl !== undefined ? { sourceUrl: patch.sourceUrl } : {}),
      ...(patch.sourceApp !== undefined ? { sourceApp: patch.sourceApp } : {}),
      ...(patch.capturedAt !== undefined ? { capturedAt: new Date(patch.capturedAt).toISOString() } : {}),
    },
    tags: patch.tags !== undefined ? normalizeTags(patch.tags) : clip.tags,
    updatedAt: new Date().toISOString(),
  };
  const problems = validateClip(merged);
  if (problems.length > 0) throw new ClipValidationError(problems);
  return merged;
}
