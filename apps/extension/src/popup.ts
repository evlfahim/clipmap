import {
  ClipMapStore,
  createClip,
  searchAll,
  exportMapJSON,
  exportMapMarkdown,
  type Clip,
  type MapData,
} from 'clipmap-core';

const store = ClipMapStore.withIndexedDB('clipmap');

const $ = <T extends HTMLElement>(id: string): T => {
  const el = document.getElementById(id);
  if (!el) throw new Error(`missing element #${id}`);
  return el as T;
};

let map: MapData = { clips: [], notes: [], tasks: [], links: [] };

async function load(): Promise<void> {
  map = await store.load();
  render();
}

async function persist(): Promise<void> {
  await store.save(map);
  try { chrome.runtime.sendMessage({ type: 'clipmap:saved' }); } catch { /* ignore */ }
}

function currentTabUrl(): Promise<string | undefined> {
  return new Promise((resolve) => {
    try {
      chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
        resolve(tabs?.[0]?.url);
      });
    } catch {
      resolve(undefined);
    }
  });
}

async function quickCapture(): Promise<void> {
  const content = $<HTMLTextAreaElement>('capture-input').value.trim();
  if (!content) return;
  const url = await currentTabUrl();
  const type = $<HTMLSelectElement>('capture-type').value as 'text' | 'link' | 'code';
  const clip = createClip({
    type,
    content,
    sourceUrl: url,
    sourceApp: 'Browser',
  });
  map = { ...map, clips: [clip, ...map.clips] };
  await persist();
  $<HTMLTextAreaElement>('capture-input').value = '';
  render();
}

function render(): void {
  const q = $<HTMLInputElement>('search').value.trim();
  const results = q ? searchAll(q, map) : [];
  const list = $('clip-list');
  list.innerHTML = '';
  const clips = q
    ? results.filter((r) => r.type === 'clip').map((r) => map.clips.find((c) => c.id === r.id)).filter((c): c is Clip => !!c)
    : map.clips.slice(0, 50);
  if (clips.length === 0) {
    list.innerHTML = '<div class="empty">No clips yet. Capture something above.</div>';
    return;
  }
  for (const clip of clips) {
    const item = document.createElement('div');
    item.className = 'clip';
    const title = document.createElement('div');
    title.className = 'clip-title';
    title.textContent = clip.type === 'image' ? 'Image' : clip.content.split('\n')[0].slice(0, 90);
    const meta = document.createElement('div');
    meta.className = 'clip-meta';
    meta.textContent = `${clip.type} · ${new Date(clip.provenance.capturedAt).toLocaleString()}`;
    const src = document.createElement('div');
    src.className = 'clip-src';
    src.textContent = clip.provenance.sourceUrl ?? 'unknown source';
    src.title = clip.provenance.sourceUrl ?? '';
    item.append(title, meta, src);
    item.addEventListener('click', () => void removeClip(clip.id));
    list.appendChild(item);
  }
  $('counts').textContent = `${map.clips.length} clips · ${map.notes.length} notes · ${map.tasks.length} tasks`;
}

async function removeClip(id: string): Promise<void> {
  map = {
    ...map,
    clips: map.clips.filter((c) => c.id !== id),
    links: map.links.filter((l) => l.clipId !== id),
  };
  await persist();
  render();
}

function download(filename: string, content: string, mime: string): void {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

function exportMap(format: 'json' | 'md'): void {
  if (format === 'json') download('clipmap-map.json', exportMapJSON({ ...map, generatedAt: new Date().toISOString() }), 'application/json');
  else download('clipmap-map.md', exportMapMarkdown({ ...map, generatedAt: new Date().toISOString() }), 'text/markdown');
}

$('capture-btn').addEventListener('click', () => void quickCapture());
$('capture-input').addEventListener('keydown', (e) => {
  if ((e as KeyboardEvent).key === 'Enter' && ((e as KeyboardEvent).metaKey || (e as KeyboardEvent).ctrlKey)) void quickCapture();
});
$('search').addEventListener('input', render);
$('export-json').addEventListener('click', () => exportMap('json'));
$('export-md').addEventListener('click', () => exportMap('md'));

void load();
