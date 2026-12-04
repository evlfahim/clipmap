import { describe, it, expect } from 'vitest';
import { createCore, CORE_VERSION } from '../src/index';

describe('clipmap-core skeleton', () => {
  it('exposes a version', () => {
    expect(CORE_VERSION).toBe('0.1.0');
  });

  it('creates a core instance', () => {
    const core = createCore();
    expect(core.version).toBe(CORE_VERSION);
  });
});
