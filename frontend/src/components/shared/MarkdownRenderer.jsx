import { useMemo } from 'react';
import './shared.css';

function escapeHtml(str) {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function renderMarkdown(md) {
  if (!md || !md.trim()) return '';
  let encoded = escapeHtml(md).replace(/\r\n/g, '\n');

  // Code fences
  encoded = encoded.replace(/```([\s\S]*?)```/g, (_, code) => {
    return `<pre><code>${code.replace(/^\n+|\n+$/g, '')}</code></pre>`;
  });
  // Headings
  encoded = encoded.replace(/^### (.+)$/gm, '<h4>$1</h4>');
  encoded = encoded.replace(/^## (.+)$/gm, '<h3>$1</h3>');
  encoded = encoded.replace(/^# (.+)$/gm, '<h2>$1</h2>');
  // Bold / italic / inline code
  encoded = encoded.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
  encoded = encoded.replace(/\*(.+?)\*/g, '<em>$1</em>');
  encoded = encoded.replace(/`(.+?)`/g, '<code>$1</code>');
  // Links [text](url) - only http(s)
  encoded = encoded.replace(
    /\[(.+?)\]\((https?:\/\/[^\s)]+)\)/g,
    '<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>',
  );

  const blocks = encoded.split('\n\n').filter((b) => b.trim().length > 0);
  return blocks
    .map((b) => {
      const trimmed = b.trim();
      if (trimmed.startsWith('<h') || trimmed.startsWith('<pre')) return trimmed;
      return `<p>${trimmed.replace(/\n/g, '<br/>')}</p>`;
    })
    .join('');
}

export default function MarkdownRenderer({ content = '' }) {
  const html = useMemo(() => renderMarkdown(content), [content]);
  return <div className="markdown" dangerouslySetInnerHTML={{ __html: html }} />;
}
