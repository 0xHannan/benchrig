const KIND_CLASS = {
  ok: 'badge-ok',
  warn: 'badge-warn',
  bad: 'badge-bad',
  neutral: '',
};

export default function StatusBadge({ text = '', kind = 'neutral' }) {
  const cls = KIND_CLASS[kind] || '';
  return <span className={`badge ${cls}`}>{text}</span>;
}
