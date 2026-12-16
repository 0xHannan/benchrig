/**
 * Compiles individual diagnostic results into a master DiagnosticReport.
 */
export function buildReport({
  ownerUid = null,
  speed = null,
  stability = null,
  click = null,
  mousePolling = null,
  typing = null,
  refreshRate = null,
  benchmarks = null,
} = {}) {
  const sections = [];

  if (speed || stability) {
    const metrics = {};
    if (speed) {
      metrics['Download'] = `${(speed.downloadMbps ?? 0).toFixed(1)} Mbps`;
      metrics['Upload'] = `${(speed.uploadMbps ?? 0).toFixed(1)} Mbps`;
      metrics['Server'] = speed.serverLabel || 'Default';
    }
    if (stability) {
      metrics['Packet Loss'] = `${(stability.packetLossPercent ?? 0).toFixed(1)}%`;
    }
    sections.push({ kind: 'Network', title: 'Network', metrics });
  }

  if (click || mousePolling) {
    const metrics = {};
    if (click) metrics['CPS'] = (click.cps ?? 0).toFixed(1);
    if (mousePolling) metrics['Polling Rate'] = `${(mousePolling.hz ?? 0).toFixed(0)} Hz`;
    sections.push({ kind: 'Mouse', title: 'Mouse', metrics });
  }

  if (typing) {
    sections.push({
      kind: 'Keyboard',
      title: 'Keyboard',
      metrics: {
        WPM: (typing.wpm ?? 0).toFixed(0),
        Accuracy: `${(typing.accuracyPercent ?? 0).toFixed(1)}%`,
      },
    });
  }

  if (refreshRate) {
    sections.push({
      kind: 'Monitor',
      title: 'Monitor',
      metrics: {
        'Refresh Rate': `${(refreshRate.measuredHz ?? 0).toFixed(1)} Hz`,
      },
    });
  }

  if (benchmarks) {
    sections.push({
      kind: 'Compute',
      title: 'Compute',
      metrics: {
        'CPU Score': (benchmarks.cpu?.score ?? 0).toFixed(0),
        'GPU Score': (benchmarks.gpu?.score ?? 0).toFixed(0),
      },
    });
  }

  const summary =
    sections.length === 0
      ? 'No diagnostics have been run yet.'
      : `Compiled ${sections.length} diagnostic section(s): ${sections.map((s) => s.title).join(', ')}.`;

  return {
    ownerUid,
    generatedAt: new Date().toISOString(),
    speed,
    stability,
    click,
    mousePolling,
    typing,
    refreshRate,
    benchmarks,
    sections,
    summary,
  };
}

export function reportToMarkdown(report) {
  const lines = [
    '# BenchRig Diagnostic Report',
    '',
    `_Generated: ${report.generatedAt}_`,
    '',
    report.summary,
    '',
  ];
  for (const section of report.sections || []) {
    lines.push(`## ${section.title}`, '', '| Metric | Value |', '|---|---|');
    for (const [k, v] of Object.entries(section.metrics || {})) {
      lines.push(`| ${k} | ${v} |`);
    }
    lines.push('');
  }
  return lines.join('\n');
}
