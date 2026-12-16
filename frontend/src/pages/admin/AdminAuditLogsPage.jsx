import { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import api from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { useDebounce } from '../../hooks/useDebounce';
import LoadingSpinner from '../../components/shared/LoadingSpinner';
import ConnectionError from '../../components/shared/ConnectionError';
import './AdminAuditLogsPage.css';

export default function AdminAuditLogsPage() {
  const { isInitialized, isAdmin } = useAuth();

  const [items, setItems] = useState([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [actionFilter, setActionFilter] = useState('');
  const [entityFilter, setEntityFilter] = useState('');
  const debouncedAction = useDebounce(actionFilter, 250);

  const loadLogs = useCallback(async () => {
    if (!isAdmin) return;
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({ page: String(page), limit: '25' });
      if (debouncedAction.trim()) params.set('action', debouncedAction.trim());
      if (entityFilter) params.set('entityType', entityFilter);
      const res = await api.get(`/api/audit-logs?${params.toString()}`);
      setItems(res?.items || []);
      setTotal(res?.total ?? 0);
      setTotalPages(res?.totalPages ?? 1);
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  }, [isAdmin, page, debouncedAction, entityFilter]);

  useEffect(() => {
    if (isInitialized && isAdmin) {
      loadLogs();
    }
  }, [isInitialized, isAdmin, loadLogs]);

  if (!isInitialized) return <LoadingSpinner text="Checking permissions…" />;
  if (!isAdmin) {
    return (
      <div className="card">
        <h2>Admin access required</h2>
        <p className="muted">You need administrator permissions to view the audit trail.</p>
        <Link className="btn btn-primary" to="/">
          Back to Dashboard
        </Link>
      </div>
    );
  }

  return (
    <>
      <div className="page-intro">
        <h1>Audit Trail</h1>
        <p>Immutable log of authentication, moderation, and administrative actions.</p>
      </div>

      <div className="audit-toolbar">
        <input
          type="search"
          className="input"
          aria-label="Filter by action"
          placeholder="Filter by action (e.g. auth.login, ticket)…"
          value={actionFilter}
          onChange={(e) => {
            setActionFilter(e.target.value);
            setPage(1);
          }}
        />
        <select
          className="select"
          aria-label="Filter by entity type"
          value={entityFilter}
          onChange={(e) => {
            setEntityFilter(e.target.value);
            setPage(1);
          }}
        >
          <option value="">All entities</option>
          <option value="User">User</option>
          <option value="ForumPost">ForumPost</option>
          <option value="ForumComment">ForumComment</option>
          <option value="SupportTicket">SupportTicket</option>
          <option value="SolutionArticle">SolutionArticle</option>
          <option value="DiagnosticReport">DiagnosticReport</option>
        </select>
        <button type="button" className="btn btn-ghost" onClick={loadLogs}>
          Refresh
        </button>
      </div>

      {loading ? (
        <LoadingSpinner text="Loading audit logs…" />
      ) : error ? (
        <ConnectionError message={error.message} onRetry={loadLogs} />
      ) : items.length === 0 ? (
        <div className="card">
          <p className="muted" style={{ margin: 0 }}>
            No audit log entries match your filters.
          </p>
        </div>
      ) : (
        <div className="card">
          <div className="audit-table-wrap">
            <table className="audit-table">
              <thead>
                <tr>
                  <th>Time</th>
                  <th>Action</th>
                  <th>Actor</th>
                  <th>Entity</th>
                  <th>Metadata</th>
                  <th>IP</th>
                </tr>
              </thead>
              <tbody>
                {items.map((log) => (
                  <tr key={log.id}>
                    <td className="mono muted" style={{ whiteSpace: 'nowrap' }}>
                      {new Date(log.createdAt).toLocaleString()}
                    </td>
                    <td>
                      <span className="badge">{log.action}</span>
                    </td>
                    <td>
                      <div>{log.actorEmail || 'anonymous'}</div>
                      {log.actorRole ? (
                        <span className="muted" style={{ fontSize: '.74rem' }}>
                          {log.actorRole}
                        </span>
                      ) : null}
                    </td>
                    <td className="mono">
                      {log.entityType || '—'}
                      {log.entityId ? (
                        <div className="muted" style={{ fontSize: '.72rem' }}>
                          {log.entityId.slice(0, 8)}…
                        </div>
                      ) : null}
                    </td>
                    <td className="audit-meta">
                      {log.metadata ? JSON.stringify(log.metadata) : '—'}
                    </td>
                    <td className="mono muted">{log.ipAddress || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="audit-pager">
            <span className="muted" style={{ fontSize: '.82rem' }}>
              Page {page} of {totalPages} ({total} total events)
            </span>
            <div className="btn-row">
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                Previous
              </button>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              >
                Next
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
