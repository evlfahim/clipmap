import type { Clip } from './clip.js';
import type { Note, Task } from './notes.js';
import type { Link } from './linkage.js';
import { validateClip } from './clip.js';
import { validateNote, validateTask } from './notes.js';
import { validateLink } from './linkage.js';

export interface MapData {
  clips: Clip[];
  notes: Note[];
  tasks: Task[];
  links: Link[];
}

export const MAP_STORAGE_VERSION = 1;

export interface MapFile {
  version: number;
  exportedAt: string;
  clips: Clip[];
  notes: Note[];
  tasks: Task[];
  links: Link[];
}

export class StorageError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'StorageError';
  }
}

export function emptyMap(): MapData {
  return { clips: [], notes: [], tasks: [], links: [] };
}

function validateMapData(data: unknown): MapData {
  if (typeof data !== 'object' || data === null) throw new StorageError('map data must be an object');
  const d = data as Record<string, unknown>;
  for (const key of ['clips', 'notes', 'tasks', 'links'] as const) {
    if (!Array.isArray(d[key])) throw new StorageError(`map data "${key}" must be an array`);
  }
  const clips = d.clips as Clip[];
  const notes = d.notes as Note[];
  const tasks = d.tasks as Task[];
  const links = d.links as Link[];
  for (const c of clips) {
    const issues = validateClip(c);
    if (issues.length > 0) throw new StorageError(`invalid clip ${c?.id ?? '(unknown)'}: ${issues.join('; ')}`);
  }
  for (const n of notes) {
    const issues = validateNote(n);
    if (issues.length > 0) throw new StorageError(`invalid note ${n?.id ?? '(unknown)'}: ${issues.join('; ')}`);
  }
  for (const t of tasks) {
    const issues = validateTask(t);
    if (issues.length > 0) throw new StorageError(`invalid task ${t?.id ?? '(unknown)'}: ${issues.join('; ')}`);
  }
  for (const l of links) {
    const issues = validateLink(l);
    if (issues.length > 0) throw new StorageError(`invalid link ${l?.id ?? '(unknown)'}: ${issues.join('; ')}`);
  }
  // referential integrity
  const clipIds = new Set(clips.map((c) => c.id));
  const noteIds = new Set(notes.map((n) => n.id));
  const taskIds = new Set(tasks.map((t) => t.id));
  for (const l of links) {
    if (!clipIds.has(l.clipId)) throw new StorageError(`link ${l.id} references missing clip ${l.clipId}`);
    const targetIds = l.targetType === 'note' ? noteIds : l.targetType === 'task' ? taskIds : new Set([l.targetId]);
    if (l.targetType !== 'code' && !targetIds.has(l.targetId)) {
      throw new StorageError(`link ${l.id} references missing ${l.targetType} ${l.targetId}`);
    }
  }
  return { clips, notes, tasks, links };
}

export function serializeMap(data: MapData, exportedAt?: string): string {
  const validated = validateMapData(data);
  const file: MapFile = {
    version: MAP_STORAGE_VERSION,
    exportedAt: exportedAt ?? new Date().toISOString(),
    ...validated,
  };
  return JSON.stringify(file, null, 2);
}

export function deserializeMap(json: string): MapData {
  let parsed: unknown;
  try {
    parsed = JSON.parse(json);
  } catch (e) {
    throw new StorageError(`invalid JSON: ${(e as Error).message}`);
  }
  if (typeof parsed !== 'object' || parsed === null) throw new StorageError('map file must be an object');
  const p = parsed as Record<string, unknown>;
  if (p.version !== undefined && p.version !== MAP_STORAGE_VERSION) {
    throw new StorageError(`unsupported map version ${String(p.version)}`);
  }
  return validateMapData({
    clips: p.clips ?? [],
    notes: p.notes ?? [],
    tasks: p.tasks ?? [],
    links: p.links ?? [],
  });
}

