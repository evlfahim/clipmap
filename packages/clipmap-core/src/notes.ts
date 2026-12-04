export type NoteStatus = 'draft' | 'active' | 'archived';
export type TaskStatus = 'todo' | 'in-progress' | 'done';

export const NOTE_STATUSES: readonly NoteStatus[] = ['draft', 'active', 'archived'];
export const TASK_STATUSES: readonly TaskStatus[] = ['todo', 'in-progress', 'done'];

export interface Note {
  id: string;
  title: string;
  body: string;
  status: NoteStatus;
  tags: string[];
  createdAt: string;
  updatedAt: string;
}

export interface Task {
  id: string;
  title: string;
  description: string;
  status: TaskStatus;
  tags: string[];
  dueDate?: string;
  createdAt: string;
  updatedAt: string;
}

export interface CreateNoteInput {
  id?: string;
  title: string;
  body?: string;
  status?: NoteStatus;
  tags?: string[];
}

export interface CreateTaskInput {
  id?: string;
  title: string;
  description?: string;
  status?: TaskStatus;
  tags?: string[];
  dueDate?: string;
}

export class NoteValidationError extends Error {
  readonly issues: string[];
  constructor(issues: string[]) {
    super(`Invalid note: ${issues.join('; ')}`);
    this.name = 'NoteValidationError';
    this.issues = issues;
  }
}

export class TaskValidationError extends Error {
  readonly issues: string[];
  constructor(issues: string[]) {
    super(`Invalid task: ${issues.join('; ')}`);
    this.name = 'TaskValidationError';
    this.issues = issues;
  }
}

const ID_RE = /^[A-Za-z0-9_-]{1,128}$/;
const TAG_RE = /^[\p{L}\p{N}][\p{L}\p{N} _-]{0,63}$/u;

function isValidDateString(s: unknown): s is string {
  if (typeof s !== 'string' || s.length === 0) return false;
  return !Number.isNaN(Date.parse(s));
}

function normalizeTags(tags: unknown, err: (msg: string) => Error): string[] {
  if (tags === undefined || tags === null) return [];
  if (!Array.isArray(tags)) throw err('tags must be an array of strings');
  const out: string[] = [];
  for (const t of tags) {
    if (typeof t !== 'string') throw err('tags must be an array of strings');
    const tag = t.trim().toLowerCase();
    if (tag.length === 0) continue;
    if (!TAG_RE.test(tag)) throw err(`invalid tag: "${t}"`);
    if (!out.includes(tag)) out.push(tag);
  }
  return out;
}

function newId(prefix: string): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return crypto.randomUUID();
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

function validateTitle(title: unknown): string | null {
  if (typeof title !== 'string' || title.trim().length === 0) return 'title is required';
  return null;
}

export function validateNote(input: unknown): string[] {
  const issues: string[] = [];
  if (typeof input !== 'object' || input === null) return ['note must be an object'];
  const n = input as Record<string, unknown>;
  if (typeof n.id !== 'string' || !ID_RE.test(n.id)) issues.push('id must match /^[A-Za-z0-9_-]{1,128}$/');
  const t = validateTitle(n.title);
  if (t) issues.push(t);
  if (typeof n.body !== 'string') issues.push('body must be a string');
  if (typeof n.status !== 'string' || !NOTE_STATUSES.includes(n.status as NoteStatus)) issues.push(`status must be one of ${NOTE_STATUSES.join(', ')}`);
  if (!Array.isArray(n.tags)) issues.push('tags must be an array');
  else for (const tag of n.tags) if (typeof tag !== 'string') issues.push('tags must be strings');
  if (typeof n.createdAt !== 'string' || !isValidDateString(n.createdAt)) issues.push('createdAt must be a valid date string');
  if (typeof n.updatedAt !== 'string' || !isValidDateString(n.updatedAt)) issues.push('updatedAt must be a valid date string');
  return issues;
}

export function validateTask(input: unknown): string[] {
  const issues: string[] = [];
  if (typeof input !== 'object' || input === null) return ['task must be an object'];
  const t = input as Record<string, unknown>;
  if (typeof t.id !== 'string' || !ID_RE.test(t.id)) issues.push('id must match /^[A-Za-z0-9_-]{1,128}$/');
  const titleIssue = validateTitle(t.title);
  if (titleIssue) issues.push(titleIssue);
  if (typeof t.description !== 'string') issues.push('description must be a string');
  if (typeof t.status !== 'string' || !TASK_STATUSES.includes(t.status as TaskStatus)) issues.push(`status must be one of ${TASK_STATUSES.join(', ')}`);
  if (!Array.isArray(t.tags)) issues.push('tags must be an array');
  else for (const tag of t.tags) if (typeof tag !== 'string') issues.push('tags must be strings');
  if (t.dueDate !== undefined && (typeof t.dueDate !== 'string' || !isValidDateString(t.dueDate))) issues.push('dueDate must be a valid date string');
  if (typeof t.createdAt !== 'string' || !isValidDateString(t.createdAt)) issues.push('createdAt must be a valid date string');
  if (typeof t.updatedAt !== 'string' || !isValidDateString(t.updatedAt)) issues.push('updatedAt must be a valid date string');
  return issues;
}

