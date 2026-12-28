import { describe, expect, it } from 'vitest';
import * as miscEngines from '../miscEngines.js';
import {
  calculateEchoLatency,
  calculateRefreshRate,
  computeStats,
  cpuMultiScore,
  cpuSingleScore,
  fromFrameDeltas,
  gpuScore,
  memoryScore,
} from '../miscEngines.js';

describe('miscEngines', () => {
  describe('computeStats', () => {
    it('returns N/A stats for empty or non-finite input', () => {
      expect(computeStats([])).toEqual({
        count: 0,
        mean: 0,
        median: 0,
        stddev: 0,
        cvPercent: 0,
        min: 0,
        max: 0,
        confidenceLabel: 'N/A',
      });
      expect(computeStats([NaN, Infinity, null, 'bad']).count).toBe(0);
    });

    it('labels a single sample as Single run', () => {
      const res = computeStats([42]);
      expect(res.count).toBe(1);
      expect(res.mean).toBe(42);
      expect(res.median).toBe(42);
      expect(res.stddev).toBe(0);
      expect(res.cvPercent).toBe(0);
      expect(res.confidenceLabel).toBe('Single run');
    });

    it('computes mean, even median, stddev, CV%, and High confidence', () => {
      const res = computeStats([100, 102, 98, 100]);
      expect(res.count).toBe(4);
      expect(res.mean).toBeCloseTo(100, 6);
      expect(res.median).toBeCloseTo(100, 6);
      expect(res.stddev).toBeCloseTo(Math.sqrt(2), 6);
      expect(res.cvPercent).toBeCloseTo(Math.sqrt(2), 6);
      expect(res.min).toBe(98);
      expect(res.max).toBe(102);
      expect(res.confidenceLabel).toBe('High');
    });

    it('computes odd median and Moderate / Low confidence labels', () => {
      const moderate = computeStats([90, 100, 110]);
      expect(moderate.median).toBe(100);
      expect(moderate.confidenceLabel).toBe('Moderate');

      const low = computeStats([50, 100, 150]);
      expect(low.median).toBe(100);
      expect(low.confidenceLabel).toBe('Low');
    });
  });

  describe('audio and monitor helpers', () => {
    it('clamps echo latency confidence to [0, 1]', () => {
      expect(calculateEchoLatency(24.5, 1.4)).toEqual({
        roundTripMs: 24.5,
        confidence: 1,
      });
      expect(calculateEchoLatency(12, -0.3)).toEqual({
        roundTripMs: 12,
        confidence: 0,
      });
      expect(calculateEchoLatency(18, 0.72)).toEqual({
        roundTripMs: 18,
        confidence: 0.72,
      });
    });

    it('calculates refresh rate delta and Hz from frame deltas', () => {
      expect(calculateRefreshRate(143.8, 144)).toEqual({
        measuredHz: 143.8,
        expectedHz: 144,
        deltaHz: expect.closeTo(-0.2, 6),
      });
      expect(fromFrameDeltas([])).toBe(0);
      expect(fromFrameDeltas([1000 / 60, 1000 / 60])).toBeCloseTo(60, 4);
      expect(fromFrameDeltas([1000 / 144, 1000 / 144])).toBeCloseTo(144, 4);
    });
  });

  describe('compute scores', () => {
    it('computes CPU single and multi BenchRig Index scores and removes cpuEstGeekbench', () => {
      expect(cpuSingleScore(7000)).toBeCloseTo(1000, 6);
      expect(cpuMultiScore(28000)).toBeCloseTo(4000, 6);
      expect('cpuEstGeekbench' in miscEngines).toBe(false);
    });

    it('applies GPU resolution calibration tiers for both webgl2 and webgpu engines', () => {
      // 1280x720 = 0.9216 MP -> calib 1.287
      const lowRes = gpuScore(60, 1280, 720, 0, 'webgl2');
      expect(lowRes).toBeCloseTo(((1280 * 720 * 1 * 60) / 1.25e6) * 1.287, 4);

      // 1920x1080 = 2.0736 MP -> calib 1.003
      const fhdWebgl = gpuScore(60, 1920, 1080, 2, 'webgl2');
      const fhdWebgpu = gpuScore(60, 1920, 1080, 2, 'webgpu');
      const expectedFhd = ((1920 * 1080 * 2 * 60) / 1.25e6) * 1.003;
      expect(fhdWebgl).toBeCloseTo(expectedFhd, 4);
      expect(fhdWebgpu).toBeCloseTo(expectedFhd, 4);
      expect(gpuScore(60, 1920, 1080, 2)).toBeCloseTo(expectedFhd, 4);

      // 2560x1440 = 3.6864 MP -> calib 0.940
      const qhd = gpuScore(60, 2560, 1440, 1, 'webgpu');
      expect(qhd).toBeCloseTo(((2560 * 1440 * 60) / 1.25e6) * 0.94, 4);

      // 3840x2160 = 8.2944 MP -> calib 0.901
      const uhd = gpuScore(60, 3840, 2160, 1, 'webgl2');
      expect(uhd).toBeCloseTo(((3840 * 2160 * 60) / 1.25e6) * 0.901, 4);
    });

    it('computes pure memory bandwidth score without peakMb capacity bonus', () => {
      expect(memoryScore(10, 20)).toBe(1500);
      expect(memoryScore(10, 20, 512)).toBe(1500);
      expect(memoryScore(-5, 10)).toBe(500);
    });
  });
});
