import { describe, it, expect } from 'vitest';
import { createClip, updateClip, validateClip, ClipValidationError, CLIP_TYPES } from '../src/index';

describe('createClip', () => {
  it('creates a text clip with generated id and timestamps', () => {
    const clip = createClip({ type: 'text', content: 'hello' });
    expect(clip.id).toBeTruthy();
    expect(clip.type).toBe('text');
    expect(clip.content).toBe('hello');
    expect(clip.tags).toEqual([]);
    expect(Date.parse(clip.provenance.capturedAt)).not.toBeNaN();
    expect(Date.parse(clip.createdAt)).not.toBeNaN();
    expect(validateClip(clip)).toEqual([]);
  });

  it('creates an image clip', () => {
    const clip = createClip({ type: 'image', image: { data: 'aGVsbG8=', mimeType: 'image/png', width: 2, height: 2 } });
    expect(clip.image?.mimeType).toBe('image/png');
    expect(validateClip(clip)).toEqual([]);
  });

  it('creates a link clip with valid URL', () => {
    const clip = createClip({ type: 'link', content: 'https://example.com/x' });
    expect(clip.type).toBe('link');
  });

  it('rejects invalid type', () => {
    // @ts-expect-error invalid type
    expect(() => createClip({ type: 'video', content: 'x' })).toThrow(ClipValidationError);
  });

  it('rejects empty content for non-image clips', () => {
    expect(() => createClip({ type: 'text', content: '  ' })).toThrow(ClipValidationError);
  });

  it('rejects image clip without image', () => {
    expect(() => createClip({ type: 'image' })).toThrow(ClipValidationError);
  });

  it('rejects invalid link URL', () => {
    expect(() => createClip({ type: 'link', content: 'not-a-url' })).toThrow(ClipValidationError);
  });

  it('normalizes and dedupes tags', () => {
    const clip = createClip({ type: 'text', content: 'x', tags: [' Foo ', 'foo', 'BAR'] });
    expect(clip.tags).toEqual(['foo', 'bar']);
  });

  it('rejects invalid tags', () => {
    expect(() => createClip({ type: 'text', content: 'x', tags: ['bad tag!'] })).toThrow(ClipValidationError);
  });

  it('records provenance', () => {
    const clip = createClip({ type: 'code', content: 'const a = 1;', sourceUrl: 'https://example.com', sourceApp: 'VS Code' });
    expect(clip.provenance.sourceUrl).toBe('https://example.com/');
    expect(clip.provenance.sourceApp).toBe('VS Code');
  });

  it('exposes all clip types', () => {
    expect(CLIP_TYPES).toEqual(['text', 'image', 'link', 'code']);
  });
});

describe('validateClip', () => {
  it('flags missing provenance', () => {
    const issues = validateClip({ id: 'a', type: 'text', content: 'x', tags: [], createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() });
    expect(issues).toContain('provenance is required');
  });

  it('flags bad image data', () => {
    const clip = createClip({ type: 'image', image: { data: 'aGVsbG8=', mimeType: 'image/png' } });
    const bad = { ...clip, image: { data: '!!!not-base64!!!', mimeType: 'image/png' } };
    expect(validateClip(bad).some(i => i.includes('base64'))).toBe(true);
  });
});

describe('updateClip', () => {
  it('patches content and bumps updatedAt', async () => {
    const clip = createClip({ type: 'text', content: 'old' });
    await new Promise(r => setTimeout(r, 5));
    const updated = updateClip(clip, { content: 'new', tags: ['x'] });
    expect(updated.content).toBe('new');
    expect(updated.tags).toEqual(['x']);
    expect(Date.parse(updated.updatedAt)).toBeGreaterThanOrEqual(Date.parse(clip.updatedAt));
    expect(updated.id).toBe(clip.id);
  });

  it('rejects invalid patch', () => {
    const clip = createClip({ type: 'text', content: 'x' });
    expect(() => updateClip(clip, { content: '' })).toThrow(ClipValidationError);
  });
});
