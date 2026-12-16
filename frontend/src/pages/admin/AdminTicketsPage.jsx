import { useState, useEffect, useCallback, useMemo } from 'react';
import { Link } from 'react-router-dom';
import api from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import TicketDetail, {
  ticketStatusClass,
  ticketStatusLabel,
} from '../../components/support/TicketDetail';
import LoadingSpinner from '../../components/shared/LoadingSpinner';
import ConnectionError from '../../components/shared/ConnectionError';
import { timeAgo } from '../../utils/timeAgo';
import './AdminTicketsPage.css';

export default function AdminTicketsPage() {
  const { isInitialized, isAdmin } = useAuth();

  const [tickets, setTickets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [statusFilter, setStatusFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [selectedId, setSelectedId] = useState(null);
  const [statusBusy, setStatusBusy] = useState(false);

  const loadTickets = useCallback(async () => {
    if (!isAdmin) return;
    setLoading(true);
    setError(null);
    try {
      const data = await api.get('/api/tickets');
      const list = Array.isArray(data) ? data : data?.items || [];
      setTickets(list);
      setSelectedId((prev) => prev || list[0]?.id || null);
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  }, [isAdmin]);

  useEffect(() => {
    if (isInitialized && isAdmin) {
      loadTickets();
    }
  }, [isInitialized, isAdmin, loadTickets]);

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
        const hay = `${t.subject} ${t.category} ${t.author?.email || ''} ${t.author?.displayName || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [tickets, statusFilter, search]);

  const selectedTicket = useMemo(
    () => tickets.find((t) => t.id === selectedId) || null,
    [tickets, selectedId],
  );

  const handleStatusChange = async (ticketId, newStatus) => {
    setStatusBusy(true);
    try {
      await api.patch(`/api/tickets/${ticketId}/status`, { status: newStatus });
      await loadTickets();
    } catch (err) {
      setError(err);
    } finally {
      setStatusBusy(false);
    }
  };

  if (!isInitialized) return <LoadingSpinner text="Checking permissions…" />;
  if (!isAdmin) {
    return (
      <div className="card">
        <h2>Admin access required</h2>
        <p className="muted">You need administrator permissions to manage tickets.</p>
        <Link className="btn btn-primary" to="/">
          Back to Dashboard
        </Link>
      </div>
    );
  }

  return (
    <>
      <div className="page-intro">
        <h1>Support Queue</h1>
        <p>Triage user tickets, update status, and post staff responses.</p>
      </div>

      {loading ? (
        <LoadingSpinner text="Loading support queue…" />
      ) : error ? (
        <ConnectionError message={error.message} onRetry={loadTickets} />
      ) : (
        <>
          <div className="atk-stats" role="group" aria-label="Ticket status summary">
            {[
              ['all', 'All', counts.all],
              ['open', 'Open', counts.open],
              ['in_progress', 'In progress', counts.in_progress],
              ['resolved', 'Resolved', counts.resolved],
            ].map(([key, label, n]) => (
              <button
                key={key}
                type="button"
                className={`atk-stat ${statusFilter === key ? 'on' : ''}`}
                onClick={() => setStatusFilter(key)}
              >
                <span className="atk-stat-n">{n}</span>
                <span className="atk-stat-l">{label}</span>
              </button>
            ))}
          </div>

          <div className="atk">
            <div className="atk-list">
              <div className="atk-toolbar">
                <input
                  type="search"
                  className="input"
                  aria-label="Search tickets"
                  placeholder="Search subject, category, or user…"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </div>

              {filtered.length === 0 ? (
                <div className="card">
                  <p className="muted" style={{ margin: 0 }}>
                    No tickets match your filter.
                  </p>
                </div>
              ) : (
                filtered.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    className={`atk-item ${selectedTicket?.id === t.id ? 'on' : ''}`}
                    onClick={() => setSelectedId(t.id)}
                  >
                    <div className="atk-item-top">
                      <span className="atk-subject">{t.subject}</span>
                      <span className={`badge ${ticketStatusClass(t.status)}`}>
                        {ticketStatusLabel(t.status)}
                      </span>
                    </div>
                    <div className="atk-item-meta muted">
                      <span>{t.author?.displayName || t.author?.email || 'User'}</span>
                      <span>·</span>
                      <span>{t.category}</span>
                      <span>·</span>
                      <span>{timeAgo(t.createdAt)}</span>
                    </div>
                  </button>
                ))
              )}
            </div>

            <div className="card atk-detail">
              {selectedTicket ? (
                <>
                  <div className="atk-detail-head">
                    <div>
                      <h3>{selectedTicket.subject}</h3>
                      <p className="muted atk-detail-sub">
                        From{' '}
                        <b>
                          {selectedTicket.author?.displayName ||
                            selectedTicket.author?.email ||
                            'User'}
                        </b>{' '}
                        · {selectedTicket.category} · {timeAgo(selectedTicket.createdAt)}
                      </p>
                    </div>
                    <span className={`badge ${ticketStatusClass(selectedTicket.status)}`}>
                      {ticketStatusLabel(selectedTicket.status)}
                    </span>
                  </div>

                  <div className="atk-controls">
                    <label>
                      Status
                      <select
                        className="select"
                        value={selectedTicket.status}
                        disabled={statusBusy}
                        onChange={(e) => handleStatusChange(selectedTicket.id, e.target.value)}
                      >
                        <option value="open">Open</option>
                        <option value="in_progress">In progress</option>
                        <option value="resolved">Resolved</option>
                        <option value="closed">Closed</option>
                      </select>
                    </label>
                  </div>

                  <TicketDetail
                    ticketId={selectedTicket.id}
                    body={selectedTicket.body}
                    status={selectedTicket.status}
                    canRespond
                    asStaff
                    onChanged={loadTickets}
                  />
                </>
              ) : (
                <div className="atk-empty">
                  <p className="muted">Select a ticket from the queue to inspect and reply.</p>
                </div>
              )}
            </div>
          </div>
        </>
      )}
    </>
  );
}
