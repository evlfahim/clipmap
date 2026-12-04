# ClipMap

A local-first clipboard map that captures every copy/screenshot with provenance (source app, URL, timestamp, context) and links it to notes, tasks, and code snippets — with one-click export to Markdown/PDF/JSON.

> No accounts, no cloud, no paid services. Everything lives in your browser (IndexedDB) and works offline.

## Why ClipMap?

Clipboard managers give you a flat list of pasted text. ClipMap adds **provenance** and **task linkage** on top of that list.

| Tool | What it does | What ClipMap adds |
| --- | --- | --- |
| Clipto | Clipboard history | Provenance (source app/URL/time) and task linkage instead of a flat clip list |
| django-notekeeper / Simple Note App | Notes | Notes tied to the exact clip that inspired them |
| ClipboardPlus | Sticky notes | Structured links and one-click export instead of sticky notes only |
| tnote | Plain CLI notes | Richer local-first web app: search, links, and export |

## Features

- **Clip capture** — text, images/screenshots, links, and code snippets, each with source URL and timestamp provenance
- **Provenance panel** — shows where each clip came from (app/site, URL, time) and lets you edit it
- **Task linkage** — attach clips to notes/tasks/code snippets; view a task's full clip trail
- **Notes & tasks** — markdown notes and checklist tasks with tags, searchable
- **One-click export** — export a clip, task, or the whole map as Markdown, JSON, or PDF
- **Local-first storage** — IndexedDB, works offline, no accounts
- **Fast search** — full-text-ish search with highlighting across clips, notes, and tasks
- **Keyboard-first UI** — quick capture, fuzzy search, one-key export
- **Import/export** — full map as JSON for backup and portability
- **Browser extension + web app** — both consume the same `clipmap-core` library

## Screenshots

_No screenshots yet — the web app is at `apps/web` and can be run locally (see below)._

## Install & run

```bash
npm install
npm run dev        # web app at http://localhost:5173
```

Build the web app for production:

```bash
npm run build:web
```

Build the browser extension (loads from `apps/extension/dist/`):

```bash
npm run build --workspace clipmap-extension
```

Then load `apps/extension/dist/` as an unpacked extension in Chrome/Edge.

## Tests

```bash
npm test           # Vitest suite (100+ core tests)
npm run typecheck  # typecheck clipmap-core
```

## Project layout

- `packages/clipmap-core` — framework-agnostic core library (no DOM deps)
- `apps/web` — Vite + React web app (clip feed, provenance panel, notes/tasks, search, export)
- `apps/extension` — Manifest V3 browser extension sharing clipmap-core and the same IndexedDB storage

## Using clipmap-core as a plugin

`clipmap-core` is a framework-agnostic, DOM-free TypeScript library. To turn it into a plugin:

1. Install/import it: `import { createClip, searchAll, exportMapMarkdown } from 'clipmap-core'`
2. Add a thin UI shell: your own React/Vue/Svelte/plain-DOM components that call the core API and render results.
3. Wire storage: `ClipMapStore.inMemory()` for tests/CLI, or `ClipMapStore.withIndexedDB('clipmap')` in the browser (or pass your own `KeyValueDB` adapter).
4. Persist on change and render from the store — the core never touches the DOM.

```ts
import { ClipMapStore, createClip, searchAll, exportMapMarkdown } from 'clipmap-core';

const store = ClipMapStore.withIndexedDB('clipmap');
const map = await store.load();
map.clips.push(createClip({ type: 'text', content: 'hello', sourceApp: 'MyApp' }));

await store.save(map);
const results = searchAll('hello', map);
const md = exportMapMarkdown(map);
```

The web app and the browser extension are both reference plugins built this way.

## Keyboard shortcuts (web app)

| Key | Action |
| --- | --- |
| `⌘/Ctrl+K` | Focus search |
| `C` | Quick capture |
| `E` | Export menu |
| `?` | Shortcut help |
| `Esc` | Close overlays |
| `⌘/Ctrl+Enter` | Save from quick capture |

## License

MIT
