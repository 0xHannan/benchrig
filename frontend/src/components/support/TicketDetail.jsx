import { useState, useEffect, useCallback } from 'react';
import api from '../../api/client';
import MarkdownRenderer from '../shared/MarkdownRenderer';
import LoadingSpinner from '../shared/LoadingSpinner';
import { timeAgo } from '../../utils/timeAgo';
import './support.css';

const MAX_TICKET_BODY = 5000;

export function ticketStatusClass(status) {
  if (status === 'resolved' || status === 'closed') return 'badge-ok';
  if (status === 'in_progress') return 'badge-warn';
  return 'badge';
}

export function ticketStatusLabel(status) {
  if (status === 'in_progress') return 'in progress';
  if (status === 'closed') return 'resolved';
  return status || 'open';
}

export default function TicketDetail({
  ticketId,
  body = '',
  initialResponses,
  canRespond = false,
  asStaff = false,
  onChanged,
}) {
  const [responses, setResponses] = useState(initialResponses || []);
  const [loading, setLoading] = useState(!initialResponses);
  const [reply, setReply] = useState('');
  const [posting, setPosting] = useState(false);
  const [error, setError] = useState('');

  const loadResponses = useCallback(async () => {
    setLoading(true);
    try {
      const ticket = await api.get(`/api/tickets/${ticketId}`);
      setResponses(Array.isArray(ticket?.responses) ? ticket.responses : []);
    } catch {
      setResponses([]);
    } finally {
      setLoading(false);
    }
  }, [ticketId]);

  useEffect(() => {
    if (initialResponses) {
      setResponses(initialResponses);
      setLoading(false);
    } else if (ticketId) {
      loadResponses();
    }
  }, [ticketId, initialResponses, loadResponses]);

  const handlePostResponse = async (e) => {
    e.preventDefault();
    if (!reply.trim() || posting) return;
    setPosting(true);
    setError('');
    try {
      await api.post(`/api/tickets/${ticketId}/responses`, { body: reply.trim() });
      setReply('');
      await loadResponses();
      if (onChanged) await onChanged();
    } catch (err) {
      setError(err?.message || "Couldn't post the reply.");
    } finally {
      setPosting(false);
    }
  };

  return (
    <div className="tkt-detail">
      <div className="tkt-body">
        <MarkdownRenderer content={body} />
      </div>

      <div className="tkt-responses">
        <h4 className="tkt-resp-title">
          {responses.length} Response{responses.length === 1 ? '' : 's'}
        </h4>

        {loading ? (
          <LoadingSpinner text="Loading responses…" inline size={16} />
        ) : responses.length === 0 ? (
          <p className="muted tkt-none">
            {canRespond ? 'No responses yet. Add the first reply below.' : 'No responses yet.'}
          </p>
        ) : (
          responses.map((r) => (
            <div key={r.id} className={`tkt-resp ${r.isStaff ? 'staff' : 'user'}`}>
              <div className="tkt-resp-head">
                <b>{r.author?.displayName || r.authorName || 'User'}</b>
                {r.isStaff ? (
                  <span className="badge badge-ok tkt-resp-tag">Support</span>
                ) : (
                  <span className="badge tkt-resp-tag">User</span>
                )}
                <span className="muted tkt-resp-time">{timeAgo(r.createdAt)}</span>
              </div>
              <div className="tkt-resp-body">
                <MarkdownRenderer content={r.body} />
              </div>
            </div>
          ))
        )}
      </div>

      {canRespond ? (
        <form className="tkt-reply" onSubmit={handlePostResponse}>
          <textarea
            className="textarea"
            aria-label="Ticket reply"
            value={reply}
            onChange={(e) => setReply(e.target.value)}
            maxLength={MAX_TICKET_BODY}
            placeholder={
              asStaff ? 'Write a response to the user…' : 'Add a reply for the support team…'
            }
          />
          <div className="tkt-reply-foot">
            <span className="tkt-count">
              {reply.length} / {MAX_TICKET_BODY}
            </span>
            <button
              type="submit"
              className="btn btn-primary btn-sm"
              disabled={posting || !reply.trim()}
            >
              {posting ? 'Posting…' : 'Post reply'}
            </button>
          </div>
          {error ? (
            <p className="validation-message" role="alert">
              {error}
            </p>
          ) : null}
        </form>
      ) : null}
    </div>
  );
}
