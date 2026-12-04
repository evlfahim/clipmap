import type { Clip } from './clip.js';
import type { Note, Task } from './notes.js';
import type { Link } from './linkage.js';
import { trailForTarget } from './linkage.js';
import { describeProvenance, isUnknownSource } from './provenance.js';

export interface ExportMapInput {
  clips?: readonly Clip[];
  notes?: readonly Note[];
  tasks?: readonly Task[];
  links?: readonly Link[];
  /** ISO timestamp used for the 'Generated' line; defaults to now */
  generatedAt?: string;
}

function fmtDate(iso: string): string {
  const t = Date.parse(iso);
  if (Number.isNaN(t)) return iso;
  return new Date(t).toISOString().replace('T', ' ').slice(0, 19) + 'Z';
}

function clipTitle(clip: Clip): string {
  if (clip.type === 'image') return clip.image ? `Image (${clip.image.mimeType})` : 'Image';
  const firstLine = clip.content.split('\n')[0].trim();
  return firstLine.length > 80 ? firstLine.slice(0, 80) + '…' : firstLine;
}

function clipMarkdown(clip: Clip): string {
  const lines: string[] = [];
  lines.push(`### ${clipTitle(clip)}`);
  lines.push('');
  lines.push(`- **Type:** ${clip.type}`);
  lines.push(`- **Captured:** ${fmtDate(clip.provenance.capturedAt)}`);
  if (!isUnknownSource(clip.provenance)) lines.push(`- **Source:** ${describeProvenance(clip.provenance)}`);
  if (clip.tags.length > 0) lines.push(`- **Tags:** ${clip.tags.map((t) => `#${t}`).join(' ')}`);
  lines.push('');
  if (clip.type === 'image') {
    lines.push(`_Image ${clip.image?.mimeType ?? ''}${clip.image?.width ? ` (${clip.image.width}x${clip.image.height})` : ''}_`);
  } else if (clip.type === 'code') {
    lines.push('```');
    lines.push(clip.content);
    lines.push('```');
  } else {
    lines.push(clip.content);
  }
  return lines.join('\n');
}

export function exportClipMarkdown(clip: Clip): string {
  return `# Clip\n\n${clipMarkdown(clip)}\n`;
}

export function exportTaskMarkdown(task: Task, links: readonly Link[] = [], clips: readonly Clip[] = []): string {
  const lines: string[] = [];
  lines.push(`# Task: ${task.title}`);
  lines.push('');
  lines.push(`- **Status:** ${task.status}`);
  if (task.dueDate) lines.push(`- **Due:** ${fmtDate(task.dueDate)}`);
  if (task.tags.length > 0) lines.push(`- **Tags:** ${task.tags.map((t) => `#${t}`).join(' ')}`);
  lines.push('');
  if (task.description.trim()) {
    lines.push(task.description.trim());
    lines.push('');
  }
  const trail = trailForTarget(links, 'task', task.id, clips);
  lines.push('## Clip trail');
  lines.push('');
  if (trail.length === 0) {
    lines.push('_No clips linked._');
  } else {
    for (const { clip } of trail) {
      if (!clip) continue;
      lines.push(`- ${fmtDate(clip.provenance.capturedAt)} — ${clipTitle(clip)}`);
    }
  }
  lines.push('');
  return lines.join('\n');
}

export function exportMapMarkdown(input: ExportMapInput): string {
  const clips = input.clips ?? [];
  const notes = input.notes ?? [];
  const tasks = input.tasks ?? [];
  const links = input.links ?? [];
  const lines: string[] = ['# ClipMap Export', '', `Generated: ${input.generatedAt ?? new Date().toISOString()}`, ''];
  lines.push(`## Clips (${clips.length})`, '');
  if (clips.length === 0) lines.push('_None._', '');
  for (const c of clips) { lines.push(clipMarkdown(c), ''); }
  lines.push(`## Notes (${notes.length})`, '');
  if (notes.length === 0) lines.push('_None._', '');
  for (const n of notes) {
    lines.push(`### ${n.title}`, '');
    lines.push(`- **Status:** ${n.status}`);
    if (n.tags.length > 0) lines.push(`- **Tags:** ${n.tags.map((t) => `#${t}`).join(' ')}`);
    lines.push('', n.body, '');
  }
  lines.push(`## Tasks (${tasks.length})`, '');
  if (tasks.length === 0) lines.push('_None._', '');
  for (const t of tasks) {
    lines.push(`### ${t.title}`, '');
    lines.push(`- **Status:** ${t.status}`);
    if (t.dueDate) lines.push(`- **Due:** ${fmtDate(t.dueDate)}`);
    if (t.tags.length > 0) lines.push(`- **Tags:** ${t.tags.map((x) => `#${x}`).join(' ')}`);
    if (t.description.trim()) lines.push('', t.description.trim());
    const trail = trailForTarget(links, 'task', t.id, clips);
    if (trail.length > 0) {
      lines.push('', '**Clip trail:**');
      for (const { clip } of trail) if (clip) lines.push(`- ${fmtDate(clip.provenance.capturedAt)} — ${clipTitle(clip)}`);
    }
    lines.push('');
  }
  return lines.join('\n');
}

export function exportClipJSON(clip: Clip): string {
  return JSON.stringify(clip, null, 2);
}

export function exportMapJSON(input: ExportMapInput): string {
  return JSON.stringify({
    version: 1,
    exportedAt: input.generatedAt ?? new Date().toISOString(),
    clips: input.clips ?? [],
    notes: input.notes ?? [],
    tasks: input.tasks ?? [],
    links: input.links ?? [],
  }, null, 2);
}

// ---------- PDF ----------

const PAGE_W = 595;
const PAGE_H = 842;
const MARGIN = 48;
const LINE_H = 16;
const MAX_CHARS = 88;

function wrapText(text: string, maxChars: number): string[] {
  const out: string[] = [];
  for (const rawLine of text.split('\n')) {
    if (rawLine.length === 0) { out.push(''); continue; }
    let line = rawLine;
    while (line.length > maxChars) {
      let cut = line.lastIndexOf(' ', maxChars);
      if (cut < 1) cut = maxChars;
      out.push(line.slice(0, cut));
      line = line.slice(cut).trimStart();
    }
    out.push(line);
  }
  return out;
}

function pdfEscape(s: string): string {
  return s.replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)');
}

function sanitizePdfText(s: string): string {
  // WinAnsi-ish: replace unsupported chars with '?'
  return s.replace(/[^\x20-\x7E]/g, '?');
}

function buildPdfPages(lines: string[]): string[][] {
  const pages: string[][] = [];
  let current: string[] = [];
  for (const line of lines) {
    if (current.length >= Math.floor((PAGE_H - 2 * MARGIN) / LINE_H)) {
      pages.push(current);
      current = [];
    }
    current.push(line);
  }
  if (current.length > 0) pages.push(current);
  if (pages.length === 0) pages.push(['']);
  return pages;
}

function pdfEscapeText(s: string): string {
  return pdfEscape(sanitizePdfText(s));
}

function renderPdf(lines: string[]): string {
  const pages = buildPdfPages(lines);
  const contentStreams = pages.map((pageLines) => {
    const parts: string[] = ['BT', '/F1 11 Tf', `${MARGIN} ${PAGE_H - MARGIN} Td`, `${LINE_H} TL`];
    for (const line of pageLines) {
      parts.push(`(${pdfEscapeText(line)}) Tj`);
      parts.push('T*');
    }
    parts.push('ET');
    return parts.join('\n');
  });

  // object numbering: 1 catalog, 2 pages, 3 font, 4..4+n-1 pages, then content streams
  const pageCount = pages.length;
  const fontObj = 3;
  const firstPageObj = 4;
  const firstStreamObj = 4 + pageCount;
  const total = firstStreamObj + pageCount - 1;

  const objects: string[] = [];
  objects[1] = '<< /Type /Catalog /Pages 2 0 R >>';
  const pageRefs = pages.map((_, i) => `${firstPageObj + i} 0 R`).join(' ');
  objects[2] = `<< /Type /Pages /Kids [${pageRefs}] /Count ${pageCount} >>`;
  objects[fontObj] = '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>';
  for (let i = 0; i < pageCount; i++) {
    objects[firstPageObj + i] = `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PAGE_W} ${PAGE_H}] /Resources << /Font << /F1 ${fontObj} 0 R >> >> /Contents ${firstStreamObj + i} 0 R >>`;
  }
  for (let i = 0; i < pageCount; i++) {
    const stream = contentStreams[i];
    objects[firstStreamObj + i] = `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`;
  }

  let pdf = '%PDF-1.4\n';
  const offsets: number[] = [];
  for (let i = 1; i <= total; i++) {
    offsets[i] = pdf.length;
    pdf += `${i} 0 obj\n${objects[i]}\nendobj\n`;
  }
  const xrefStart = pdf.length;
  pdf += `xref\n0 ${total + 1}\n`;
  pdf += '0000000000 65535 f \n';
  for (let i = 1; i <= total; i++) {
    pdf += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${total + 1} /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF`;
  return pdf;
}

function stripMarkdownEmphasis(s: string): string {
  return s
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/__([^_]+)__/g, '$1')
    .replace(/(?<![\w])\*([^*]+)\*(?![\w])/g, '$1')
    .replace(/(?<![\w])_([^_]+)_(?![\w])/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/^\s*[-*]\s+/gm, '- ')
    .trim();
}

function markdownToPdfLines(md: string): string[] {
  const lines: string[] = [];
  for (const raw of md.split('\n')) {
    const trimmed = raw.trimEnd();
    if (trimmed.startsWith('# ')) lines.push(stripMarkdownEmphasis(trimmed.slice(2)).toUpperCase(), '');
    else if (trimmed.startsWith('## ')) lines.push(stripMarkdownEmphasis(trimmed.slice(3)).toUpperCase(), '');
    else if (trimmed.startsWith('### ')) lines.push(stripMarkdownEmphasis(trimmed.slice(4)), '');
    else if (trimmed.startsWith('```')) lines.push('');
    else lines.push(stripMarkdownEmphasis(trimmed));
  }
  const out: string[] = [];
  for (const l of lines) out.push(...wrapText(l, MAX_CHARS));
  return out;
}

export function exportClipPDF(clip: Clip): string {
  return renderPdf(markdownToPdfLines(exportClipMarkdown(clip)));
}

export function exportTaskPDF(task: Task, links: readonly Link[] = [], clips: readonly Clip[] = []): string {
  return renderPdf(markdownToPdfLines(exportTaskMarkdown(task, links, clips)));
}

export function exportMapPDF(input: ExportMapInput): string {
  return renderPdf(markdownToPdfLines(exportMapMarkdown(input)));
}

export function exportTaskJSON(task: Task, links: readonly Link[] = [], clips: readonly Clip[] = []): string {
  const trail = trailForTarget(links, 'task', task.id, clips).map(({ clip, link }) => ({
    linkId: link.id,
    clipId: clip?.id ?? link.clipId,
    capturedAt: clip?.provenance.capturedAt ?? null,
    type: clip?.type ?? null,
    title: clip ? clipTitle(clip) : null,
  }));
  return JSON.stringify({
    version: 1,
    exportedAt: new Date().toISOString(),
    task,
    clipTrail: trail,
  }, null, 2);
}
