import type { Clip } from './clip.js';

export type LinkTargetType = 'note' | 'task' | 'code';

export const LINK_TARGET_TYPES: readonly LinkTargetType[] = ['note', 'task', 'code'];

export interface Link {
  id: string;
  clipId: string;
  targetType: LinkTargetType;
  targetId: string;
  createdAt: string;
}

export interface CreateLinkInput {
  id?: string;
  clipId: string;
  targetType: LinkTargetType;
  targetId: string;
  createdAt?: string;
}

export class LinkValidationError extends Error {
  readonly issues: string[];
  constructor(issues: string[]) {
    super(`Invalid link: ${issues.join('; ')}`);
    this.name = 'LinkValidationError';
    this.issues = issues;
  }
}

const ID_RE = /^[A-Za-z0-9_-]{1,128}$/;

function isValidDateString(s: unknown): s is string {
  if (typeof s !== 'string' || s.length === 0) return false;
  return !Number.isNaN(Date.parse(s));
}

function newId(prefix: string): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return crypto.randomUUID();
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

export function validateLink(input: unknown): string[] {
  const issues: string[] = [];
  if (typeof input !== 'object' || input === null) return ['link must be an object'];
  const l = input as Record<string, unknown>;
  if (typeof l.id !== 'string' || !ID_RE.test(l.id)) issues.push('id must match /^[A-Za-z0-9_-]{1,128}$/');
  if (typeof l.clipId !== 'string' || !ID_RE.test(l.clipId)) issues.push('clipId must match /^[A-Za-z0-9_-]{1,128}$/');
  if (typeof l.targetType !== 'string' || !LINK_TARGET_TYPES.includes(l.targetType as LinkTargetType)) issues.push(`targetType must be one of ${LINK_TARGET_TYPES.join(', ')}`);
  if (typeof l.targetId !== 'string' || !ID_RE.test(l.targetId)) issues.push('targetId must match /^[A-Za-z0-9_-]{1,128}$/');
  if (!isValidDateString(l.createdAt)) issues.push('createdAt must be a valid date string');
  return issues;
}

export function createLink(input: CreateLinkInput): Link {
  if (typeof input !== 'object' || input === null) throw new LinkValidationError(['input must be an object']);
  const issues: string[] = [];
  if (typeof input.clipId !== 'string' || !ID_RE.test(input.clipId)) issues.push('clipId is required and must match /^[A-Za-z0-9_-]{1,128}$/');
  if (typeof input.targetType !== 'string' || !LINK_TARGET_TYPES.includes(input.targetType)) issues.push(`targetType must be one of ${LINK_TARGET_TYPES.join(', ')}`);
  if (typeof input.targetId !== 'string' || !ID_RE.test(input.targetId)) issues.push('targetId is required and must match /^[A-Za-z0-9_-]{1,128}$/');
  if (input.createdAt !== undefined && !isValidDateString(input.createdAt)) issues.push('createdAt must be a valid date string');
  if (input.id !== undefined && (typeof input.id !== 'string' || !ID_RE.test(input.id))) issues.push('id must match /^[A-Za-z0-9_-]{1,128}$/');
  if (issues.length > 0) throw new LinkValidationError(issues);
  const link: Link = {
    id: input.id ?? newId('link'),
    clipId: input.clipId,
    targetType: input.targetType,
    targetId: input.targetId,
    createdAt: input.createdAt ? new Date(input.createdAt).toISOString() : new Date().toISOString(),
  };
  const problems = validateLink(link);
  if (problems.length > 0) throw new LinkValidationError(problems);
  return link;
}

function sameLink(a: Link, clipId: string, targetType: LinkTargetType, targetId: string): boolean {
  return a.clipId === clipId && a.targetType === targetType && a.targetId === targetId;
}

/** Add a link; returns a new array. Dedupes on (clipId, targetType, targetId). */
export function addLink(links: readonly Link[], link: Link): Link[] {
  const problems = validateLink(link);
  if (problems.length > 0) throw new LinkValidationError(problems);
  if (links.some((l) => sameLink(l, link.clipId, link.targetType, link.targetId))) return [...links];
  return [...links, link];
}

/** Remove a link by (clipId, targetType, targetId); returns a new array. */
export function removeLink(links: readonly Link[], clipId: string, targetType: LinkTargetType, targetId: string): Link[] {
  return links.filter((l) => !sameLink(l, clipId, targetType, targetId));
}

export function linksForClip(links: readonly Link[], clipId: string): Link[] {
  return links.filter((l) => l.clipId === clipId);
}

export function linksForTarget(links: readonly Link[], targetType: LinkTargetType, targetId: string): Link[] {
  return links.filter((l) => l.targetType === targetType && l.targetId === targetId);
}

export interface TrailEntry {
  link: Link;
  clip?: Clip;
}

/** Full clip trail for a target, ordered by clip capture time (oldest first). */
export function trailForTarget(links: readonly Link[], targetType: LinkTargetType, targetId: string, clips: readonly Clip[] = []): TrailEntry[] {
  const clipById = new Map(clips.map((c) => [c.id, c]));
  return linksForTarget(links, targetType, targetId)
    .map((link) => ({ link, clip: clipById.get(link.clipId) }))
    .sort((a, b) => {
      const ta = a.clip?.provenance.capturedAt ?? a.link.createdAt;
      const tb = b.clip?.provenance.capturedAt ?? b.link.createdAt;
      return Date.parse(ta) - Date.parse(tb);
    });
}
