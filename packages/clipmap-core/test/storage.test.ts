import { describe, it, expect, beforeEach } from 'vitest';
import {
  ClipMapStore, MemoryStorage, indexedDBAdapter, serializeMap, deserializeMap,
  emptyMap, StorageError, MAP_STORAGE_VERSION, type MapData,
} from '../src/storage';
import { createClip } from '../src/clip';
import { createNote, createTask } from '../src/notes';
import { createLink } from '../src/linkage';

function sampleMap(): MapData {
  const c = createClip({ type: 'text', content: 'hello', sourceApp: 'Test', tags: ['a'] });
  const n = createNote({ title: 'note', body: 'body' });
  const t = createTask({ title: 'task' });
  const l = createLink({ clipId: c.id, targetType: 'task', targetId: t.id });
  return { clips: [c], notes: [n], tasks: [t], links: [l] };
}

describe('serializeMap / deserializeMap', () => {
  it('round-trips a map', () => {
    const data = sampleMap();
    const json = serializeMap(data, '2026-01-01T00:00:00.000Z');
    const parsed = deserializeMap(json);
    expect(parsed.clips).toHaveLength(1);
    expect(parsed.notes).toHaveLength(1);
    expect(parsed.tasks).toHaveLength(1);
    expect(parsed.links).toHaveLength(1);
    expect(parsed.clips[0].id).toBe(data.clips[0].id);
  });

  it('includes version and exportedAt', () => {
    const json = serializeMap(sampleMap(), '2026-01-01T00:00:00.000Z');
    const obj = JSON.parse(json);
    expect(obj.version).toBe(MAP_STORAGE_VERSION);
    expect(obj.exportedAt).toBe('2026-01-01T00:00:00.000Z');
  });

  it('rejects invalid JSON', () => {
    expect(() => deserializeMap('not json')).toThrow(StorageError);
  });

  it('rejects unsupported version', () => {
    expect(() => deserializeMap(JSON.stringify({ version: 999, clips: [], notes: [], tasks: [], links: [] }))).toThrow(StorageError);
  });

  it('rejects non-array fields', () => {
    expect(() => deserializeMap(JSON.stringify({ clips: 'x', notes: [], tasks: [], links: [] }))).toThrow(StorageError);
  });

  it('defaults missing arrays to empty', () => {
    const data = deserializeMap(JSON.stringify({ version: 1 }));
    expect(data).toEqual(emptyMap());
  });

  it('rejects dangling link references', () => {
    const data = sampleMap();
    data.links = [{ ...data.links[0], targetId: 'nonexistent' }];
    expect(() => serializeMap(data)).toThrow(StorageError);
  });
});

describe('ClipMapStore (memory)', () => {
  let store: ClipMapStore;
  beforeEach(() => { store = ClipMapStore.inMemory(); });

  it('returns empty map when nothing stored', async () => {
    const data = await store.load();
    expect(data).toEqual(emptyMap());
  });

  it('saves and loads a map', async () => {
    const data = sampleMap();
    await store.save(data);
    const loaded = await store.load();
    expect(loaded.clips[0].id).toBe(data.clips[0].id);
    expect(loaded.links[0].targetId).toBe(data.links[0].targetId);
  });

  it('clear removes the stored map', async () => {
    await store.save(sampleMap());
    await store.clear();
    expect(await store.load()).toEqual(emptyMap());
  });

  it('importJSON validates, saves, and returns data', async () => {
    const json = serializeMap(sampleMap(), '2026-01-01T00:00:00.000Z');
    const imported = await store.importJSON(json);
    expect(imported.clips).toHaveLength(1);
    expect((await store.load()).clips).toHaveLength(1);
  });

  it('exportJSON returns a valid map file', async () => {
    const json = await store.exportJSON(sampleMap(), '2026-01-01T00:00:00.000Z');
    expect(JSON.parse(json).version).toBe(MAP_STORAGE_VERSION);
  });
});

describe('ClipMapStore (IndexedDB)', () => {
  it('round-trips via indexedDBAdapter', async () => {
    const { indexedDB } = await import('fake-indexeddb');
    (globalThis as Record<string, unknown>).indexedDB = indexedDB;
    const store = new ClipMapStore(indexedDBAdapter(`clipmap-test-${Date.now()}`));
    const data = sampleMap();
    await store.save(data);
    const loaded = await store.load();
    expect(loaded.clips[0].id).toBe(data.clips[0].id);
    expect(loaded.tasks[0].title).toBe('task');
    await store.clear();
    expect(await store.load()).toEqual(emptyMap());
  });
});
