import { useState, useEffect, useCallback, useMemo } from 'react';
import api from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import MarkdownRenderer from '../../components/shared/MarkdownRenderer';
import LoadingSpinner from '../../components/shared/LoadingSpinner';
import ConnectionError from '../../components/shared/ConnectionError';
import { timeAgo } from '../../utils/timeAgo';
import './AdminSolutionsPage.css';

const CATEGORIES = ['network', 'mouse', 'keyboard', 'audio', 'monitor', 'compute', 'general'];

export default function AdminSolutionsPage() {
  const { isInitialized, isAdmin } = useAuth();

  const [articles, setArticles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [search, setSearch] = useState('');

  const [editingId, setEditingId] = useState(null);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('network');
  const [tagsRaw, setTagsRaw] = useState('');
  const [body, setBody] = useState('');
  const [isPublished, setIsPublished] = useState(true);
  const [isPinned, setIsPinned] = useState(false);
  const [studioMode, setStudioMode] = useState('split'); // 'edit' | 'split' | 'preview'

  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState({ text: '', ok: false });
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);

  const loadArticles = useCallback(async () => {
    if (!isAdmin) return;
    setLoading(true);
    setError(null);
    try {
      const data = await api.get('/api/solutions?includeUnpublished=true');
      setArticles(Array.isArray(data) ? data : data?.items || []);
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  }, [isAdmin]);

  useEffect(() => {
    if (isInitialized && isAdmin) {
      loadArticles();
    }
  }, [isInitialized, isAdmin, loadArticles]);

  const resetEditor = () => {
    setEditingId(null);
    setTitle('');
    setCategory('network');
    setTagsRaw('');
    setBody('');
    setIsPublished(true);
    setIsPinned(false);
    setMsg({ text: '', ok: false });
  };

  const startEdit = (a) => {
    setEditingId(a.id);
    setTitle(a.title || '');
    setCategory(a.category || 'general');
    setTagsRaw((a.tags || []).join(', '));
    setBody(a.body || '');
    setIsPublished(Boolean(a.isPublished ?? a.published));
    setIsPinned(Boolean(a.isPinned));
    setMsg({ text: '', ok: false });
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setMsg({ text: '', ok: false });
    if (title.trim().length < 4) {
      setMsg({ text: 'Title must be at least 4 characters.', ok: false });
      return;
    }
    if (body.trim().length < 15) {
      setMsg({ text: 'Body must be at least 15 characters.', ok: false });
      return;
    }

    const tags = [
      ...new Set(
        tagsRaw
          .split(',')
          .map((t) => t.trim().toLowerCase())
          .filter(Boolean),
      ),
    ].slice(0, 10);

    const payload = {
      title: title.trim(),
      category,
      tags,
      body: body.trim(),
      isPublished,
      isPinned,
    };

    setSaving(true);
    try {
      if (editingId) {
        await api.patch(`/api/solutions/${editingId}`, payload);
        setMsg({ text: 'Article updated.', ok: true });
      } else {
        await api.post('/api/solutions', payload);
        resetEditor();
        setMsg({ text: 'Article created.', ok: true });
      }
      await loadArticles();
    } catch (err) {
      setMsg({ text: err?.message || 'Could not save article.', ok: false });
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id) => {
    try {
      await api.delete(`/api/solutions/${id}`);
      if (editingId === id) resetEditor();
      setConfirmDeleteId(null);
      await loadArticles();
    } catch (err) {
      setMsg({ text: err?.message || 'Could not delete article.', ok: false });
    }
  };

  const handleTogglePublish = async (a) => {
    const current = Boolean(a.isPublished ?? a.published);
    try {
      await api.patch(`/api/solutions/${a.id}`, { isPublished: !current });
      await loadArticles();
    } catch (err) {
      setMsg({ text: err?.message || 'Could not update publish status.', ok: false });
    }
  };

  const handleTogglePin = async (a) => {
    const current = Boolean(a.isPinned);
    try {
      await api.patch(`/api/solutions/${a.id}`, { isPinned: !current });
      await loadArticles();
    } catch (err) {
      setMsg({ text: err?.message || 'Could not update pin status.', ok: false });
    }
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = !q
      ? articles
      : articles.filter((a) =>
          `${a.title} ${a.category} ${(a.tags || []).join(' ')}`.toLowerCase().includes(q),
        );
    return [...list].sort((a, b) => Number(Boolean(b.isPinned)) - Number(Boolean(a.isPinned)));
  }, [articles, search]);

  return (
    <>
      <div className="page-intro">
        <h1>Knowledge Base Studio</h1>
        <p>Create, edit, pin, publish, and remove troubleshooting articles with live Markdown preview.</p>
      </div>

      {loading ? (
        <LoadingSpinner text="Loading articles…" />
      ) : error ? (
        <ConnectionError message={error.message} onRetry={loadArticles} />
      ) : (
        <div className="kb-admin">
          <div className="kb-admin-list">
            <div className="kb-admin-listhead">
              <input
                type="search"
                className="input"
                aria-label="Filter articles"
                placeholder="Filter articles…"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
              <span className="muted kb-admin-stats">{filtered.length} articles</span>
            </div>

            {filtered.map((a) => {
              const published = Boolean(a.isPublished ?? a.published);
              const pinned = Boolean(a.isPinned);
              return (
                <div
                  key={a.id}
                  className={`card kb-admin-item ${editingId === a.id ? 'editing' : ''}`}
                >
                  <div className="kb-admin-item-head">
                    <div className="kb-admin-badges">
                      <span className="badge">{a.category}</span>
                      <span className={`badge ${published ? 'badge-ok' : 'badge-warn'}`}>
                        {published ? 'Published' : 'Draft'}
                      </span>
                      {pinned ? <span className="badge badge-warn">Pinned</span> : null}
                    </div>
                    <span className="muted kb-admin-date">
                      {timeAgo(a.updatedAt || a.createdAt)}
                    </span>
                  </div>
                  <h3 className="kb-admin-title">{a.title}</h3>
                  <div className="kb-admin-actions">
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      onClick={() => startEdit(a)}
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      onClick={() => handleTogglePublish(a)}
                    >
                      {published ? 'Unpublish' : 'Publish'}
                    </button>
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      onClick={() => handleTogglePin(a)}
                    >
                      {pinned ? 'Unpin' : 'Pin'}
                    </button>
                    {confirmDeleteId === a.id ? (
                      <>
                        <span className="kb-admin-confirm">Delete?</span>
                        <button
                          type="button"
                          className="btn btn-sm kb-del"
                          onClick={() => handleDelete(a.id)}
                        >
                          Yes
                        </button>
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm"
                          onClick={() => setConfirmDeleteId(null)}
                        >
                          No
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm kb-del-trigger"
                        onClick={() => setConfirmDeleteId(a.id)}
                      >
                        Delete
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          <form className="card kb-admin-editor" onSubmit={handleSave} noValidate>
            <div className="panel-head">
              <h3>{editingId ? 'Edit article' : 'New article'}</h3>
              {editingId ? (
                <button type="button" className="btn btn-ghost btn-sm" onClick={resetEditor}>
                  New
                </button>
              ) : null}
            </div>

            <div className="kb-meta-grid">
              <div>
                <label htmlFor="adm-kb-title">Title</label>
                <input
                  id="adm-kb-title"
                  className="input"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Article title"
                />
              </div>
              <div>
                <label htmlFor="adm-kb-cat">Category</label>
                <select
                  id="adm-kb-cat"
                  className="select"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                >
                  {CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <label className="kb-lbl" htmlFor="adm-kb-tags">
              Tags <span className="muted">(comma separated)</span>
            </label>
            <input
              id="adm-kb-tags"
              className="input"
              value={tagsRaw}
              onChange={(e) => setTagsRaw(e.target.value)}
              placeholder="bufferbloat, latency"
            />

            <div className="kb-body-head">
              <label className="kb-lbl" htmlFor="adm-kb-body">
                Markdown Studio
              </label>
              <div className="kb-studio-modes" role="group" aria-label="Editor layout">
                {[
                  ['edit', 'Write'],
                  ['split', 'Split'],
                  ['preview', 'Preview'],
                ].map(([mode, label]) => (
                  <button
                    key={mode}
                    type="button"
                    className={`kb-toggle ${studioMode === mode ? 'on' : ''}`}
                    onClick={() => setStudioMode(mode)}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <div className={`kb-studio kb-studio--${studioMode}`}>
              {studioMode !== 'preview' ? (
                <div className="kb-studio-pane">
                  <span className="kb-pane-label">Markdown</span>
                  <textarea
                    id="adm-kb-body"
                    className="textarea kb-body"
                    value={body}
                    onChange={(e) => setBody(e.target.value)}
                    placeholder="Write troubleshooting steps in Markdown…"
                  />
                </div>
              ) : null}

              {studioMode !== 'edit' ? (
                <div className="kb-studio-pane">
                  <span className="kb-pane-label">Live Preview</span>
                  <div className="kb-preview">
                    <MarkdownRenderer content={body || '*Nothing to preview yet.*'} />
                  </div>
                </div>
              ) : null}
            </div>

            <div className="kb-flags">
              <label className="kb-flag">
                <input
                  type="checkbox"
                  checked={isPublished}
                  onChange={(e) => setIsPublished(e.target.checked)}
                />
                Published (visible to all users)
              </label>
              <label className="kb-flag">
                <input
                  type="checkbox"
                  checked={isPinned}
                  onChange={(e) => setIsPinned(e.target.checked)}
                />
                Pin to top
              </label>
            </div>

            {msg.text ? (
              <p
                className={`kb-msg ${msg.ok ? 'ok' : 'bad'}`}
                role={msg.ok ? 'status' : 'alert'}
                aria-live="polite"
              >
                {msg.text}
              </p>
            ) : null}

            <div className="kb-editor-actions btn-row">
              <button type="submit" className="btn btn-primary" disabled={saving}>
                {saving ? 'Saving…' : editingId ? 'Update article' : 'Create article'}
              </button>
            </div>
          </form>
        </div>
      )}
    </>
  );
}
