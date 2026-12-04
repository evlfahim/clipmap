import { describe, it, expect } from 'vitest';
import { createClip } from '../src/clip';
import { createLink, validateLink, addLink, removeLink, linksForClip, linksForTarget, trailForTarget, LinkValidationError } from '../src/linkage';

const clip = (id: string, capturedAt?: string) => createClip({ id, type: 'text', content: 'x', capturedAt: capturedAt ?? '2026-01-01T00:00:00.000Z' });

describe('createLink', () => {
  it('creates a link with generated id and timestamp', () => {
    const l = createLink({ clipId: 'clip-1', targetType: 'note', targetId: 'note-1' });
    expect(l.id).toBeTruthy();
    expect(l.clipId).toBe('clip-1');
    expect(l.targetType).toBe('note');
    expect(l.targetId).toBe('note-1');
    expect(Number.isNaN(Date.parse(l.createdAt))).toBe(false);
  });
  it('validates input', () => {
    expect(() => createLink({ clipId: '', targetType: 'note', targetId: 'n1' } as any)).toThrow(LinkValidationError);
    expect(() => createLink({ clipId: 'c1', targetType: 'bogus' as any, targetId: 'n1' })).toThrow(LinkValidationError);
    expect(() => createLink({ clipId: 'c1', targetType: 'note', targetId: '' })).toThrow(LinkValidationError);
    expect(() => createLink({ clipId: 'c1', targetType: 'note', targetId: 'n1', createdAt: 'not-a-date' })).toThrow(LinkValidationError);
  });
  it('validateLink reports issues', () => {
    expect(validateLink({})).toContain('id must match /^[A-Za-z0-9_-]{1,128}$/');
    expect(validateLink(createLink({ clipId: 'c1', targetType: 'task', targetId: 't1' }))).toEqual([]);
  });
});

describe('addLink/removeLink', () => {
  it('adds and dedupes', () => {
    const l = createLink({ id: 'l1', clipId: 'c1', targetType: 'note', targetId: 'n1' });
    const once = addLink([], l);
    expect(once).toHaveLength(1);
    const twice = addLink(once, createLink({ id: 'l2', clipId: 'c1', targetType: 'note', targetId: 'n1' }));
    expect(twice).toHaveLength(1);
  });
  it('removes by triple', () => {
    const l = createLink({ id: 'l1', clipId: 'c1', targetType: 'code', targetId: 's1' });
    const out = removeLink([l], 'c1', 'code', 's1');
    expect(out).toHaveLength(0);
    expect(removeLink([l], 'c1', 'code', 'other')).toHaveLength(1);
  });
});

describe('queries', () => {
  const c1 = clip('c1', '2026-01-01T00:00:00.000Z');
  const c2 = clip('c2', '2026-01-03T00:00:00.000Z');
  const c3 = clip('c3', '2026-01-02T00:00:00.000Z');
  const links = [
    createLink({ id: 'l1', clipId: 'c1', targetType: 'task', targetId: 't1' }),
    createLink({ id: 'l2', clipId: 'c2', targetType: 'task', targetId: 't1' }),
    createLink({ id: 'l3', clipId: 'c3', targetType: 'task', targetId: 't1' }),
    createLink({ id: 'l4', clipId: 'c1', targetType: 'note', targetId: 'n1' }),
  ];
  it('linksForClip', () => {
    expect(linksForClip(links, 'c1').map((l) => l.id)).toEqual(['l1', 'l4']);
  });
  it('linksForTarget', () => {
    expect(linksForTarget(links, 'task', 't1').map((l) => l.id)).toEqual(['l1', 'l2', 'l3']);
  });
  it('trailForTarget orders by capture time', () => {
    const trail = trailForTarget(links, 'task', 't1', [c1, c2, c3]);
    expect(trail.map((e) => e.link.id)).toEqual(['l1', 'l3', 'l2']);
    expect(trail[0].clip?.id).toBe('c1');
  });
  it('trailForTarget works without clips', () => {
    const trail = trailForTarget(links, 'task', 't1');
    expect(trail).toHaveLength(3);
    expect(trail[0].clip).toBeUndefined();
  });
});
