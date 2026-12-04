import { describe, it, expect } from 'vitest';
import {
  createClip, createNote, createTask, createLink,
  exportClipMarkdown, exportTaskMarkdown, exportMapMarkdown,
  exportClipJSON, exportMapJSON,
  exportClipPDF, exportTaskPDF, exportMapPDF, exportTaskJSON,
} from '../src/index';

const clip = createClip({
  id: 'clip1', type: 'text', content: 'Hello world\nsecond line',
  sourceUrl: 'https://example.com/page', sourceApp: 'Chrome',
  capturedAt: '2026-01-01T10:00:00.000Z', tags: ['work'],
});
const codeClip = createClip({ id: 'clip2', type: 'code', content: 'const x = 1;', capturedAt: '2026-01-02T10:00:00.000Z' });
const imageClip = createClip({ id: 'clip3', type: 'image', image: { data: 'aGVsbG8=', mimeType: 'image/png', width: 10, height: 10 }, capturedAt: '2026-01-03T10:00:00.000Z' });
const note = createNote({ id: 'note1', title: 'My note', body: 'Some body text', tags: ['idea'] });
const task = createTask({ id: 'task1', title: 'Ship it', description: 'Do the thing', tags: ['urgent'], dueDate: '2026-02-01T00:00:00.000Z' });
const link = createLink({ id: 'link1', clipId: 'clip1', targetType: 'task', targetId: 'task1', createdAt: '2026-01-01T11:00:00.000Z' });

describe('Task JSON export', () => {
  it('exports a task with clip trail', () => {
    const parsed = JSON.parse(exportTaskJSON(task, [link], [clip]));
    expect(parsed.version).toBe(1);
    expect(parsed.task.id).toBe('task1');
    expect(parsed.clipTrail).toHaveLength(1);
    expect(parsed.clipTrail[0].clipId).toBe('clip1');
    expect(parsed.clipTrail[0].capturedAt).toBe('2026-01-01T10:00:00.000Z');
  });
  it('exports a task with no clips', () => {
    const parsed = JSON.parse(exportTaskJSON(task, [], []));
    expect(parsed.clipTrail).toEqual([]);
  });
});

describe('Markdown export', () => {
  it('exports a clip', () => {
    expect(exportClipMarkdown(clip)).toMatchSnapshot();
  });
  it('exports a code clip', () => {
    expect(exportClipMarkdown(codeClip)).toMatchSnapshot();
  });
  it('exports an image clip', () => {
    expect(exportClipMarkdown(imageClip)).toMatchSnapshot();
  });
  it('exports a task with clip trail', () => {
    expect(exportTaskMarkdown(task, [link], [clip])).toMatchSnapshot();
  });
  it('exports a task with no clips', () => {
    expect(exportTaskMarkdown(task, [], [])).toMatchSnapshot();
  });
  it('exports the whole map', () => {
    expect(exportMapMarkdown({ clips: [clip, codeClip, imageClip], notes: [note], tasks: [task], links: [link], generatedAt: '2026-01-04T00:00:00.000Z' })).toMatchSnapshot();
  });
});

describe('JSON export', () => {
  it('exports a clip as JSON', () => {
    const parsed = JSON.parse(exportClipJSON(clip));
    expect(parsed.id).toBe('clip1');
    expect(parsed.type).toBe('text');
  });
  it('exports the map as JSON with version and exportedAt', () => {
    const parsed = JSON.parse(exportMapJSON({ clips: [clip], notes: [note], tasks: [task], links: [link], generatedAt: '2026-01-04T00:00:00.000Z' }));
    expect(parsed.version).toBe(1);
    expect(parsed.clips).toHaveLength(1);
    expect(parsed.notes).toHaveLength(1);
    expect(parsed.tasks).toHaveLength(1);
    expect(parsed.links).toHaveLength(1);
    expect(parsed.exportedAt).toBe('2026-01-04T00:00:00.000Z');
  });
});

describe('PDF export', () => {
  it('produces a valid PDF for a clip', () => {
    const pdf = exportClipPDF(clip);
    expect(pdf.startsWith('%PDF-1.4')).toBe(true);
    expect(pdf).toContain('%%EOF');
    expect(pdf).toContain('/Type /Catalog');
    expect(pdf).toContain('/Type /Pages');
  });
  it('produces a valid PDF for a task', () => {
    const pdf = exportTaskPDF(task, [link], [clip]);
    expect(pdf.startsWith('%PDF-1.4')).toBe(true);
    expect(pdf).toContain('%%EOF');
  });
  it('produces a valid PDF for the map', () => {
    const pdf = exportMapPDF({ clips: [clip], notes: [note], tasks: [task], links: [link] });
    expect(pdf.startsWith('%PDF-1.4')).toBe(true);
    expect(pdf).toContain('%%EOF');
  });
  it('snapshots the clip PDF', () => {
    expect(exportClipPDF(clip)).toMatchSnapshot();
  });
});