export function createNote(input: CreateNoteInput): Note {
  if (typeof input !== 'object' || input === null) throw new NoteValidationError(['input must be an object']);
  const issues: string[] = [];
  const titleIssue = validateTitle(input.title);
  if (titleIssue) issues.push(titleIssue);
  if (input.status !== undefined && !NOTE_STATUSES.includes(input.status)) issues.push(`status must be one of ${NOTE_STATUSES.join(', ')}`);
  if (input.body !== undefined && typeof input.body !== 'string') issues.push('body must be a string');
  let tags: string[] = [];
  try {
    tags = normalizeTags(input.tags, (m) => new NoteValidationError([m]));
  } catch (e) {
    if (e instanceof NoteValidationError) issues.push(...e.issues);
    else throw e;
  }
  if (issues.length > 0) throw new NoteValidationError(issues);
  const now = new Date().toISOString();
  const note: Note = {
    id: input.id ?? newId('note'),
    title: (input.title as string).trim(),
    body: input.body ?? '',
    status: input.status ?? 'active',
    tags,
    createdAt: now,
    updatedAt: now,
  };
  const problems = validateNote(note);
  if (problems.length > 0) throw new NoteValidationError(problems);
  return note;
}

export function updateNote(note: Note, patch: Partial<CreateNoteInput>): Note {
  const merged: Note = {
    ...note,
    ...(patch.title !== undefined ? { title: patch.title.trim() } : {}),
    ...(patch.body !== undefined ? { body: patch.body } : {}),
    ...(patch.status !== undefined ? { status: patch.status } : {}),
    tags: patch.tags !== undefined ? normalizeTags(patch.tags, (m) => new NoteValidationError([m])) : note.tags,
    updatedAt: new Date().toISOString(),
  };
  const problems = validateNote(merged);
  if (problems.length > 0) throw new NoteValidationError(problems);
  return merged;
}

export function createTask(input: CreateTaskInput): Task {
  if (typeof input !== 'object' || input === null) throw new TaskValidationError(['input must be an object']);
  const issues: string[] = [];
  const titleIssue = validateTitle(input.title);
  if (titleIssue) issues.push(titleIssue);
  if (input.status !== undefined && !TASK_STATUSES.includes(input.status)) issues.push(`status must be one of ${TASK_STATUSES.join(', ')}`);
  if (input.description !== undefined && typeof input.description !== 'string') issues.push('description must be a string');
  if (input.dueDate !== undefined && !isValidDateString(input.dueDate)) issues.push('dueDate must be a valid date string');
  let tags: string[] = [];
  try {
    tags = normalizeTags(input.tags, (m) => new TaskValidationError([m]));
  } catch (e) {
    if (e instanceof TaskValidationError) issues.push(...e.issues);
    else throw e;
  }
  if (issues.length > 0) throw new TaskValidationError(issues);
  const now = new Date().toISOString();
  const task: Task = {
    id: input.id ?? newId('task'),
    title: (input.title as string).trim(),
    description: input.description ?? '',
    status: input.status ?? 'todo',
    tags,
    dueDate: input.dueDate !== undefined ? new Date(input.dueDate).toISOString() : undefined,
    createdAt: now,
    updatedAt: now,
  };
  const problems = validateTask(task);
  if (problems.length > 0) throw new TaskValidationError(problems);
  return task;
}

export function updateTask(task: Task, patch: Partial<CreateTaskInput>): Task {
  const merged: Task = {
    ...task,
    ...(patch.title !== undefined ? { title: patch.title.trim() } : {}),
    ...(patch.description !== undefined ? { description: patch.description } : {}),
    ...(patch.status !== undefined ? { status: patch.status } : {}),
    ...(patch.dueDate !== undefined ? { dueDate: patch.dueDate === '' ? undefined : new Date(patch.dueDate).toISOString() } : {}),
    tags: patch.tags !== undefined ? normalizeTags(patch.tags, (m) => new TaskValidationError([m])) : task.tags,
    updatedAt: new Date().toISOString(),
  };
  const problems = validateTask(merged);
  if (problems.length > 0) throw new TaskValidationError(problems);
  return merged;
}
