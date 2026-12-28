import { useState, useEffect, useCallback, useMemo } from 'react';
import { Link } from 'react-router-dom';
import api from '../api/client';
import { useAuth } from '../context/AuthContext';
import TicketDetail, {
  ticketStatusClass,
  ticketStatusLabel,
} from '../components/support/TicketDetail';
import LoadingSpinner from '../components/shared/LoadingSpinner';
import ConnectionError from '../components/shared/ConnectionError';
import { timeAgo } from '../utils/timeAgo';
import './SupportPage.css';

const CATEGORIES = ['general', 'network', 'mouse', 'keyboard', 'audio', 'monitor', 'compute'];
const MAX_SUBJECT = 150;
const MAX_BODY = 5000;

export default function SupportPage() {
  const { isLoggedIn, isInitialized } = useAuth();

  const [tickets, setTickets] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const [subject, setSubject] = useState('');
  const [category, setCategory] = useState('general');
  const [body, setBody] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitErr, setSubmitErr] = useState('');
  const [submitted, setSubmitted] = useState(false);

  const [statusFilter, setStatusFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [openTicketId, setOpenTicketId] = useState(null);

  const loadTickets = useCallback(async () => {
    if (!isLoggedIn) return;
    setLoading(true);
    setError(null);
    try {
      const data = await api.get('/api/tickets');
      setTickets(Array.isArray(data) ? data : data?.items || []);
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  }, [isLoggedIn]);

  useEffect(() => {
    if (isInitialized && isLoggedIn) {
      loadTickets();
    }
  }, [isInitialized, isLoggedIn, loadTickets]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitErr('');
    setSubmitted(false);

    if (subject.trim().length < 4) {
      setSubmitErr('Subject must be at least 4 characters.');
      return;
    }
    if (body.trim().length < 10) {
      setSubmitErr('Description must be at least 10 characters.');
      return;
    }

    setSubmitting(true);
    try {
      const created = await api.post('/api/tickets', {
        subject: subject.trim(),
        ...(category ? { category } : {}),
        body: body.trim(),
      });
      setSubject('');
      setCategory('general');
      setBody('');
      setSubmitted(true);
      await loadTickets();
      if (created?.id) setOpenTicketId(created.id);
    } catch (err) {
      setSubmitErr(err?.message || 'Could not submit ticket.');
    } finally {
      setSubmitting(false);
    }
  };

  const counts = useMemo(() => {
    const c = { all: tickets.length, open: 0, in_progress: 0, resolved: 0 };
    for (const t of tickets) {
      if (t.status === 'in_progress') c.in_progress++;
      else if (t.status === 'resolved' || t.status === 'closed') c.resolved++;
      else c.open++;
    }
    return c;
  }, [tickets]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return tickets.filter((t) => {
      if (statusFilter === 'open' && t.status !== 'open') return false;
      if (statusFilter === 'in_progress' && t.status !== 'in_progress') return false;
      if (statusFilter === 'resolved' && t.status !== 'resolved' && t.status !== 'closed')
        return false;
      if (q) {
        const hay = `${t.subject} ${t.category} ${t.body}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [tickets, statusFilter, search]);

  return (
    <>
      <div className="page-intro">
        <h1>Support</h1>
        <p>Submit a support ticket and track responses from our team.</p>
      </div>

      {!isInitialized ? (
        <LoadingSpinner text="Loading…" />
      ) : !isLoggedIn ? (
        <div className="card">
          <p className="muted">
            Please <Link to="/login">sign in</Link> to submit and view your support tickets.
          </p>
        </div>
      ) : (
        <div className="sup-grid">
          <form className="card sup-new" onSubmit={handleSubmit} noValidate>
            <div className="panel-head">
              <h3>New ticket</h3>
            </div>

            <label htmlFor="sup-subject">Subject</label>
            <input
              id="sup-subject"
              className="input"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              maxLength={MAX_SUBJECT}
              placeholder="Brief summary of the issue"
              required
            />

            <label className="sup-lbl" htmlFor="sup-category">
              Category
            </label>
            <select
              id="sup-category"
              className="select"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
            >
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c.charAt(0).toUpperCase() + c.slice(1)}
                </option>
              ))}
            </select>

            <label className="sup-lbl" htmlFor="sup-body">
              Description
            </label>
            <textarea
              id="sup-body"
              className="textarea sup-body"
              value={body}
              onChange={(e) => setBody(e.target.value)}
              maxLength={MAX_BODY}
              placeholder="Describe what happened, steps to reproduce, and any diagnostic metrics…"
              required
            />
            <div className="sup-count">
              {body.length} / {MAX_BODY}
            </div>

            {submitErr ? (
              <p className="validation-message" role="alert" aria-live="polite">
                {submitErr}
              </p>
            ) : null}
            {submitted ? (
              <p className="sup-ok" role="status" aria-live="polite">
                ✓ Ticket submitted.
              </p>
            ) : null}

            <button type="submit" className="btn btn-primary sup-submit" disabled={submitting}>
              {submitting ? 'Submitting…' : 'Submit ticket'}
            </button>
          </form>

          <div className="sup-list">
            <div className="sup-toolbar">
              <input
                type="search"
                className="input"
                aria-label="Search my tickets"
                placeholder="Search my tickets…"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>

            <div className="sup-chips" role="group" aria-label="Filter by status">
              {[
                ['all', 'All', counts.all],
                ['open', 'Open', counts.open],
                ['in_progress', 'In progress', counts.in_progress],
                ['resolved', 'Resolved', counts.resolved],
              ].map(([key, label, n]) => (
                <button
                  key={key}
                  type="button"
                  className={`sup-chip ${statusFilter === key ? 'on' : ''}`}
                  onClick={() => setStatusFilter(key)}
                >
                  {label} <span className="sup-n">{n}</span>
                </button>
              ))}
            </div>

            {loading ? (
              <LoadingSpinner text="Loading your tickets…" />
            ) : error ? (
              <ConnectionError message={error.message} onRetry={loadTickets} />
            ) : filtered.length === 0 ? (
              <div className="card">
                <p className="muted" style={{ margin: 0 }}>
                  {tickets.length === 0
                    ? "You haven't submitted any tickets yet."
                    : 'No tickets match your filter.'}
                </p>
              </div>
            ) : (
              filtered.map((t) => {
                const isOpen = openTicketId === t.id;
                return (
                  <div key={t.id} className={`sup-card ${isOpen ? 'open' : ''}`}>
                    <button
                      type="button"
                      className="sup-card-head"
                      onClick={() => setOpenTicketId(isOpen ? null : t.id)}
                      aria-expanded={isOpen}
                    >
                      <div className="sup-card-main">
                        <span className="sup-subject">{t.subject}</span>
                        <span className="muted sup-meta">
                          {t.category || 'general'} · {timeAgo(t.createdAt)}
                        </span>
                      </div>
                      <div className="sup-card-badges">
                        <span className={`badge ${ticketStatusClass(t.status)}`}>
                          {ticketStatusLabel(t.status)}
                        </span>
                        <span className="sup-caret" aria-hidden="true">
                          {isOpen ? '▲' : '▼'}
                        </span>
                      </div>
                    </button>
                    {isOpen ? (
                      <div className="sup-card-detail">
                        <TicketDetail
                          ticketId={t.id}
                          body={t.body}
                          status={t.status}
                          canRespond={t.status !== 'resolved' && t.status !== 'closed'}
                          asStaff={false}
                          onChanged={loadTickets}
                        />
                      </div>
                    ) : null}
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}
    </>
  );
}
