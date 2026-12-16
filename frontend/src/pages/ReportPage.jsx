import { useState, useEffect, useCallback } from 'react';
import { useDiagnostics } from '../context/DiagnosticContext';
import { useAuth } from '../context/AuthContext';
import { api } from '../api/client';
import { buildReport, reportToMarkdown } from '../engines/reportBuilder';
import LoadingSpinner from '../components/shared/LoadingSpinner';
import './ReportPage.css';

function triggerDownload(filename, mimeType, content) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export default function ReportPage() {
  const { network, mouse, keyboard, monitor, compute, report, setReport } = useDiagnostics();
  const { user, isLoggedIn } = useAuth();

  const [savedReports, setSavedReports] = useState([]);
  const [loadingList, setLoadingList] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveTitle, setSaveTitle] = useState('');
  const [cloudMsg, setCloudMsg] = useState('');
  const [cloudErr, setCloudErr] = useState('');

  const fetchSaved = useCallback(async () => {
    if (!isLoggedIn) {
      setSavedReports([]);
      return;
    }
    setLoadingList(true);
    setCloudErr('');
    try {
      const data = await api.get('/api/reports');
      setSavedReports(Array.isArray(data) ? data : data?.items || []);
    } catch (err) {
      setCloudErr(err.message || 'Failed to load saved reports.');
    } finally {
      setLoadingList(false);
    }
  }, [isLoggedIn]);

  useEffect(() => {
    fetchSaved();
  }, [fetchSaved]);

  const compile = () => {
    const compiled = buildReport({
      ownerUid: user?.id || null,
      speed: network.latestSpeedTest,
      stability: network.stabilityResult,
      click: mouse.click,
      mousePolling: mouse.polling,
      typing: keyboard.typing,
      refreshRate: monitor.refreshRate,
      benchmarks:
        compute.cpu || compute.gpu || compute.memory
          ? { cpu: compute.cpu, gpu: compute.gpu, memory: compute.memory }
          : null,
    });
    setReport(compiled);
    setCloudMsg('');
    setCloudErr('');
  };

  const downloadMarkdown = () => {
    if (!report) return;
    triggerDownload('benchrig-report.md', 'text/markdown', reportToMarkdown(report));
  };

  const downloadJson = () => {
    if (!report) return;
    triggerDownload('benchrig-report.json', 'application/json', JSON.stringify(report, null, 2));
  };

  const printPdf = () => {
    window.print();
  };

  const saveToCloud = async (e) => {
    e.preventDefault();
    if (!report || !isLoggedIn) return;
    setSaving(true);
    setCloudMsg('');
    setCloudErr('');
    try {
      const title =
        saveTitle.trim() || `BenchRig Report — ${new Date().toLocaleDateString()}`;
      await api.post('/api/reports', {
        title,
        summary: report.summary,
        payloadJson: report,
      });
      setSaveTitle('');
      setCloudMsg('Report saved to your account.');
      await fetchSaved();
    } catch (err) {
      setCloudErr(err.message || 'Failed to save report.');
    } finally {
      setSaving(false);
    }
  };

  const loadSaved = (item) => {
    const payload = item.payloadJson || item.payload;
    if (payload) {
      setReport(typeof payload === 'string' ? JSON.parse(payload) : payload);
      setCloudMsg(`Loaded "${item.title}".`);
    }
  };

  const deleteSaved = async (id) => {
    setCloudErr('');
    try {
      await api.delete(`/api/reports/${id}`);
      setSavedReports((prev) => prev.filter((r) => r.id !== id));
    } catch (err) {
      setCloudErr(err.message || 'Failed to delete report.');
    }
  };

  return (
    <>
      <div className="page-intro">
        <h1>Diagnostic Report</h1>
        <p>
          Compile the results of every diagnostic you&apos;ve run this session into a single summary you can export or save to your account.
        </p>
      </div>

      <div className="report-actions">
        <button type="button" className="btn btn-primary" onClick={compile}>
          Compile report
        </button>
        {report && (
          <>
            <button type="button" className="btn" onClick={downloadMarkdown}>
              Export Markdown
            </button>
            <button type="button" className="btn" onClick={downloadJson}>
              Export JSON
            </button>
            <button type="button" className="btn btn-ghost" onClick={printPdf}>
              Print / Save PDF
            </button>
          </>
        )}
      </div>

      {report ? (
        <div className="card fade-in">
          <p className="muted">{report.summary}</p>
          {!report.sections || report.sections.length === 0 ? (
            <p>No diagnostics recorded yet. Run a few tests, then compile again.</p>
          ) : (
            <div className="page-grid">
              {report.sections.map((section) => (
                <div key={section.title} className="report-section">
                  <h3>{section.title}</h3>
                  <dl className="kvs">
                    {Object.entries(section.metrics || {}).map(([k, v]) => (
                      <div key={k} style={{ display: 'contents' }}>
                        <dt>{k}</dt>
                        <dd>{v}</dd>
                      </div>
                    ))}
                  </dl>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : (
        <div className="card">
          <p className="muted">
            Press &quot;Compile report&quot; to gather your latest results.
          </p>
        </div>
      )}

      <div className="card report-cloud-card" style={{ marginTop: '1.2rem' }}>
        <div className="panel-head">
          <h3>Saved Cloud Reports</h3>
        </div>

        {!isLoggedIn ? (
          <p className="muted">Sign in to save, load, and manage diagnostic reports in the cloud.</p>
        ) : (
          <>
            {report && (
              <form
                onSubmit={saveToCloud}
                className="test-toolbar"
                style={{ marginBottom: '1rem' }}
              >
                <input
                  className="input"
                  style={{ flex: '1 1 220px' }}
                  placeholder="Report title (optional)"
                  value={saveTitle}
                  onChange={(e) => setSaveTitle(e.target.value)}
                />
                <button type="submit" className="btn btn-primary" disabled={saving}>
                  {saving ? 'Saving…' : 'Save to Cloud'}
                </button>
              </form>
            )}

            {cloudMsg && <p className="badge badge-ok">{cloudMsg}</p>}
            {cloudErr && <p className="validation-message">{cloudErr}</p>}

            {loadingList ? (
              <LoadingSpinner text="Loading saved reports…" />
            ) : savedReports.length === 0 ? (
              <p className="muted">No saved reports yet.</p>
            ) : (
              <div className="report-saved-list">
                {savedReports.map((item) => (
                  <div key={item.id} className="report-saved-item">
                    <div className="report-saved-meta">
                      <span className="report-saved-title">{item.title}</span>
                      <span className="report-saved-sub">
                        {item.summary} ·{' '}
                        {item.createdAt ? new Date(item.createdAt).toLocaleString() : ''}
                      </span>
                    </div>
                    <div className="test-toolbar">
                      <button
                        type="button"
                        className="btn btn-ghost"
                        onClick={() => loadSaved(item)}
                      >
                        Load
                      </button>
                      <button
                        type="button"
                        className="btn btn-ghost"
                        onClick={() => deleteSaved(item.id)}
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </>
        )}
      </div>
    </>
  );
}
