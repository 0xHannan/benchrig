import './CapabilityBadge.css';

const KIND_META = {
  exact: {
    label: 'Exact',
    title: 'Measured directly via standard Web APIs.',
  },
  visual: {
    label: 'Visual',
    title: 'Visual/manual inspection test; no hardware sensor readout.',
  },
  heuristic: {
    label: 'Heuristic',
    title: 'Estimated or inferred client-side from timing or browser signals.',
  },
  sandboxed: {
    label: 'Sandboxed',
    title: 'Runs inside the browser sandbox, not raw OS/hardware access.',
  },
  chromium: {
    label: 'Chromium-only',
    title: 'Requires a Chromium-based browser (Chrome, Edge, Brave, Opera).',
  },
  permission: {
    label: 'Permission-gated',
    title: 'Requires an explicit user gesture or browser permission prompt.',
  },
};

export default function CapabilityBadge({ kind = 'exact', label, title }) {
  const safeKind = KIND_META[kind] ? kind : 'heuristic';
  const meta = KIND_META[safeKind];
  const text = label || meta.label;
  const tooltip = title || meta.title;

  return (
    <span
      className={`cap-badge cap-badge--${safeKind}`}
      title={tooltip}
      aria-label={`${text}: ${tooltip}`}
    >
      {text}
    </span>
  );
}
