import { useEffect, useMemo, useRef, useState } from 'react';
import {
  createClip, createNote, createTask, addLink, createLink,
  ClipMapStore, serializeMap, deserializeMap,
  searchAll, highlight, describeProvenance, isUnknownSource,
  exportClipMarkdown, exportMapMarkdown, exportClipJSON, exportMapJSON,
  exportClipPDF, exportMapPDF, exportTaskMarkdown, exportTaskPDF, exportTaskJSON,
  type Clip, type Note, type Task, type Link, type ClipType,
} from 'clipmap-core';

type Tab = 'clips' | 'notes' | 'tasks';

function download(filename: string, content: string | Blob, type = 'text/plain') {
  const blob = content instanceof Blob ? content : new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = filename; a.click();
  URL.revokeObjectURL(url);
}

function fmtTime(iso: string) {
  const t = Date.parse(iso);
  if (Number.isNaN(t)) return iso;
  return new Date(t).toLocaleString();
}

function Highlighted({ text, query }: { text: string; query: string }) {
  const segs = highlight(text, query);
  return <>{segs.map((s, i) => s.match ? <mark key={i}>{s.text}</mark> : <span key={i}>{s.text}</span>)}</>;
}

export default function App() {
  const [clips, setClips] = useState<Clip[]>([]);
  const [notes, setNotes] = useState<Note[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [links, setLinks] = useState<Link[]>([]);
  const [query, setQuery] = useState('');
  const [loaded, setLoaded] = useState(false);
  const [storageError, setStorageError] = useState('');
  const storeRef = useRef<ClipMapStore | null>(null);
  if (!storeRef.current) {
    try { storeRef.current = ClipMapStore.withIndexedDB('clipmap'); }
    catch { storeRef.current = ClipMapStore.inMemory(); }
  }
  const [tab, setTab] = useState<Tab>('clips');
  const [selectedClipId, setSelectedClipId] = useState<string | null>(null);
  const [captureOpen, setCaptureOpen] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const searchRef = useRef<HTMLInputElement>(null);

  // load from IndexedDB on mount
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const data = await storeRef.current!.load();
        if (cancelled) return;
        setClips(data.clips); setNotes(data.notes); setTasks(data.tasks); setLinks(data.links);
        if (data.clips[0]) setSelectedClipId(data.clips[0].id);
      } catch (e) {
        if (!cancelled) setStorageError(e instanceof Error ? e.message : String(e));
      } finally {
        if (!cancelled) setLoaded(true);
      }
    })();
    return () => { cancelled = true; };
  }, []);

  // persist on change
  useEffect(() => {
    if (!loaded) return;
    storeRef.current!.save({ clips, notes, tasks, links }).catch((e) => setStorageError(e instanceof Error ? e.message : String(e)));
  }, [clips, notes, tasks, links, loaded]);

  // seed demo data on first run
  useEffect(() => {
    if (loaded && clips.length === 0 && notes.length === 0 && tasks.length === 0) {
      const c1 = createClip({ type: 'text', content: 'Remember to ship the ClipMap MVP before Friday.', sourceUrl: 'https://example.com/notes', sourceApp: 'Chrome', tags: ['product'] });
      const c2 = createClip({ type: 'code', content: 'const map = new Map();\nmap.set("clip", clip);', sourceApp: 'VS Code', tags: ['code'] });
      const c3 = createClip({ type: 'link', content: 'https://example.com/article', sourceUrl: 'https://example.com/article', sourceApp: 'Safari', tags: ['reading'] });
      const n = createNote({ title: 'ClipMap launch notes', body: 'Capture, link, export.', tags: ['product'] });
      const t = createTask({ title: 'Ship ClipMap MVP', description: 'Web app + core', tags: ['product'] });
      setClips([c1, c2, c3]);
      setNotes([n]);
      setTasks([t]);
      setLinks([createLink({ clipId: c1.id, targetType: 'task', targetId: t.id })]);
      setSelectedClipId(c1.id);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loaded]);

  // keyboard shortcuts
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      const typing = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); searchRef.current?.focus(); }
      else if (!typing && e.key.toLowerCase() === 'c') { e.preventDefault(); setCaptureOpen(true); }
      else if (!typing && e.key.toLowerCase() === 'e') { e.preventDefault(); setExportOpen((v) => !v); }
      else if (!typing && e.key === '?') { e.preventDefault(); setHelpOpen((v) => !v); }
      else if (e.key === 'Escape') { setCaptureOpen(false); setExportOpen(false); setHelpOpen(false); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const results = useMemo(() => query.trim() ? searchAll(query, { clips, notes, tasks }) : [], [query, clips, notes, tasks]);
  const selectedClip = clips.find((c) => c.id === selectedClipId) ?? null;
  const selectedClipLinks = selectedClip ? links.filter((l) => l.clipId === selectedClip.id) : [];

  const addClip = (clip: Clip) => { setClips((p) => [clip, ...p]); setSelectedClipId(clip.id); };
  const addNote = (note: Note) => { setNotes((p) => [note, ...p]); setTab('notes'); };
  const addTask = (task: Task) => { setTasks((p) => [task, ...p]); setTab('tasks'); };

  const linkClipTo = (clipId: string, targetType: 'note' | 'task', targetId: string) => {
    setLinks((p) => addLink(p, createLink({ clipId, targetType, targetId })));
  };

  const doExport = (kind: 'md' | 'json' | 'pdf', scope: 'map' | 'clip' | 'task', taskId?: string) => {
    setExportOpen(false);
    if (scope === 'map') {
      if (kind === 'md') download('clipmap-map.md', exportMapMarkdown({ clips, notes, tasks, links }), 'text/markdown');
      else if (kind === 'json') download('clipmap-map.json', exportMapJSON({ clips, notes, tasks, links }), 'application/json');
      else download('clipmap-map.pdf', new Blob([exportMapPDF({ clips, notes, tasks, links })], { type: 'application/pdf' }));
    } else if (scope === 'clip' && selectedClip) {
      if (kind === 'md') download('clip.md', exportClipMarkdown(selectedClip), 'text/markdown');
      else if (kind === 'json') download('clip.json', exportClipJSON(selectedClip), 'application/json');
      else download('clip.pdf', new Blob([exportClipPDF(selectedClip)], { type: 'application/pdf' }));
    } else if (scope === 'task' && taskId) {
      const task = tasks.find((t) => t.id === taskId);
      if (!task) return;
      if (kind === 'md') download('task.md', exportTaskMarkdown(task, links, clips), 'text/markdown');
      else if (kind === 'json') download('task.json', exportTaskJSON(task, links, clips), 'application/json');
      else download('task.pdf', new Blob([exportTaskPDF(task, links, clips)], { type: 'application/pdf' }));
    }
  };

  const exportMapFile = () => {
    const json = serializeMap({ clips, notes, tasks, links });
    download('clipmap-map.json', json, 'application/json');
  };
  const importMapFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      const data = await storeRef.current!.importJSON(text);
      setClips(data.clips); setNotes(data.notes); setTasks(data.tasks); setLinks(data.links);
      if (data.clips[0]) setSelectedClipId(data.clips[0].id);
      setStorageError('');
    } catch (err) {
      setStorageError(err instanceof Error ? err.message : String(err));
    }
  };

  return (
    <div className="app">
      <header className="top">
        <h1>Clip<span>Map</span></h1>
        <div className="search">
          <input ref={searchRef} placeholder="Search clips, notes, tasks… (⌘K)" value={query} onChange={(e) => setQuery(e.target.value)} />
        </div>
        <button className="btn secondary" onClick={() => setCaptureOpen(true)}>+ Capture (C)</button>
        <button className="btn secondary" onClick={() => setHelpOpen(true)} title="Keyboard shortcuts">?</button>
        <button className="btn secondary" onClick={exportMapFile}>Export map</button>
        <label className="btn secondary" style={{ cursor: 'pointer' }}>Import map<input type="file" accept="application/json" style={{ display: 'none' }} onChange={importMapFile} /></label>
        <div className="export-menu">
          <button className="btn" onClick={() => setExportOpen((v) => !v)}>Export (E)</button>
          {exportOpen && (
            <div className="menu">
              <button onClick={() => doExport('md', 'map')}>Map · Markdown</button>
              <button onClick={() => doExport('json', 'map')}>Map · JSON</button>
              <button onClick={() => doExport('pdf', 'map')}>Map · PDF</button>
              {selectedClip && <button onClick={() => doExport('md', 'clip')}>Selected clip · MD</button>}
              {selectedClip && <button onClick={() => doExport('pdf', 'clip')}>Selected clip · PDF</button>}
            </div>
          )}
        </div>
      </header>

      {storageError && <div className="panel" style={{ marginBottom: 12, color: '#ff8a8a' }}>Storage: {storageError}</div>}
      {query.trim() && (
        <div className="panel" style={{ marginBottom: 16 }}>
          <h2>Search results ({results.length})</h2>
          {results.length === 0 && <div className="empty">No matches.</div>}
          {results.map((r) => (
            <div key={r.type + r.id} className="list-item" onClick={() => {
              if (r.type === 'clip') { setSelectedClipId(r.id); setTab('clips'); }
              else if (r.type === 'note') setTab('notes');
              else setTab('tasks');
            }}>
              <div className="title"><span><span className="badge">{r.type}</span> {r.title}</span></div>
              <div className="sub snippet"><Highlighted text={r.snippet} query={query} /></div>
            </div>
          ))}
        </div>
      )}

      <div className="grid">
        <div>
          <div className="tabs">
            {(['clips', 'notes', 'tasks'] as Tab[]).map((t) => (
              <button key={t} className={tab === t ? 'active' : ''} onClick={() => setTab(t)}>{t[0].toUpperCase() + t.slice(1)} ({t === 'clips' ? clips.length : t === 'notes' ? notes.length : tasks.length})</button>
            ))}
          </div>

          {tab === 'clips' && (
            <div>
              {clips.length === 0 && <div className="empty">No clips yet. Press C to capture.</div>}
              {clips.map((c) => (
                <div key={c.id} className={`clip-card ${c.id === selectedClipId ? 'selected' : ''}`} onClick={() => setSelectedClipId(c.id)}>
                  <div className="meta">
                    <span className={`badge ${c.type}`}>{c.type}</span>
                    <span>{fmtTime(c.provenance.capturedAt)}</span>
                    {!isUnknownSource(c.provenance) && <span>{describeProvenance(c.provenance)}</span>}
                  </div>
                  {c.type === 'image' && c.image && <img className="img-thumb" src={`data:${c.image.mimeType};base64,${c.image.data}`} alt="clip" />}
                  <div className="body">{c.content || (c.type === 'image' ? '(image)' : '')}</div>
                  {c.tags.length > 0 && <div style={{ marginTop: 6 }}>{c.tags.map((t) => <span key={t} className="tag">#{t}</span>)}</div>}
                </div>
              ))}
            </div>
          )}

          {tab === 'notes' && (
            <div>
              {notes.length === 0 && <div className="empty">No notes yet.</div>}
              {notes.map((n) => (
                <div key={n.id} className="list-item">
                  <div className="title"><span>{n.title}</span><span className={`status-pill status-${n.status}`}>{n.status}</span></div>
                  <div className="sub">{n.body}</div>
                  {n.tags.length > 0 && <div style={{ marginTop: 6 }}>{n.tags.map((t) => <span key={t} className="tag">#{t}</span>)}</div>}
                  <div className="row">
                    {selectedClip && <button className="btn secondary" onClick={() => linkClipTo(selectedClip.id, 'note', n.id)}>Link selected clip</button>}
                  </div>
                </div>
              ))}
            </div>
          )}

          {tab === 'tasks' && (
            <div>
              {tasks.length === 0 && <div className="empty">No tasks yet.</div>}
              {tasks.map((t) => (
                <div key={t.id} className="list-item">
                  <div className="title"><span>{t.title}</span><span className={`status-pill status-${t.status}`}>{t.status}</span></div>
                  {t.description && <div className="sub">{t.description}</div>}
                  {t.dueDate && <div className="sub">Due: {fmtTime(t.dueDate)}</div>}
                  {t.tags.length > 0 && <div style={{ marginTop: 6 }}>{t.tags.map((x) => <span key={x} className="tag">#{x}</span>)}</div>}
                  <div className="row">
                    {selectedClip && <button className="btn secondary" onClick={() => linkClipTo(selectedClip.id, 'task', t.id)}>Link selected clip</button>}
                    <button className="btn secondary" onClick={() => doExport('md', 'task', t.id)}>Export MD</button>
                    <button className="btn secondary" onClick={() => doExport('pdf', 'task', t.id)}>Export PDF</button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <aside className="panel">
          <h2>Provenance</h2>
          {!selectedClip && <div className="empty">Select a clip to see its provenance.</div>}
          {selectedClip && (
            <>
              <div className="prov-row"><span className="k">Type</span><span className="v">{selectedClip.type}</span></div>
              <div className="prov-row"><span className="k">Captured</span><span className="v">{fmtTime(selectedClip.provenance.capturedAt)}</span></div>
              <div className="prov-row"><span className="k">Source app</span><span className="v">{selectedClip.provenance.sourceApp ?? '—'}</span></div>
              <div className="prov-row"><span className="k">Source URL</span><span className="v">{selectedClip.provenance.sourceUrl ? <a href={selectedClip.provenance.sourceUrl} target="_blank" rel="noreferrer">{selectedClip.provenance.sourceUrl}</a> : '—'}</span></div>
              <div className="prov-row"><span className="k">Tags</span><span className="v">{selectedClip.tags.join(', ') || '—'}</span></div>
              <h2 style={{ marginTop: 16 }}>Linked to</h2>
              {selectedClipLinks.length === 0 && <div className="empty">No links.</div>}
              {selectedClipLinks.map((l) => {
                const target = l.targetType === 'note' ? notes.find((n) => n.id === l.targetId) : tasks.find((t) => t.id === l.targetId);
                return <div key={l.id} className="prov-row"><span className="k">{l.targetType}</span><span className="v">{target ? (target as Note | Task).title : l.targetId}</span></div>;
              })}
              <div className="row" style={{ marginTop: 12 }}>
                <button className="btn secondary" onClick={() => doExport('md', 'clip')}>MD</button>
                <button className="btn secondary" onClick={() => doExport('json', 'clip')}>JSON</button>
                <button className="btn secondary" onClick={() => doExport('pdf', 'clip')}>PDF</button>
              </div>
            </>
          )}
        </aside>
      </div>

      {helpOpen && (
        <div className="overlay" onClick={() => setHelpOpen(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <h3>Keyboard shortcuts</h3>
            <div className="shortcut-list">
              <div><kbd>⌘K</kbd><span>Focus search</span></div>
              <div><kbd>C</kbd><span>Quick capture</span></div>
              <div><kbd>E</kbd><span>Export menu</span></div>
              <div><kbd>?</kbd><span>Toggle this help</span></div>
              <div><kbd>Esc</kbd><span>Close overlays</span></div>
              <div><kbd>⌘Enter</kbd><span>Save in quick capture</span></div>
            </div>
            <div className="row"><button className="btn" onClick={() => setHelpOpen(false)}>Close</button></div>
          </div>
        </div>
      )}

      {captureOpen && (
        <CaptureOverlay
          onClose={() => setCaptureOpen(false)}
          onAddClip={(c) => { addClip(c); setCaptureOpen(false); }}
          onAddNote={(n) => { addNote(n); setCaptureOpen(false); }}
          onAddTask={(t) => { addTask(t); setCaptureOpen(false); }}
        />
      )}
    </div>
  );
}

function CaptureOverlay({ onClose, onAddClip, onAddNote, onAddTask }: {
  onClose: () => void;
  onAddClip: (c: Clip) => void;
  onAddNote: (n: Note) => void;
  onAddTask: (t: Task) => void;
}) {
  const [kind, setKind] = useState<'clip' | 'note' | 'task'>('clip');
  const [type, setType] = useState<ClipType>('text');
  const [content, setContent] = useState('');
  const [title, setTitle] = useState('');
  const [sourceApp, setSourceApp] = useState('');
  const [sourceUrl, setSourceUrl] = useState('');
  const [tags, setTags] = useState('');
  const [error, setError] = useState('');

  const contentRef = useRef<HTMLTextAreaElement>(null);
  useEffect(() => { contentRef.current?.focus(); }, [kind]);
  const submit = () => {
    setError('');
    try {
      const tagList = tags.split(',').map((s) => s.trim()).filter(Boolean);
      if (kind === 'clip') {
        const clip = createClip({ type, content, sourceApp: sourceApp || undefined, sourceUrl: sourceUrl || undefined, tags: tagList });
        onAddClip(clip);
      } else if (kind === 'note') {
        onAddNote(createNote({ title: title || content || 'Untitled note', body: content, tags: tagList }));
      } else {
        onAddTask(createTask({ title: title || content || 'Untitled task', description: content, tags: tagList }));
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  };

  return (
    <div className="overlay" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()} onKeyDown={(e) => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) submit(); }}>
        <h3>Quick capture</h3>
        <div className="tabs">
          {(['clip', 'note', 'task'] as const).map((k) => <button key={k} className={kind === k ? 'active' : ''} onClick={() => setKind(k)}>{k}</button>)}
        </div>
        {kind === 'clip' && (
          <>
            <label>Type</label>
            <select value={type} onChange={(e) => setType(e.target.value as ClipType)}>
              <option value="text">text</option><option value="link">link</option><option value="code">code</option><option value="image">image</option>
            </select>
            <label>Content</label>
            <textarea ref={contentRef} value={content} onChange={(e) => setContent(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) { e.stopPropagation(); submit(); } }} placeholder="Paste text, link, or code… (⌘Enter to save)" />
            <label>Source app</label>
            <input value={sourceApp} onChange={(e) => setSourceApp(e.target.value)} placeholder="e.g. Chrome" />
            <label>Source URL</label>
            <input value={sourceUrl} onChange={(e) => setSourceUrl(e.target.value)} placeholder="https://…" />
          </>
        )}
        {kind !== 'clip' && (
          <>
            <label>Title</label>
            <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Title" />
            <label>{kind === 'note' ? 'Body' : 'Description'}</label>
            <textarea ref={contentRef} value={content} onChange={(e) => setContent(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) { e.stopPropagation(); submit(); } }} />
          </>
        )}
        <label>Tags (comma separated)</label>
        <input value={tags} onChange={(e) => setTags(e.target.value)} placeholder="product, urgent" />
        {error && <div className="sub" style={{ color: '#ff8a8a', marginTop: 8 }}>{error}</div>}
        <div className="row">
          <button className="btn secondary" onClick={onClose}>Cancel</button>
          <button className="btn" onClick={submit}>Save</button>
        </div>
      </div>
    </div>
  );
}
