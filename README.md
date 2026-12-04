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
