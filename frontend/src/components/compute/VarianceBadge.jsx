import './ComputePanels.css';

function confidenceClass(label) {
  if (label === 'High') return 'badge-ok';
  if (label === 'Moderate' || label === 'Single run') return 'badge-warn';
  return 'badge-bad';
}

export default function VarianceBadge({ stats, unit = '', label = 'Confidence' }) {
  if (!stats || stats.count === 0) return null;

  return (
    <div className="variance-strip" aria-label={`${label}: ${stats.confidenceLabel}`}>
      <span className={`badge ${confidenceClass(stats.confidenceLabel)}`}>
        {label}: {stats.confidenceLabel}
      </span>
      <span className="variance-meta mono">
        CV {stats.cvPercent.toFixed(1)}%
      </span>
      <span className="variance-meta mono">
        μ {stats.mean.toFixed(1)}{unit ? ` ${unit}` : ''}
      </span>
      <span className="variance-meta mono">
        med {stats.median.toFixed(1)}{unit ? ` ${unit}` : ''}
      </span>
      <span className="variance-meta mono">
        σ {stats.stddev.toFixed(1)}{unit ? ` ${unit}` : ''}
      </span>
      <span className="variance-meta muted">
        (n={stats.count})
      </span>
    </div>
  );
}
