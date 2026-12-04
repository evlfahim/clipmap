export const CORE_VERSION = '0.1.0';

export interface ClipMapCore {
  version: string;
}

export function createCore(): ClipMapCore {
  return { version: CORE_VERSION };
}

export * from './clip.js';
export * from './provenance.js';
export * from './notes.js';
export * from './linkage.js';
export * from './search.js';
export * from './export.js';
export * from './storage.js';
