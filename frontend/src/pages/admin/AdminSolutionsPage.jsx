import { useState, useEffect, useCallback, useMemo } from 'react';
import { Link } from 'react-router-dom';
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
  const [published, setPublished] = useState(true);
  const [preview, setPreview] = useState(false);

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
    setPublished(true);
    setPreview(false);
    setMsg({ text: '', ok: false });
  };

  const startEdit = (a) => {
    setEditingId(a.id);
    setTitle(a.title || '');
    setCategory(a.category || 'general');
    setTagsRaw((a.tags || []).join(', '));
    setBody(a.body || '');
    setPublished(Boolean(a.published));
    setPreview(false);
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
      published,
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
    try {
      await api.patch(`/api/solutions/${a.id}`, { published: !a.published });
      await loadArticles();
    } catch (err) {
      setMsg({ text: err?.message || 'Could not update publish status.', ok: false });
    }
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return articles;
    return articles.filter((a) =>
      `${a.title} ${a.category} ${(a.tags || []).join(' ')}`.toLowerCase().includes(q),
    );
  }, [articles, search]);

  if (!isInitialized) return <LoadingSpinner text="Checking permissions…" />;
  if (!isAdmin) {
    return (
      <div className="card">
        <h2>Admin access required</h2>
        <p className="muted">You need administrator permissions to manage articles.</p>
        <Link className="btn btn-primary" to="/">
          Back to Dashboard
        </Link>
      </div>
    );
  }

  return (
    <>
      <div className="page-intro">
        <h1>Knowledge Base Admin</h1>
        <p>Create, edit, publish, and remove troubleshooting articles.</p>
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

            {filtered.map((a) => (
              <div
                key={a.id}
                className={`card kb-admin-item ${editingId === a.id ? 'editing' : ''}`}
              >
                <div className="kb-admin-item-head">
                  <div className="kb-admin-badges">
                    <span className="badge">{a.category}</span>
                    <span className={`badge ${a.published ? 'badge-ok' : 'badge-warn'}`}>
                      {a.published ? 'Published' : 'Draft'}
                    </span>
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
                    {a.published ? 'Unpublish' : 'Publish'}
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
            ))}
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

            <label htmlFor="adm-kb-title">Title</label>
            <input
              id="adm-kb-title"
              className="input"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Article title"
            />

            <label className="kb-lbl" htmlFor="adm-kb-cat">
              Category
            </label>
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
                Body <span className="muted">(markdown)</span>
              </label>
              <button
                type="button"
                className={`kb-toggle ${preview ? 'on' : ''}`}
                onClick={() => setPreview((p) => !p)}
              >
                {preview ? 'Edit' : 'Preview'}
              </button>
            </div>

            {preview ? (
              <div className="kb-preview">
                <MarkdownRenderer content={body || '*Nothing to preview yet.*'} />
              </div>
            ) : (
              <textarea
                id="adm-kb-body"
                className="textarea kb-body"
                value={body}
                onChange={(e) => setBody(e.target.value)}
                placeholder="Write troubleshooting steps in Markdown…"
              />
            )}

            <label
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '.5rem',
                marginTop: '.9rem',
                cursor: 'pointer',
              }}
            >
              <input
                type="checkbox"
                checked={published}
                onChange={(e) => setPublished(e.target.checked)}
              />
              Published (visible to all users)
            </label>

            {msg.text ? <p className={`kb-msg ${msg.ok ? 'ok' : 'bad'}`}>{msg.text}</p> : null}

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
