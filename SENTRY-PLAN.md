# ClipMap

> A local-first clipboard map that captures every copy/screenshot with provenance (source app, URL, timestamp, context) and links it to notes, tasks, and code snippets, with one-click export to Markdown/PDF/JSON.

Task: ClipMap: local-first clipboard map that links screenshots/copies to notes/tasks/code and one-click export; better than clipboard managers by adding provenance and task linkage #productivity #web #browser _(idea from Jarvis)_

## Why it is better than what exists
- Clipto: adds provenance and task linkage instead of just a flat clip list
- django-notekeeper/Simple Note App: keeps notes but ties them to the exact clip that inspired them
- ClipboardPlus: adds structured links and export instead of sticky notes only
- tnote: richer local-first web app with search, links, and export instead of plain CLI notes

## Features
- Clip capture: text, images/screenshots, links, code snippets with source URL and timestamp provenance
- Provenance panel: shows where each clip came from (app/site, URL, time) and lets you edit it
- Task linkage: attach clips to tasks/notes/code snippets; view a task's full clip trail
- Notes & tasks: markdown notes and checklist tasks with tags, searchable
- One-click export: export a clip, task, or whole map as Markdown, JSON, or PDF
- Local-first storage: IndexedDB/SQLite, works offline, no accounts, no paid services
- Fast search with highlighting across clips, notes, and tasks
- Keyboard-first UI: quick capture, fuzzy search, one-key export
- Import/export of full map as JSON for backup and portability
- Browser extension + web app sharing one core library

## Stack
TypeScript + Node (core logic as a framework-agnostic library), Vite + React web app, IndexedDB (local-first), Vitest for tests, optional SQLite via better-sqlite3 for CLI/desktop use

## Becoming a plugin
Core logic (capture, provenance, linking, export) lives in a separate 'clipmap-core' package with no DOM dependencies; the web app and a browser extension (Manifest V3) both consume it, so it can be wrapped as a plugin by importing the core and adding a thin UI shell.

## Steps
- [x] 1. Set up repo: npm init, TypeScript, Vitest, and a clipmap-core package skeleton; run tests to confirm green
- [x] 2. Implement clip model (id, type, content, image blob, source URL/app, timestamp, tags) with validation and unit tests
- [x] 3. Implement provenance capture: record source URL, app/context, and timestamp on capture; add tests for missing/unknown sources
- [x] 4. Implement notes and tasks models with tags and CRUD in core; add unit tests
- [x] 5. Implement clip-to-note/task/code linkage (many-to-many) with tests for link/unlink and trail queries
- [x] 6. Build search module: full-text-ish search across clips, notes, tasks with match highlighting; add tests
- [x] 7. Implement export module: Markdown, JSON, and PDF export of a clip/task/map; add snapshot tests
- [x] 8. Build the web app (Vite + React): clip feed, provenance panel, notes/tasks view, search bar, export button
- [x] 9. Wire local-first storage (IndexedDB) with load/save and JSON import/export; add integration tests
- [x] 10. Add keyboard shortcuts (capture, search, export) and a quick-capture overlay; verify manually
- [x] 11. Add browser extension shell (Manifest V3) that imports clipmap-core and shares the same storage model
- [x] 12. Write README: how to run the web app, run tests, and how to turn the core into a plugin (import clipmap-core, add UI shell)
- [ ] 13. Point clipmap-core main/exports at built dist/ output (or add proper exports map) and verify plain Node can import 'clipmap-core'
- [ ] 14. Strip/convert markdown emphasis (e.g. '_None._') in PDF export so output is readable plain text
- [ ] 15. Add "type": "module" to the extension manifest and confirm the service worker loads as ESM
- [ ] 16. Add a task JSON export alongside the existing Markdown/PDF task exports
