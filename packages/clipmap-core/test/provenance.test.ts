import { describe, it, expect } from 'vitest';
import { captureProvenance, describeProvenance, isUnknownSource, normalizeSourceUrl, normalizeSourceApp, ClipValidationError, createClip } from '../src/index';

describe('captureProvenance', () => {
  it('captures url, app and timestamp', () => {
    const p = captureProvenance({ sourceUrl: 'https://example.com/a', sourceApp: 'Chrome', capturedAt: '2026-01-01T00:00:00Z' });
    expect(p.sourceUrl).toBe('https://example.com/a');
    expect(p.sourceApp).toBe('Chrome');
    expect(p.capturedAt).toBe('2026-01-01T00:00:00.000Z');
  });

  it('tolerates missing sources (unknown)', () => {
    const p = captureProvenance({});
    expect(p.sourceUrl).toBeUndefined();
    expect(p.sourceApp).toBeUndefined();
    expect(Date.parse(p.capturedAt)).not.toBeNaN();
  });

  it('normalizes empty strings to undefined', () => {
    const p = captureProvenance({ sourceUrl: '  ', sourceApp: '' });
    expect(p.sourceUrl).toBeUndefined();
    expect(p.sourceApp).toBeUndefined();
  });

  it('throws on invalid URL', () => {
    expect(() => captureProvenance({ sourceUrl: 'not a url' })).toThrow(ClipValidationError);
  });

  it('throws on invalid timestamp', () => {
    expect(() => captureProvenance({ capturedAt: 'garbage' })).toThrow(ClipValidationError);
  });

  it('normalizes URL to canonical form', () => {
    expect(captureProvenance({ sourceUrl: 'https://example.com' }).sourceUrl).toBe('https://example.com/');
  });
});

describe('describeProvenance / isUnknownSource', () => {
  it('describes host and app', () => {
    expect(describeProvenance({ sourceUrl: 'https://example.com/x', sourceApp: 'Chrome', capturedAt: '2026-01-01T00:00:00Z' })).toBe('example.com · Chrome');
  });
  it('describes host only', () => {
    expect(describeProvenance({ sourceUrl: 'https://example.com', capturedAt: '2026-01-01T00:00:00Z' })).toBe('example.com');
  });
  it('describes app only', () => {
    expect(describeProvenance({ sourceApp: 'Terminal', capturedAt: '2026-01-01T00:00:00Z' })).toBe('Terminal');
  });
  it('returns Unknown source for empty/missing', () => {
    expect(describeProvenance(undefined)).toBe('Unknown source');
    expect(describeProvenance({ capturedAt: '2026-01-01T00:00:00Z' })).toBe('Unknown source');
  });
  it('isUnknownSource detects missing sources', () => {
    expect(isUnknownSource(undefined)).toBe(true);
    expect(isUnknownSource({ capturedAt: '2026-01-01T00:00:00Z' })).toBe(true);
    expect(isUnknownSource({ sourceApp: 'X', capturedAt: '2026-01-01T00:00:00Z' })).toBe(false);
  });
});

describe('createClip provenance integration', () => {
  it('stores normalized provenance', () => {
    const clip = createClip({ type: 'text', content: 'x', sourceUrl: 'https://example.com', sourceApp: '  ' });
    expect(clip.provenance.sourceUrl).toBe('https://example.com/');
    expect(clip.provenance.sourceApp).toBeUndefined();
  });
  it('rejects invalid sourceUrl', () => {
    expect(() => createClip({ type: 'text', content: 'x', sourceUrl: 'nope' })).toThrow(ClipValidationError);
  });
});

describe('normalize helpers', () => {
  it('normalizeSourceUrl trims and validates', () => {
    expect(normalizeSourceUrl('  https://a.com/b ')).toBe('https://a.com/b');
  });
  it('normalizeSourceApp trims', () => {
    expect(normalizeSourceApp('  App ')).toBe('App');
  });
});
