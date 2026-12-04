import type { Clip } from './clip.js';
import type { Note, Task } from './notes.js';

export type SearchResultType = 'clip' | 'note' | 'task';

export interface SearchMatch {
  /** field the match was found in */
  field: string;
  /** start index (inclusive) in the field text */
  start: number;
  /** end index (exclusive) in the field text */
  end: number;
  /** the matched term */
  term: string;
}

export interface SearchResult {
  type: SearchResultType;
  id: string;
  title: string;
  /** best field text (the one with the most matches) */
  field: string;
  /** snippet of the best field around the first match */
  snippet: string;
  matches: SearchMatch[];
  /** relevance score, higher is better */
  score: number;
}

export interface SearchIndex {
  clips?: readonly Clip[];
  notes?: readonly Note[];
  tasks?: readonly Task[];
}

const SNIPPET_RADIUS = 60;

function tokenize(query: string): string[] {
  return query.toLowerCase().split(/[^\p{L}\p{N}_-]+/u).filter((t) => t.length > 0);
}

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function findMatches(text: string, terms: string[], field: string): SearchMatch[] {
  const out: SearchMatch[] = [];
  const lower = text.toLowerCase();
  for (const term of terms) {
    const re = new RegExp(escapeRegExp(term), 'g');
    let m: RegExpExecArray | null;
    while ((m = re.exec(lower)) !== null) {
      out.push({ field, start: m.index, end: m.index + term.length, term });
      if (m.index === re.lastIndex) re.lastIndex++;
    }
  }
  return out.sort((a, b) => a.start - b.start);
}

function snippetAround(text: string, match: SearchMatch | undefined): string {
  if (!match) return text.slice(0, SNIPPET_RADIUS * 2);
  const start = Math.max(0, match.start - SNIPPET_RADIUS);
  const end = Math.min(text.length, match.end + SNIPPET_RADIUS);
  const prefix = start > 0 ? '…' : '';
  const suffix = end < text.length ? '…' : '';
  return prefix + text.slice(start, end) + suffix;
}

interface FieldSpec {
  field: string;
  text: string;
  weight: number;
}

function scoreFields(fields: FieldSpec[], terms: string[]): { best: FieldSpec; matches: SearchMatch[]; score: number } | null {
  let best: FieldSpec | null = null;
  let bestMatches: SearchMatch[] = [];
  let bestScore = 0;
  for (const f of fields) {
    if (!f.text) continue;
    const matches = findMatches(f.text, terms, f.field);
    if (matches.length === 0) continue;
    const score = matches.length * f.weight;
    if (score > bestScore) {
      bestScore = score;
      best = f;
      bestMatches = matches;
    }
  }
  if (!best) return null;
  return { best, matches: bestMatches, score: bestScore };
}

function clipFields(clip: Clip): FieldSpec[] {
  const fields: FieldSpec[] = [
    { field: 'content', text: clip.content, weight: 2 },
    { field: 'tags', text: clip.tags.join(' '), weight: 3 },
    { field: 'sourceApp', text: clip.provenance.sourceApp ?? '', weight: 1 },
    { field: 'sourceUrl', text: clip.provenance.sourceUrl ?? '', weight: 1 },
  ];
  return fields;
}

function noteFields(note: Note): FieldSpec[] {
  return [
    { field: 'title', text: note.title, weight: 4 },
    { field: 'body', text: note.body, weight: 2 },
    { field: 'tags', text: note.tags.join(' '), weight: 3 },
  ];
}

function taskFields(task: Task): FieldSpec[] {
  return [
    { field: 'title', text: task.title, weight: 4 },
    { field: 'description', text: task.description, weight: 2 },
    { field: 'tags', text: task.tags.join(' '), weight: 3 },
  ];
}

function clipTitle(clip: Clip): string {
  if (clip.type === 'image') return clip.image ? `Image (${clip.image.mimeType})` : 'Image';
  const firstLine = clip.content.split('\n')[0].trim();
  return firstLine.length > 80 ? firstLine.slice(0, 80) + '…' : firstLine;
}

/** Search clips, notes and tasks. Returns results sorted by score (desc). */
export function searchAll(query: string, index: SearchIndex): SearchResult[] {
  const terms = tokenize(query ?? '');
  if (terms.length === 0) return [];
  const results: SearchResult[] = [];

  for (const clip of index.clips ?? []) {
    const r = scoreFields(clipFields(clip), terms);
    if (!r) continue;
    results.push({
      type: 'clip',
      id: clip.id,
      title: clipTitle(clip),
      field: r.best.field,
      snippet: snippetAround(r.best.text, r.matches[0]),
      matches: r.matches,
      score: r.score,
    });
  }
  for (const note of index.notes ?? []) {
    const r = scoreFields(noteFields(note), terms);
    if (!r) continue;
    results.push({
      type: 'note',
      id: note.id,
      title: note.title,
      field: r.best.field,
      snippet: snippetAround(r.best.text, r.matches[0]),
      matches: r.matches,
      score: r.score,
    });
  }
  for (const task of index.tasks ?? []) {
    const r = scoreFields(taskFields(task), terms);
    if (!r) continue;
    results.push({
      type: 'task',
      id: task.id,
      title: task.title,
      field: r.best.field,
      snippet: snippetAround(r.best.text, r.matches[0]),
      matches: r.matches,
      score: r.score,
    });
  }

  return results.sort((a, b) => b.score - a.score);
}

export interface HighlightSegment {
  text: string;
  match: boolean;
}

/** Split text into segments marking query matches (case-insensitive). */
export function highlight(text: string, query: string): HighlightSegment[] {
  const terms = tokenize(query ?? '');
  if (terms.length === 0 || !text) return [{ text: text ?? '', match: false }];
  const lower = text.toLowerCase();
  const ranges: Array<[number, number]> = [];
  for (const term of terms) {
    const re = new RegExp(escapeRegExp(term), 'g');
    let m: RegExpExecArray | null;
    while ((m = re.exec(lower)) !== null) {
      ranges.push([m.index, m.index + term.length]);
      if (m.index === re.lastIndex) re.lastIndex++;
    }
  }
  if (ranges.length === 0) return [{ text, match: false }];
  ranges.sort((a, b) => a[0] - b[0]);
  const merged: Array<[number, number]> = [];
  for (const [s, e] of ranges) {
    const last = merged[merged.length - 1];
    if (last && s <= last[1]) last[1] = Math.max(last[1], e);
    else merged.push([s, e]);
  }
  const segments: HighlightSegment[] = [];
  let pos = 0;
  for (const [s, e] of merged) {
    if (s > pos) segments.push({ text: text.slice(pos, s), match: false });
    segments.push({ text: text.slice(s, e), match: true });
    pos = e;
  }
  if (pos < text.length) segments.push({ text: text.slice(pos), match: false });
  return segments;
}
