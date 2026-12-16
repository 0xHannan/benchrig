import { useState } from 'react';
import MarkdownRenderer from '../shared/MarkdownRenderer';
import { timeAgo } from '../../utils/timeAgo';
import './forum.css';

const MAX_COMMENT_DEPTH = 3;
const MAX_COMMENT_BODY = 2000;

export default function CommentThread({
  comment,
  childrenLookup,
  currentUserId,
  isAdmin,
  onReply,
  onDelete,
}) {
  const [replyOpen, setReplyOpen] = useState(false);
  const [replyText, setReplyText] = useState('');
  const [sending, setSending] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const depth = Number(comment.depth ?? 0);
  const authorId = comment.authorId || comment.author?.id;
  const authorName = comment.author?.displayName || comment.authorName || 'User';

  const canReply = Boolean(currentUserId) && depth < MAX_COMMENT_DEPTH;
  const canModify = Boolean(currentUserId) && (isAdmin || currentUserId === authorId);
  const children = childrenLookup.get(comment.id) || [];

  const handleSendReply = async (e) => {
    e.preventDefault();
    if (!replyText.trim() || sending) return;
    setSending(true);
    try {
      await onReply({ parentId: comment.id, body: replyText.trim() });
      setReplyText('');
      setReplyOpen(false);
    } finally {
      setSending(false);
    }
  };

  const handleConfirmDelete = async () => {
    setConfirmDelete(false);
    await onDelete(comment.id);
  };

  return (
    <div className={`cmt ${depth > 0 ? 'nested' : ''}`}>
      <div className="cmt-head">
        <b className="cmt-author">{authorName}</b>
        <span className="muted cmt-time">{timeAgo(comment.createdAt)}</span>
      </div>
      <div className="cmt-body">
        <MarkdownRenderer content={comment.body} />
      </div>

      <div className="cmt-actions">
        {canReply ? (
          <button
            type="button"
            className="cmt-link"
            onClick={() => {
              setReplyOpen((prev) => !prev);
              if (replyOpen) setReplyText('');
            }}
          >
            {replyOpen ? 'Cancel' : 'Reply'}
          </button>
        ) : null}

        {canModify ? (
          confirmDelete ? (
            <>
              <span className="cmt-confirm">Delete?</span>
              <button type="button" className="cmt-link bad" onClick={handleConfirmDelete}>
                Yes
              </button>
              <button
                type="button"
                className="cmt-link"
                onClick={() => setConfirmDelete(false)}
              >
                No
              </button>
            </>
          ) : (
            <button
              type="button"
              className="cmt-link"
              onClick={() => setConfirmDelete(true)}
            >
              Delete
            </button>
          )
        ) : null}
      </div>

      {replyOpen ? (
        <form className="cmt-reply" onSubmit={handleSendReply}>
          <textarea
            className="textarea"
            aria-label="Reply text"
            value={replyText}
            onChange={(e) => setReplyText(e.target.value)}
            maxLength={MAX_COMMENT_BODY}
            placeholder="Write a reply…"
          />
          <div className="cmt-reply-actions">
            <button
              type="submit"
              className="btn btn-primary btn-xs"
              disabled={sending || !replyText.trim()}
            >
              {sending ? 'Replying…' : 'Reply'}
            </button>
          </div>
        </form>
      ) : null}

      {children.map((child) => (
        <CommentThread
          key={child.id}
          comment={child}
          childrenLookup={childrenLookup}
          currentUserId={currentUserId}
          isAdmin={isAdmin}
          onReply={onReply}
          onDelete={onDelete}
        />
      ))}
    </div>
  );
}
