import { useState, useMemo } from 'react';
import { Link } from 'react-router-dom';
import api from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import MarkdownRenderer from '../shared/MarkdownRenderer';
import './forum.css';

const MAX_TITLE = 150;
const MAX_BODY = 10000;
const MIN_TITLE = 5;
const MIN_BODY = 15;

export default function NewPostEditor({ onPosted }) {
  const { isLoggedIn } = useAuth();

  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [tagsRaw, setTagsRaw] = useState('');
  const [preview, setPreview] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [posted, setPosted] = useState(false);

  const previewTags = useMemo(() => {
    const parts = tagsRaw
      .split(',')
      .map((t) => t.trim().toLowerCase())
      .filter(Boolean);
    return [...new Set(parts)].slice(0, 8);
  }, [tagsRaw]);

  const canSubmit = title.trim().length >= MIN_TITLE && body.trim().length >= MIN_BODY;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setPosted(false);

    if (title.trim().length < MIN_TITLE) {
      setError(`Title must be at least ${MIN_TITLE} characters.`);
      return;
    }
    if (body.trim().length < MIN_BODY) {
      setError(`Body must be at least ${MIN_BODY} characters.`);
      return;
    }

    setBusy(true);
    try {
      await api.post('/api/forum/posts', {
        title: title.trim(),
        body: body.trim(),
        tags: previewTags,
      });
      setTitle('');
      setBody('');
      setTagsRaw('');
      setPreview(false);
      setPosted(true);
      if (onPosted) await onPosted();
    } catch (err) {
      setError(err?.message || 'Could not post. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="card npe">
      <div className="panel-head">
        <h3>Start a discussion</h3>
      </div>

      {!isLoggedIn ? (
        <p className="muted">
          Please <Link to="/login">sign in</Link> to create a post.
        </p>
      ) : (
        <form onSubmit={handleSubmit} noValidate>
          <label htmlFor="npe-title">Title</label>
          <input
            id="npe-title"
            className="input"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            maxLength={MAX_TITLE}
            placeholder="What's the issue?"
          />
          <div className="npe-count">
            {title.length} / {MAX_TITLE}
          </div>

          <div className="npe-body-head">
            <label htmlFor="npe-body">
              Body <span className="muted">(markdown)</span>
            </label>
            <button
              type="button"
              className={`npe-toggle ${preview ? 'on' : ''}`}
              onClick={() => setPreview((p) => !p)}
            >
              {preview ? 'Edit' : 'Preview'}
            </button>
          </div>

          {preview ? (
            <div className="npe-preview">
              {!body.trim() ? (
                <p className="muted">Nothing to preview yet.</p>
              ) : (
                <MarkdownRenderer content={body} />
              )}
            </div>
          ) : (
            <>
              <textarea
                id="npe-body"
                className="textarea"
                value={body}
                onChange={(e) => setBody(e.target.value)}
                maxLength={MAX_BODY}
                placeholder="Describe your problem, what you've tried, and any BenchRig results…"
              />
              <div className="npe-count">
                {body.length} / {MAX_BODY}
              </div>
            </>
          )}

          <label className="npe-lbl" htmlFor="npe-tags">
            Tags <span className="muted">(comma separated)</span>
          </label>
          <input
            id="npe-tags"
            className="input"
            value={tagsRaw}
            onChange={(e) => setTagsRaw(e.target.value)}
            placeholder="network, latency"
          />
          {previewTags.length > 0 ? (
            <div className="chip-list">
              {previewTags.map((t) => (
                <span key={t} className="keychip">
                  #{t}
                </span>
              ))}
            </div>
          ) : null}

          {error ? (
            <p className="validation-message" role="alert">
              {error}
            </p>
          ) : null}
          {posted ? <p className="npe-ok">✓ Posted! Your discussion is live.</p> : null}

          <button
            type="submit"
            className="btn btn-primary npe-submit"
            disabled={busy || !canSubmit}
          >
            {busy ? 'Posting…' : 'Post'}
          </button>
        </form>
      )}
    </div>
  );
}
