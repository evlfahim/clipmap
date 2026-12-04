# ClipMap

Local-first clipboard map: captures every copy/screenshot with provenance (source app, URL, timestamp, context) and links it to notes, tasks, and code snippets, with one-click export to Markdown/PDF/JSON.

## Layout
- `packages/clipmap-core` — framework-agnostic core library (no DOM deps)
- Web app and browser extension will consume the core (see SENTRY-PLAN.md)

## Develop
- `npm install`
- `npm test` — run Vitest suite
- `npm run typecheck` — typecheck clipmap-core
- `npm run build` — build workspace packages

## Clip model (clipmap-core)
`createClip(input)` builds a validated `Clip` (id, type, content, image, provenance, tags, timestamps). `validateClip(clip)` returns a list of issues; `updateClip(clip, patch)` applies a validated patch and bumps `updatedAt`. Types: `text`, `image`, `link`, `code`. Tags are normalized (lowercased, deduped) and must match `/^[\p{L}\p{N}][\p{L}\p{N} _-]{0,63}$/u`.

## Notes & tasks (clipmap-core)
`createNote`/`updateNote`/`validateNote` for markdown notes (title, body, status `draft|active|archived`, tags). `createTask`/`updateTask`/`validateTask` for tasks (title, description, status `todo|in-progress|done`, tags, optional dueDate). Both normalize tags (lowercased, deduped), validate input, and bump `updatedAt` on update. Errors throw `NoteValidationError`/`TaskValidationError` with an `issues` array.
