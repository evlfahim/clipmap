# Changelog

## 0.1.0

Initial release.

- Clip capture: text, images/screenshots, links, and code snippets with source URL and timestamp provenance
- Provenance panel: source app/site, URL, capture time, editable
- Notes & tasks: markdown notes and checklist tasks with tags and search
- Clip-to-note/task/code linkage (many-to-many) with ordered clip trails
- Full-text-ish search across clips, notes, and tasks with match highlighting
- One-click export: Markdown, JSON, and PDF for a clip, task, or the whole map
- Local-first storage via IndexedDB with JSON import/export
- Keyboard-first web app (quick capture, fuzzy search, one-key export)
- Manifest V3 browser extension sharing clipmap-core and the same storage model
- Framework-agnostic `clipmap-core` library (no DOM deps) usable as a plugin
