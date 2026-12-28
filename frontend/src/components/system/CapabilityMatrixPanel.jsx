import { useState } from 'react';
import { detectWebCapabilities } from '../../hardware/system';
import CapabilityBadge from '../shared/CapabilityBadge';
import './system.css';

export default function CapabilityMatrixPanel() {
  const [matrix, setMatrix] = useState(() => detectWebCapabilities());

  const handleRefresh = () => {
    setMatrix(detectWebCapabilities());
  };

  return (
    <div className="card">
      <div
        className="panel-head"
        style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', flexWrap: 'wrap' }}
      >
        <h3>Browser Capability Matrix</h3>
        <CapabilityBadge
          kind="exact"
          label={`${matrix.supportedCount} / ${matrix.totalCount} Supported`}
          title="Live feature detection for standard and hardware-adjacent Web APIs."
        />
      </div>

      <p className="muted" style={{ fontSize: '0.86rem', lineHeight: 1.5 }}>
        Live detection across {matrix.totalCount} Web APIs used by BenchRig diagnostics. Secure
        context (HTTPS / localhost):{' '}
        <b>{matrix.secureContext ? 'Yes' : 'No (some APIs blocked)'}</b>.
      </p>

      <div className="sys-controls">
        <button type="button" className="btn btn-primary" onClick={handleRefresh}>
          Re-scan APIs
        </button>
      </div>

      <table className="sys-table">
        <thead>
          <tr>
            <th>API</th>
            <th>Category</th>
            <th>Status</th>
            <th>Details</th>
          </tr>
        </thead>
        <tbody>
          {matrix.items.map((item) => (
            <tr key={item.id}>
              <td>
                <b>{item.name}</b>
              </td>
              <td className="muted">{item.category}</td>
              <td>
                <CapabilityBadge
                  kind={item.supported ? 'exact' : 'heuristic'}
                  label={item.supported ? 'Supported' : 'Unavailable'}
                  title={item.note}
                />
              </td>
              <td>
                <span className="mono" style={{ fontSize: '0.78rem' }}>
                  {item.detail}
                </span>
                <div className="muted" style={{ fontSize: '0.74rem' }}>
                  {item.note}
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
