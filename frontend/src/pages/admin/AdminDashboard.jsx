import { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import api from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import MetricCard from '../../components/shared/MetricCard';
import LoadingSpinner from '../../components/shared/LoadingSpinner';
import ConnectionError from '../../components/shared/ConnectionError';
import { timeAgo } from '../../utils/timeAgo';
import './AdminDashboard.css';

export default function AdminDashboard() {
  const { user, isInitialized, isAdmin } = useAuth();
  const [stats, setStats] = useState({ tickets: 0, openTickets: 0, articles: 0, users: 0, logs: 0 });
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [roleBusyId, setRoleBusyId] = useState(null);

  const loadOverview = useCallback(async () => {
    if (!isAdmin) return;
    setLoading(true);
    setError(null);
    try {
      const [ticketsRes, articlesRes, usersRes, logsRes] = await Promise.all([
        api.get('/api/tickets'),
        api.get('/api/solutions?includeUnpublished=true'),
        api.get('/api/users'),
        api.get('/api/audit-logs?limit=1'),
      ]);
      const tList = Array.isArray(ticketsRes) ? ticketsRes : ticketsRes?.items || [];
      const aList = Array.isArray(articlesRes) ? articlesRes : articlesRes?.items || [];
      const uList = Array.isArray(usersRes) ? usersRes : usersRes?.items || [];

      setUsers(uList);
      setStats({
        tickets: tList.length,
        openTickets: tList.filter((t) => t.status === 'open' || t.status === 'in_progress').length,
        articles: aList.length,
        users: uList.length,
        logs: logsRes?.total ?? 0,
      });
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  }, [isAdmin]);

  useEffect(() => {
    if (isInitialized && isAdmin) {
      loadOverview();
    }
  }, [isInitialized, isAdmin, loadOverview]);

  const handleRoleChange = async (targetUserId, newRole) => {
    setRoleBusyId(targetUserId);
    try {
      await api.patch(`/api/users/${targetUserId}/role`, { role: newRole });
      setUsers((prev) =>
        prev.map((u) => (u.id === targetUserId ? { ...u, role: newRole } : u)),
      );
    } catch (err) {
      setError(err);
    } finally {
      setRoleBusyId(null);
    }
  };

  if (!isInitialized) return <LoadingSpinner text="Checking permissions…" />;
  if (!isAdmin) {
    return (
      <div className="card">
        <h2>Admin access required</h2>
        <p className="muted">You need administrator permissions to view this page.</p>
        <Link className="btn btn-primary" to="/">
          Back to Dashboard
        </Link>
      </div>
    );
  }

  return (
    <>
      <div className="page-intro">
        <h1>Admin Dashboard</h1>
        <p>Manage support tickets, knowledge base articles, users, and audit logs.</p>
      </div>

      {loading ? (
        <LoadingSpinner text="Loading admin overview…" />
      ) : error ? (
        <ConnectionError message={error.message} onRetry={loadOverview} />
      ) : (
        <>
          <div className="grid grid-4">
            <MetricCard label="Open Tickets" value={String(stats.openTickets)} sub={`${stats.tickets} total`} />
            <MetricCard label="KB Articles" value={String(stats.articles)} sub="Published & drafts" />
            <MetricCard label="Registered Users" value={String(stats.users)} sub="Active accounts" />
            <MetricCard label="Audit Events" value={String(stats.logs)} sub="Recorded actions" />
          </div>

          <div className="grid grid-3 adm-links">
            <Link className="tile" to="/admin/tickets">
              <span className="tile-icon svg-icon ico-support" aria-hidden="true" />
              <span className="tile-name">Support Queue</span>
              <span className="tile-desc">Triage tickets, change status, and post staff replies.</span>
              <span className="tile-go">Manage tickets →</span>
            </Link>
            <Link className="tile" to="/admin/solutions">
              <span className="tile-icon svg-icon ico-article" aria-hidden="true" />
              <span className="tile-name">Knowledge Base</span>
              <span className="tile-desc">Create, edit, publish, and remove solution articles.</span>
              <span className="tile-go">Manage articles →</span>
            </Link>
            <Link className="tile" to="/admin/audit-logs">
              <span className="tile-icon svg-icon ico-report" aria-hidden="true" />
              <span className="tile-name">Audit Trail</span>
              <span className="tile-desc">Inspect security &amp; mutation logs across the platform.</span>
              <span className="tile-go">View audit logs →</span>
            </Link>
          </div>

          <section className="adm-users card">
            <div className="panel-head">
              <h3>Users &amp; Roles</h3>
            </div>
            <div className="adm-table-wrap">
              <table className="adm-table">
                <thead>
                  <tr>
                    <th>Name</th>
                    <th>Email</th>
                    <th>Role</th>
                    <th>Joined</th>
                  </tr>
                </thead>
                <tbody>
                  {users.map((u) => (
                    <tr key={u.id}>
                      <td>{u.displayName}</td>
                      <td className="mono">{u.email}</td>
                      <td>
                        <select
                          className="select adm-role-select"
                          aria-label={`Role for ${u.email}`}
                          value={u.role}
                          disabled={roleBusyId === u.id || u.id === user?.id}
                          onChange={(e) => handleRoleChange(u.id, e.target.value)}
                        >
                          <option value="user">user</option>
                          <option value="admin">admin</option>
                        </select>
                      </td>
                      <td className="muted">{timeAgo(u.createdAt)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}
    </>
  );
}
