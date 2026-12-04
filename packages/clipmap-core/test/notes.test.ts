import { describe, it, expect } from 'vitest';
import {
  createNote, updateNote, validateNote, NoteValidationError,
  createTask, updateTask, validateTask, TaskValidationError,
} from '../src/index';

describe('createNote', () => {
  it('creates a note with defaults', () => {
    const n = createNote({ title: '  My note  ' });
    expect(n.title).toBe('My note');
    expect(n.body).toBe('');
    expect(n.status).toBe('active');
    expect(n.tags).toEqual([]);
    expect(n.id).toBeTruthy();
    expect(n.createdAt).toBeTruthy();
    expect(n.updatedAt).toBe(n.createdAt);
  });

  it('normalizes tags and dedupes', () => {
    const n = createNote({ title: 'x', tags: [' Foo ', 'foo', 'BAR'] });
    expect(n.tags).toEqual(['foo', 'bar']);
  });

  it('rejects empty title', () => {
    expect(() => createNote({ title: '   ' })).toThrow(NoteValidationError);
  });

  it('rejects invalid status', () => {
    expect(() => createNote({ title: 'x', status: 'bogus' as never })).toThrow(NoteValidationError);
  });

  it('rejects invalid tag', () => {
    expect(() => createNote({ title: 'x', tags: ['bad tag!'] })).toThrow(NoteValidationError);
  });

  it('rejects non-string body', () => {
    expect(() => createNote({ title: 'x', body: 42 as never })).toThrow(NoteValidationError);
  });
});

describe('updateNote', () => {
  it('applies patch and bumps updatedAt', async () => {
    const n = createNote({ title: 'orig' });
    await new Promise(r => setTimeout(r, 5));
    const m = updateNote(n, { title: 'new', status: 'archived' });
    expect(m.title).toBe('new');
    expect(m.status).toBe('archived');
    expect(m.updatedAt >= n.updatedAt).toBe(true);
    expect(m.createdAt).toBe(n.createdAt);
  });

  it('rejects empty title patch', () => {
    const n = createNote({ title: 'orig' });
    expect(() => updateNote(n, { title: '  ' })).toThrow(NoteValidationError);
  });
});

describe('validateNote', () => {
  it('returns no issues for a valid note', () => {
    expect(validateNote(createNote({ title: 'ok' }))).toEqual([]);
  });
  it('flags missing title', () => {
    const n = createNote({ title: 'ok' });
    expect(validateNote({ ...n, title: '' })).toContain('title is required');
  });
});

describe('createTask', () => {
  it('creates a task with defaults', () => {
    const t = createTask({ title: 'Do thing' });
    expect(t.status).toBe('todo');
    expect(t.description).toBe('');
    expect(t.dueDate).toBeUndefined();
    expect(t.tags).toEqual([]);
  });

  it('normalizes dueDate', () => {
    const t = createTask({ title: 'x', dueDate: '2026-12-31' });
    expect(t.dueDate).toBe(new Date('2026-12-31').toISOString());
  });

  it('rejects invalid dueDate', () => {
    expect(() => createTask({ title: 'x', dueDate: 'not-a-date' })).toThrow(TaskValidationError);
  });

  it('rejects invalid status', () => {
    expect(() => createTask({ title: 'x', status: 'bogus' as never })).toThrow(TaskValidationError);
  });

  it('rejects empty title', () => {
    expect(() => createTask({ title: '' })).toThrow(TaskValidationError);
  });
});

describe('updateTask', () => {
  it('updates status and clears dueDate with empty string', () => {
    const t = createTask({ title: 'x', dueDate: '2026-12-31' });
    const m = updateTask(t, { status: 'done', dueDate: '' });
    expect(m.status).toBe('done');
    expect(m.dueDate).toBeUndefined();
  });

  it('rejects invalid status patch', () => {
    const t = createTask({ title: 'x' });
    expect(() => updateTask(t, { status: 'bogus' as never })).toThrow(TaskValidationError);
  });
});

describe('validateTask', () => {
  it('returns no issues for a valid task', () => {
    expect(validateTask(createTask({ title: 'ok' }))).toEqual([]);
  });
  it('flags bad dueDate', () => {
    const t = createTask({ title: 'ok' });
    expect(validateTask({ ...t, dueDate: 'nope' })).toContain('dueDate must be a valid date string');
  });
});
