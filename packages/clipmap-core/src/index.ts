export const CORE_VERSION = '0.1.0';

export interface ClipMapCore {
  version: string;
}

export function createCore(): ClipMapCore {
  return { version: CORE_VERSION };
}

export * from './clip';
export * from './provenance';
export * from './notes';
export * from './linkage';
export * from './search';
export * from './export';
export * from './storage';
