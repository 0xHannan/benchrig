import { useState, useEffect, useCallback, useMemo } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import api from '../api/client';
import { useAuth } from '../context/AuthContext';
import MarkdownRenderer from '../components/shared/MarkdownRenderer';
import CommentThread from '../components/forum/CommentThread';
import LoadingSpinner from '../components/shared/LoadingSpinner';
import ConnectionError from '../components/shared/ConnectionError';
import { timeAgo } from '../utils/timeAgo';
import './ForumPostPage.css';

const MAX_COMMENT_BODY = 2000;

export default function ForumPostPage() {
  const { postId } = useParams();
  const navigate = useNavigate();
  const { user, isLoggedIn, isAdmin } = useAuth();

  const [post, setPost] = useState(null);
  const [comments, setComments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [editing, setEditing] = useState(false);
  const [editTitle, setEditTitle] = useState('');
  const [editBody, setEditBody] = useState('');
  const [editTags, setEditTags] = useState('');
  const [editBusy, setEditBusy] = useState(false);
  const [editErr, setEditErr] = useState('');

  const [confirmDelete, setConfirmDelete] = useState(false);
  const [delBusy, setDelBusy] = useState(false);

  const [myRating, setMyRating] = useState(0);
  const [rateBusy, setRateBusy] = useState(false);
  const [rateErr, setRateErr] = useState('');

  const [commentText, setCommentText] = useState('');
  const [commentBusy, setCommentBusy] = useState(false);
  const [commentErr, setCommentErr] = useState('');

  const loadPost = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await api.get(`/api/forum/posts/${postId}`);
      setPost(data);
      setComments(Array.isArray(data.comments) ? data.comments : []);
      setMyRating(Number(data.userRating || 0));
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  }, [postId]);

  useEffect(() => {
    loadPost();
  }, [loadPost]);

  const { topLevelComments, childrenLookup } = useMemo(() => {
    const lookup = new Map();
    const roots = [];
    for (const c of comments) {
      const parentKey = c.parentCommentId || c.parentId || null;
      if (!parentKey) {
        roots.push(c);
      } else {
        const list = lookup.get(parentKey) || [];
        list.push(c);
        lookup.set(parentKey, list);
      }
    }
    return { topLevelComments: roots, childrenLookup: lookup };
  }, [comments]);

  const authorId = post?.authorId || post?.author?.id;
  const canModify = Boolean(user) && (isAdmin || user.id === authorId);

  const startEdit = () => {
    setEditTitle(post.title || '');
    setEditBody(post.body || '');
    setEditTags((post.tags || []).join(', '));
    setEditErr('');
    setEditing(true);
  };

  const handleSaveEdit = async (e) => {
    e.preventDefault();
    if (editTitle.trim().length < 5) {
      setEditErr('Title must be at least 5 characters.');
      return;
    }
    if (editBody.trim().length < 15) {
      setEditErr('Body must be at least 15 characters.');
      return;
    }
    setEditBusy(true);
    setEditErr('');
    try {
      const tags = [
        ...new Set(
          editTags
            .split(',')
            .map((t) => t.trim().toLowerCase())
            .filter(Boolean),
        ),
      ].slice(0, 8);
      await api.patch(`/api/forum/posts/${postId}`, {
        title: editTitle.trim(),
        body: editBody.trim(),
        tags,
      });
      setEditing(false);
      await loadPost();
    } catch (err) {
      setEditErr(err?.message || 'Could not update post.');
    } finally {
      setEditBusy(false);
    }
  };

  const handleDeletePost = async () => {
    setDelBusy(true);
    try {
      await api.delete(`/api/forum/posts/${postId}`);
      navigate('/forum');
    } catch (err) {
      setError(err);
      setDelBusy(false);
    }
  };

  const handleRate = async (stars) => {
    if (!isLoggedIn || rateBusy) return;
    setRateBusy(true);
    setRateErr('');
    try {
      const updated = await api.put(`/api/forum/posts/${postId}/rating`, { stars });
      setMyRating(stars);
      if (updated) {
        setPost((prev) => ({
          ...prev,
          avgRating: updated.avgRating ?? prev.avgRating,
          ratingCount: updated.ratingCount ?? prev.ratingCount,
        }));
      } else {
        await loadPost();
      }
    } catch (err) {
      setRateErr(err?.message || 'Could not submit rating.');
    } finally {
      setRateBusy(false);
    }
  };

  const handleAddComment = async (e) => {
    e.preventDefault();
    if (!commentText.trim() || commentBusy) return;
    setCommentBusy(true);
    setCommentErr('');
    try {
      await api.post(`/api/forum/posts/${postId}/comments`, {
        body: commentText.trim(),
      });
      setCommentText('');
      await loadPost();
    } catch (err) {
      setCommentErr(err?.message || 'Could not post comment.');
    } finally {
      setCommentBusy(false);
    }
  };

  const handleReplyComment = async ({ parentId, parentCommentId, body }) => {
    await api.post(`/api/forum/posts/${postId}/comments`, {
      parentCommentId: parentCommentId || parentId,
      body,
    });
    await loadPost();
  };

  const handleDeleteComment = async (commentId) => {
    await api.delete(`/api/forum/posts/${postId}/comments/${commentId}`);
    await loadPost();
  };

  if (loading) return <LoadingSpinner text="Loading discussion…" />;
  if (error) return <ConnectionError message={error.message} onRetry={loadPost} />;
  if (!post) {
    return (
      <div className="card">
        <h2>Post not found</h2>
        <Link className="btn btn-ghost" to="/forum">
          ← Back to Forum
        </Link>
      </div>
    );
  }

  return (
    <>
      <div style={{ marginBottom: '1rem' }}>
        <Link className="btn btn-ghost btn-sm" to="/forum">
          ← Back to Forum
        </Link>
      </div>

      <article className="card">
        {editing ? (
          <form onSubmit={handleSaveEdit}>
            <h2 className="fp-edit-title">Edit post</h2>
            <label htmlFor="fp-edit-title">Title</label>
            <input
              id="fp-edit-title"
              className="input"
              value={editTitle}
              onChange={(e) => setEditTitle(e.target.value)}
              maxLength={150}
            />

            <label className="fp-lbl" htmlFor="fp-edit-body">
              Body (markdown)
            </label>
            <textarea
              id="fp-edit-body"
              className="textarea fp-edit-body"
              value={editBody}
              onChange={(e) => setEditBody(e.target.value)}
              maxLength={10000}
            />

            <label className="fp-lbl" htmlFor="fp-edit-tags">
              Tags (comma separated)
            </label>
            <input
              id="fp-edit-tags"
              className="input"
              value={editTags}
              onChange={(e) => setEditTags(e.target.value)}
            />

            {editErr ? <p className="validation-message">{editErr}</p> : null}

            <div className="fp-edit-actions btn-row">
              <button type="submit" className="btn btn-primary" disabled={editBusy}>
                {editBusy ? 'Saving…' : 'Save changes'}
              </button>
              <button
                type="button"
                className="btn btn-ghost"
                disabled={editBusy}
                onClick={() => setEditing(false)}
              >
                Cancel
              </button>
            </div>
          </form>
        ) : (
          <>
            <div className="post-top">
              <div>
                <h1>{post.title}</h1>
                <p className="muted" style={{ marginTop: '.3rem', fontSize: '.86rem' }}>
                  By <b>{post.author?.displayName || post.authorName || 'User'}</b> ·{' '}
                  {timeAgo(post.createdAt)}
                </p>
              </div>

              {canModify ? (
                <div className="fp-actions">
                  <button type="button" className="btn btn-ghost btn-sm" onClick={startEdit}>
                    Edit
                  </button>
                  {confirmDelete ? (
                    <>
                      <span className="fp-confirm">Delete?</span>
                      <button
                        type="button"
                        className="btn btn-sm fp-del"
                        disabled={delBusy}
                        onClick={handleDeletePost}
                      >
                        Yes
                      </button>
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        disabled={delBusy}
                        onClick={() => setConfirmDelete(false)}
                      >
                        No
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      onClick={() => setConfirmDelete(true)}
                    >
                      Delete
                    </button>
                  )}
                </div>
              ) : null}
            </div>

            {post.tags?.length > 0 ? (
              <div className="chip-list" style={{ marginBottom: '1rem' }}>
                {post.tags.map((t) => (
                  <span key={t} className="badge">
                    #{t}
                  </span>
                ))}
              </div>
            ) : null}

            <MarkdownRenderer content={post.body} />

            <div className="rating-row">
              <span className="muted" style={{ fontSize: '.85rem', marginRight: '.3rem' }}>
                Rating:
              </span>
              {[1, 2, 3, 4, 5].map((star) => (
                <button
                  key={star}
                  type="button"
                  className={`star-btn ${star <= (myRating || Math.round(post.avgRating || 0)) ? 'on' : ''}`}
                  disabled={!isLoggedIn || rateBusy}
                  title={isLoggedIn ? `Rate ${star} star${star > 1 ? 's' : ''}` : 'Sign in to rate'}
                  aria-label={`Rate ${star} stars`}
                  onClick={() => handleRate(star)}
                >
                  ★
                </button>
              ))}
              <span className="muted" style={{ fontSize: '.84rem', marginLeft: '.3rem' }}>
                {post.ratingCount > 0
                  ? `${Number(post.avgRating || 0).toFixed(1)} (${post.ratingCount})`
                  : 'No ratings yet'}
              </span>
            </div>
            {rateErr ? (
              <p className="validation-message" role="alert" aria-live="polite" style={{ marginTop: '.4rem' }}>
                {rateErr}
              </p>
            ) : null}
          </>
        )}
      </article>

      <section style={{ marginTop: '1.6rem' }}>
        <h2 className="section-title">Comments ({comments.length})</h2>

        {isLoggedIn ? (
          <form className="card" style={{ marginBottom: '1rem' }} onSubmit={handleAddComment}>
            <label htmlFor="fp-new-comment">Add a comment</label>
            <textarea
              id="fp-new-comment"
              className="textarea"
              value={commentText}
              onChange={(e) => setCommentText(e.target.value)}
              maxLength={MAX_COMMENT_BODY}
              placeholder="Share your thoughts or troubleshooting steps…"
            />
            {commentErr ? <p className="validation-message">{commentErr}</p> : null}
            <div className="fp-composer-foot">
              <span className="fp-count">
                {commentText.length} / {MAX_COMMENT_BODY}
              </span>
              <button
                type="submit"
                className="btn btn-primary btn-sm"
                disabled={commentBusy || !commentText.trim()}
              >
                {commentBusy ? 'Posting…' : 'Post comment'}
              </button>
            </div>
          </form>
        ) : (
          <div className="card" style={{ marginBottom: '1rem' }}>
            <p className="muted" style={{ margin: 0 }}>
              <Link to="/login">Sign in</Link> to join the discussion.
            </p>
          </div>
        )}

        {topLevelComments.length === 0 ? (
          <p className="muted">No comments yet.</p>
        ) : (
          topLevelComments.map((c) => (
            <CommentThread
              key={c.id}
              comment={c}
              childrenLookup={childrenLookup}
              currentUserId={user?.id}
              isAdmin={isAdmin}
              onReply={handleReplyComment}
              onDelete={handleDeleteComment}
            />
          ))
        )}
      </section>
    </>
  );
}
