import { describe, expect, it } from 'vitest';
import { computeStickMetrics } from '../gamepad.js';

describe('computeStickMetrics (72-bin circularity)', () => {
  it('returns zeroed metrics for empty samples', () => {
    expect(computeStickMetrics([])).toEqual({
      offsetX: 0,
      offsetY: 0,
      offsetMagnitude: 0,
      jitterRadius: 0,
      circularityPct: 0,
      avgErrorPct: 0,
      underReachPct: 0,
      overshootPct: 0,
      activeBins: 0,
      avgRadius: 0,
      maxRadius: 0,
      insideDeadzone: true,
    });
  });

  it('reports 100% circularity with 0% error for an ideal unit circle across 72 bins', () => {
    const samples = Array.from({ length: 72 }, (_, i) => {
      const angle = ((i + 0.5) / 72) * Math.PI * 2;
      return { x: Math.cos(angle), y: Math.sin(angle) };
    });
    const res = computeStickMetrics(samples);
    expect(res.activeBins).toBe(72);
    expect(res.circularityPct).toBeCloseTo(100, 6);
    expect(res.avgErrorPct).toBeCloseTo(0, 6);
    expect(res.underReachPct).toBeCloseTo(0, 6);
    expect(res.overshootPct).toBeCloseTo(0, 6);
  });

  it('separates under-reach and overshoot across active bins', () => {
    // 36 bins at r = 0.8 (under-reach 0.2), 36 bins at r = 1.1 (overshoot 0.1)
    const samples = Array.from({ length: 72 }, (_, i) => {
      const angle = ((i + 0.5) / 72) * Math.PI * 2;
      const r = i < 36 ? 0.8 : 1.1;
      return { x: r * Math.cos(angle), y: r * Math.sin(angle) };
    });
    const res = computeStickMetrics(samples);
    expect(res.activeBins).toBe(72);
    expect(res.underReachPct).toBeCloseTo(10, 5); // (36 * 0.2 / 72) * 100
    expect(res.overshootPct).toBeCloseTo(5, 5); // (36 * 0.1 / 72) * 100
    expect(res.avgErrorPct).toBeCloseTo(15, 5);
    expect(res.circularityPct).toBeCloseTo(85, 5);
  });

  it('keeps circularityPct at 0 when fewer than 18 bins are active', () => {
    const samples = Array.from({ length: 10 }, (_, i) => {
      const angle = ((i + 0.5) / 72) * Math.PI * 2;
      return { x: Math.cos(angle), y: Math.sin(angle) };
    });
    const res = computeStickMetrics(samples);
    expect(res.activeBins).toBe(10);
    expect(res.circularityPct).toBe(0);
  });

  it('ignores idle samples inside r <= 0.35 for circularity bins while computing drift', () => {
    const samples = [
      { x: 0.02, y: 0.01 },
      { x: 0.04, y: 0.01 },
    ];
    const res = computeStickMetrics(samples, 0.1);
    expect(res.activeBins).toBe(0);
    expect(res.insideDeadzone).toBe(true);
    expect(res.offsetMagnitude).toBeCloseTo(Math.hypot(0.03, 0.01), 6);
  });
});
