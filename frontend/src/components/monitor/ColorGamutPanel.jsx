import { useEffect, useMemo, useRef } from 'react';
import { detectColorCapabilities } from '../../hardware/monitor';
import CapabilityBadge from '../shared/CapabilityBadge';
import MetricCard from '../shared/MetricCard';

function drawSwatches(canvas, useP3) {
  if (!canvas) return;
  const ctx =
    canvas.getContext('2d', useP3 ? { colorSpace: 'display-p3' } : undefined) ||
    canvas.getContext('2d');
  if (!ctx) return;

  const w = canvas.width;
  const h = canvas.height;
  ctx.clearRect(0, 0, w, h);

  const bands = useP3
    ? [
        { label: 'P3 Red', css: 'color(display-p3 1 0 0)' },
        { label: 'P3 Green', css: 'color(display-p3 0 1 0)' },
        { label: 'P3 Blue', css: 'color(display-p3 0 0 1)' },
      ]
    : [
        { label: 'sRGB Red', css: '#ff0000' },
        { label: 'sRGB Green', css: '#00ff00' },
        { label: 'sRGB Blue', css: '#0000ff' },
      ];

  const bandW = w / bands.length;
  bands.forEach((b, idx) => {
    ctx.fillStyle = b.css;
    ctx.fillRect(idx * bandW, 0, bandW, h * 0.72);
  });

  // Smooth red gradient bar comparing saturation headroom
  const grad = ctx.createLinearGradient(0, 0, w, 0);
  if (useP3) {
    grad.addColorStop(0, 'color(display-p3 0.25 0 0)');
    grad.addColorStop(0.5, 'color(display-p3 0.85 0.08 0.08)');
    grad.addColorStop(1, 'color(display-p3 1 0 0)');
  } else {
    grad.addColorStop(0, '#400000');
    grad.addColorStop(0.5, '#d91414');
    grad.addColorStop(1, '#ff0000');
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, h * 0.72, w, h * 0.28);
}

export default function ColorGamutPanel({ onDetected }) {
  const caps = useMemo(() => detectColorCapabilities(), []);
  const srgbRef = useRef(null);
  const p3Ref = useRef(null);

  useEffect(() => {
    drawSwatches(srgbRef.current, false);
    drawSwatches(p3Ref.current, true);
  }, []);

  useEffect(() => {
    onDetected?.(caps);
  }, [caps, onDetected]);

  return (
    <div className="mon-subpanel">
      <div className="mon-badge-row">
        <CapabilityBadge
          kind="exact"
          label="CSS Media Queries"
          title="Reports colour-gamut, dynamic-range, and screen.colorDepth claimed by the browser/OS."
        />
        <CapabilityBadge
          kind="visual"
          label="Visual P3 vs sRGB"
          title="No colorimeter is attached; visually comparing P3 vs sRGB requires a wide-gamut display."
        />
      </div>

      <div className="result-grid">
        <MetricCard label="Reported gamut" value={caps.gamutSummary} />
        <MetricCard label="sRGB" value={caps.srgb ? 'Yes' : 'No'} />
        <MetricCard label="Display P3" value={caps.p3 ? 'Yes' : 'No'} />
        <MetricCard label="Rec.2020" value={caps.rec2020 ? 'Yes' : 'No'} />
        <MetricCard
          label="HDR (dynamic-range)"
          value={caps.hdrHigh ? 'High' : 'Standard'}
        />
        <MetricCard
          label="Color depth"
          value={caps.colorDepth > 0 ? String(caps.colorDepth) : 'N/A'}
          unit={caps.colorDepth > 0 ? 'bit' : ''}
          sub={caps.pixelDepth > 0 ? `Pixel depth: ${caps.pixelDepth}-bit` : undefined}
        />
      </div>

      <div className="mon-gamut-compare">
        <div className="mon-gamut-box">
          <div className="mon-gamut-label">
            <span>sRGB Canvas</span>
            <span className="muted mono">#ff0000 · #00ff00 · #0000ff</span>
          </div>
          <canvas ref={srgbRef} width={360} height={110} className="mon-gamut-canvas" />
        </div>

        <div className="mon-gamut-box">
          <div className="mon-gamut-label">
            <span>Display P3 Canvas</span>
            <span className="muted mono">
              {caps.canvasP3 ? 'display-p3 context active' : 'display-p3 fallback'}
            </span>
          </div>
          <canvas ref={p3Ref} width={360} height={110} className="mon-gamut-canvas" />
        </div>
      </div>

      <p className="muted mon-note">
        On a wide-gamut Display P3 panel, the bottom canvas appears noticeably richer and more saturated than sRGB. On an sRGB-only monitor or non-color-managed output, both boxes look identical. Browsers cannot measure calibrated Delta-E or exact gamut coverage percentages without a hardware colorimeter.
      </p>
    </div>
  );
}