/** Minimal IDB-like interface so core stays DOM-free and testable. */
export interface KeyValueDB {
  get(key: string): Promise<unknown>;
  set(key: string, value: unknown): Promise<void>;
  delete(key: string): Promise<void>;
}

const MAP_KEY = 'clipmap-map';

export class MemoryStorage implements KeyValueDB {
  private store = new Map<string, unknown>();
  async get(key: string) { return this.store.get(key); }
  async set(key: string, value: unknown) { this.store.set(key, value); }
  async delete(key: string) { this.store.delete(key); }
}

/** Wrap a real IndexedDB database (or fake-indexeddb) in the KeyValueDB interface. */
export function indexedDBAdapter(dbName: string, storeName = 'kv'): KeyValueDB {
  const g = globalThis as { indexedDB?: { open(name: string, version?: number): any } };
  if (!g.indexedDB) throw new StorageError('indexedDB is not available in this environment');
  return {
    get(key) {
      return new Promise((resolve, reject) => {
        const req = g.indexedDB!.open(dbName, 1);
        req.onupgradeneeded = () => { if (!req.result.objectStoreNames.contains(storeName)) req.result.createObjectStore(storeName); };
        req.onerror = () => reject(req.error);
        req.onsuccess = () => {
          const db = req.result;
          const tx = db.transaction(storeName, 'readonly');
          const r = tx.objectStore(storeName).get(key);
          r.onsuccess = () => { db.close(); resolve(r.result); };
          r.onerror = () => { db.close(); reject(r.error); };
        };
      });
    },
    set(key, value) {
      return new Promise((resolve, reject) => {
        const req = g.indexedDB!.open(dbName, 1);
        req.onupgradeneeded = () => { if (!req.result.objectStoreNames.contains(storeName)) req.result.createObjectStore(storeName); };
        req.onerror = () => reject(req.error);
        req.onsuccess = () => {
          const db = req.result;
          const tx = db.transaction(storeName, 'readwrite');
          tx.objectStore(storeName).put(value, key);
          tx.oncomplete = () => { db.close(); resolve(); };
          tx.onerror = () => { db.close(); reject(tx.error); };
        };
      });
    },
    delete(key) {
      return new Promise((resolve, reject) => {
        const req = g.indexedDB!.open(dbName, 1);
        req.onupgradeneeded = () => { if (!req.result.objectStoreNames.contains(storeName)) req.result.createObjectStore(storeName); };
        req.onerror = () => reject(req.error);
        req.onsuccess = () => {
          const db = req.result;
          const tx = db.transaction(storeName, 'readwrite');
          tx.objectStore(storeName).delete(key);
          tx.oncomplete = () => { db.close(); resolve(); };
          tx.onerror = () => { db.close(); reject(tx.error); };
        };
      });
    },
  };
}

export class ClipMapStore {
  constructor(private kv: KeyValueDB) {}

  static withIndexedDB(dbName = 'clipmap'): ClipMapStore {
    return new ClipMapStore(indexedDBAdapter(dbName));
  }

  static inMemory(): ClipMapStore {
    return new ClipMapStore(new MemoryStorage());
  }

  async load(): Promise<MapData> {
    const raw = await this.kv.get(MAP_KEY);
    if (raw === undefined || raw === null) return emptyMap();
    if (typeof raw === 'string') return deserializeMap(raw);
    if (typeof raw === 'object') return validateMapData(raw);
    throw new StorageError('stored map has unexpected type');
  }

  async save(data: MapData): Promise<void> {
    const json = serializeMap(data);
    await this.kv.set(MAP_KEY, json);
  }

  async clear(): Promise<void> {
    await this.kv.delete(MAP_KEY);
  }

  async exportJSON(data: MapData, exportedAt?: string): Promise<string> {
    return serializeMap(data, exportedAt);
  }

  async importJSON(json: string): Promise<MapData> {
    const data = deserializeMap(json);
    await this.save(data);
    return data;
  }
}
