import { describe, it, expect } from 'vitest';
import { createClip } from '../src/clip';
import { createNote, createTask } from '../src/notes';
import { searchAll, highlight } from '../src/search';

describe('searchAll', () => {
  const clip = createClip({ type: 'text', content: 'remember to buy milk and eggs', tags: ['errands'], sourceApp: 'Notes' });
  const codeClip = createClip({ type: 'code', content: 'const x = 42;', tags: ['code'] });
  const note = createNote({ title: 'Shopping list', body: 'buy milk and eggs', tags: ['errands'] });
  const task = createTask({ title: 'Buy milk', description: 'milk and eggs', tags: ['errands'] });

  it('finds matches across clips, notes, tasks', () => {
    const results = searchAll('milk', { clips: [clip], notes: [note], tasks: [task] });
    const types = results.map((r) => r.type).sort();
    expect(types).toEqual(['clip', 'note', 'task']);
  });

  it('returns empty for empty query', () => {
    expect(searchAll('', { clips: [clip] })).toEqual([]);
    expect(searchAll('   ', { clips: [clip] })).toEqual([]);
  });

  it('returns empty when nothing matches', () => {
    expect(searchAll('zzz-no-match', { clips: [clip], notes: [note], tasks: [task] })).toEqual([]);
  });

  it('is case-insensitive', () => {
    const results = searchAll('MILK', { clips: [clip] });
    expect(results).toHaveLength(1);
  });

  it('sorts by score descending', () => {
    const results = searchAll('errands', { clips: [clip], notes: [note], tasks: [task] });
    for (let i = 1; i < results.length; i++) expect(results[i - 1].score).toBeGreaterThanOrEqual(results[i].score);
  });

  it('matches tags with higher weight than content', () => {
    const results = searchAll('errands', { clips: [clip] });
    expect(results[0].field).toBe('tags');
  });

  it('produces a snippet around the first match', () => {
    const results = searchAll('eggs', { clips: [clip] });
    expect(results[0].snippet).toContain('eggs');
  });

  it('includes matches with positions', () => {
    const results = searchAll('milk', { clips: [clip] });
    expect(results[0].matches.length).toBeGreaterThan(0);
    expect(results[0].matches[0].start).toBeLessThan(results[0].matches[0].end);
  });

  it('searches code clips', () => {
    const results = searchAll('const', { clips: [codeClip] });
    expect(results).toHaveLength(1);
    expect(results[0].type).toBe('clip');
  });

  it('handles image clips with no content', () => {
    const img = createClip({ type: 'image', image: { data: 'aGVsbG8=', mimeType: 'image/png' }, tags: ['screenshot'] });
    const results = searchAll('screenshot', { clips: [img] });
    expect(results).toHaveLength(1);
    expect(results[0].title).toContain('Image');
  });
});

describe('highlight', () => {
  it('marks matching segments', () => {
    const segments = highlight('buy milk and eggs', 'milk');
    const matched = segments.filter((s) => s.match).map((s) => s.text);
    expect(matched).toEqual(['milk']);
  });

  it('is case-insensitive', () => {
    const segments = highlight('Buy MILK', 'milk');
    expect(segments.filter((s) => s.match).map((s) => s.text)).toEqual(['MILK']);
  });

  it('returns single non-match segment for empty query', () => {
    expect(highlight('hello', '')).toEqual([{ text: 'hello', match: false }]);
  });

  it('merges overlapping matches', () => {
    const segments = highlight('aaaa', 'aa');
    const matched = segments.filter((s) => s.match).map((s) => s.text).join('');
    expect(matched).toBe('aaaa');
  });

  it('handles multiple terms', () => {
    const segments = highlight('milk eggs', 'milk eggs');
    expect(segments.filter((s) => s.match)).toHaveLength(2);
  });
});
