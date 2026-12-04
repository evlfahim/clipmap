# ClipMap

Local-first clipboard map: captures every copy/screenshot with provenance (source app, URL, timestamp, context) and links it to notes, tasks, and code snippets, with one-click export to Markdown/PDF/JSON.

## Layout
- `packages/clipmap-core` — framework-agnostic core library (no DOM deps)
- `apps/web` — Vite + React web app (clip feed, provenance panel, notes/tasks, search, export)
- `apps/extension` — Manifest V3 browser extension sharing clipmap-core and the same IndexedDB storage

## Develop
- `npm install`
- `npm test` — run Vitest suite
- `npm run typecheck` — typecheck clipmap-core
- `npm run build` — build workspace packages
- `npm run dev` — start the web app (Vite dev server on :5173)
- `npm run build:web` — typecheck + build the web app

## Clip model (clipmap-core)
`createClip(input)` builds a validated `Clip` (id, type, content, image, provenance, tags, timestamps). `validateClip(clip)` returns a list of issues; `updateClip(clip, patch)` applies a validated patch and bumps `updatedAt`. Types: `text`, `image`, `link`, `code`. Tags are normalized (lowercased, deduped) and must match `/^[\p{L}\p{N}][\p{L}\p{N} _-]{0,63}$/u`.

## Notes & tasks (clipmap-core)
`createNote`/`updateNote`/`validateNote` for markdown notes (title, body, status `draft|active|archived`, tags). `createTask`/`updateTask`/`validateTask` for tasks (title, description, status `todo|in-progress|done`, tags, optional dueDate). Both normalize tags (lowercased, deduped), validate input, and bump `updatedAt` on update. Errors throw `NoteValidationError`/`TaskValidationError` with an `issues` array.

## Clip linkage (clipmap-core)
Many-to-many links between clips and notes/tasks/code snippets. `createLink`/`validateLink` for link objects (`clipId`, `targetType: 'note'|'task'|'code'`, `targetId`, `createdAt`). `addLink` (dedupes on clip+target triple), `removeLink`, `linksForClip`, `linksForTarget`, and `trailForTarget` (ordered clip trail for a target, sorted by capture time, with optional clip lookup). Errors throw `LinkValidationError`.

## Search (clipmap-core)
`searchAll(query, { clips, notes, tasks })` performs full-text-ish search across clips, notes and tasks. Tokenizes the query, matches case-insensitively across weighted fields (titles/tags > content > provenance), returns `SearchResult[]` sorted by score with `matches` (field, start, end, term) and a `snippet` around the first match. `highlight(text, query)` splits text into `{ text, match }` segments for UI highlighting.

## Export (clipmap-core)
`exportClipMarkdown(clip)`, `exportTaskMarkdown(task, links, clips)`, `exportMapMarkdown({ clips, notes, tasks, links, generatedAt? })` produce Markdown. `exportClipJSON(clip)` and `exportMapJSON({ ... })` produce JSON (map export includes `version` and `exportedAt`). `exportClipPDF(clip)`, `exportTaskPDF(task, links, clips)`, `exportMapPDF({ ... })` produce a dependency-free single-page-per-section PDF (Helvetica, WinAnsi-safe text).

## Storage

`clipmap-core` ships a local-first storage layer (`src/storage.ts`):

- `ClipMapStore` — load/save/clear/import/export of the whole map (clips, notes, tasks, links).
- `MemoryStorage` — in-memory `KeyValueDB` for tests/CLI.
- `indexedDBAdapter(dbName)` — wraps a real `indexedDB` (or `fake-indexeddb` in tests) in the same interface.
- `serializeMap` / `deserializeMap` — versioned JSON map files (`version`, `exportedAt`, arrays) with validation and referential-integrity checks.
- `ClipMapStore.withIndexedDB('clipmap')` and `ClipMapStore.inMemory()` factories.

The web app persists to IndexedDB on every change and supports JSON import/export via header buttons.

## Web app (apps/web)
Vite + React + TypeScript. Consumes `clipmap-core` via the workspace. Features: clip feed with type badges and tags, provenance side panel (source app/URL, capture time, linked targets), notes/tasks tabs with link-to-clip, full-text search with highlighting, quick-capture overlay (C), export menu (E) for Markdown/JSON/PDF of the map, selected clip, or a task. Keyboard: `⌘/Ctrl+K` focuses search, `C` opens quick capture, `E` toggles export menu, `?` toggles shortcut help, `Esc` closes overlays, `⌘/Ctrl+Enter` saves from quick capture. Quick-capture overlay autofocuses the content field.

## Browser extension (apps/extension)
Manifest V3 shell that imports `clipmap-core` and shares the same IndexedDB storage model (`clipmap` database, `clipmap-map` key). Features: quick-capture popup (paste text/link/code, auto-captures current tab URL as provenance), search across clips, click-to-delete clips, one-click Markdown/JSON map export, badge count in the toolbar.

Build: `npm run build --workspace clipmap-extension` (esbuild bundles `src/popup.ts` → `dist/popup.js` and `src/background.ts` → `dist/background.js`, copies `popup.html` and `manifest.json`). Load `apps/extension/dist/` as an unpacked extension in Chrome/Edge.

## Quick start
- `npm install`
- `npm run dev` — web app at http://localhost:5173
- `npm test` — 100 core tests
- `npm run build:web` — production build of the web app
- `npm run build --workspace clipmap-extension` — build the extension into `apps/extension/dist/`

## Using clipmap-core as a plugin
`clipmap-core` is a framework-agnostic, DOM-free TypeScript library. To turn it into a plugin:

1. Install/import it: `import { createClip, searchAll, exportMapMarkdown } from 'clipmap-core'` (or `npm i clipmap-core` once published).
2. Add a thin UI shell: your own React/Vue/Svelte/plain-DOM components that call the core API and render results.
3. Wire storage: use `ClipMapStore.inMemory()` for tests/CLI, or `ClipMapStore.withIndexedDB('clipmap')` in the browser (or pass your own `KeyValueDB` adapter).
4. Persist on change and render from the store — the core never touches the DOM, so the same code runs in web, extension, CLI, or desktop shells.

Example:

```ts
import { ClipMapStore, createClip, searchAll, exportMapMarkdown } from 'clipmap-core';

const store = ClipMapStore.withIndexedDB('clipmap');
const map = await store.load();
map.clips.push(createClip({ type: 'text', content: 'hello', sourceApp: 'MyApp' }));
await store.save(map);
const results = searchAll('hello', map);
const md = exportMapMarkdown(map);
```

The web app (`apps/web`) and the browser extension (`apps/extension`) are both reference plugins built this way.
