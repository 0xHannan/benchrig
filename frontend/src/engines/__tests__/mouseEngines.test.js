import { describe, expect, it } from 'vitest';
import {
  analyzeJitter,
  analyzePollingRate,
  calculateCps,
  estimateDpi,
} from '../mouseEngines.js';

describe('mouseEngines', () => {
  describe('calculateCps', () => {
    it('computes clicks per second for positive durations', () => {
      expect(calculateCps(25, 5)).toBe(5);
      expect(calculateCps(0, 5)).toBe(0);
    });

    it('returns 0 when duration is zero or negative', () => {
      expect(calculateCps(10, 0)).toBe(0);
      expect(calculateCps(10, -2)).toBe(0);
    });
  });

  describe('analyzePollingRate', () => {
    it('handles missing or insufficient timestamps', () => {
      expect(analyzePollingRate(null)).toEqual({
        hz: 0,
        maxHz: 0,
        sampleCount: 0,
        deviationHz: 0,
      });
      expect(analyzePollingRate([10])).toEqual({
        hz: 0,
        maxHz: 0,
        sampleCount: 1,
        deviationHz: 0,
      });
    });

    it('returns 0 Hz when all timestamps are identical', () => {
      expect(analyzePollingRate([5, 5, 5])).toEqual({
        hz: 0,
        maxHz: 0,
        sampleCount: 3,
        deviationHz: 0,
      });
    });

    it('computes exact Hz for uniform 1000 Hz samples', () => {
      const result = analyzePollingRate([0, 1, 2, 3, 4]);
      expect(result.hz).toBeCloseTo(1000, 6);
      expect(result.maxHz).toBeCloseTo(1000, 6);
      expect(result.deviationHz).toBeCloseTo(0, 6);
      expect(result.sampleCount).toBe(5);
    });

    it('computes deviation centered on mean(instHz) and peak Hz for mixed intervals', () => {
      // deltas: [1, 2, 1, 4] -> avgDelta = 2 -> harmonic hz = 500
      // instHz: [1000, 500, 1000, 250] -> meanInstHz = 687.5
      // sorted deltas: [1, 1, 2, 4] -> 3rd smallest is 2 -> maxHz = 500
      const instHz = [1000, 500, 1000, 250];
      const meanInstHz = 687.5;
      const expectedStdDev = Math.sqrt(
        instHz.reduce((sum, v) => sum + (v - meanInstHz) ** 2, 0) / instHz.length,
      );
      const result = analyzePollingRate([0, 1, 3, 4, 8]);
      expect(result.hz).toBeCloseTo(500, 6);
      expect(result.maxHz).toBeCloseTo(500, 6);
      expect(result.deviationHz).toBeCloseTo(expectedStdDev, 6);
      expect(result.sampleCount).toBe(5);
    });
  });

  describe('estimateDpi', () => {
    it('computes estimated DPI from pixels and physical inches', () => {
      expect(estimateDpi(1600, 2)).toEqual({
        distancePx: 1600,
        estimatedDpi: 800,
      });
    });

    it('returns 0 DPI for zero or negative distance', () => {
      expect(estimateDpi(1600, 0).estimatedDpi).toBe(0);
      expect(estimateDpi(1600, -1).estimatedDpi).toBe(0);
    });
  });

  describe('analyzeJitter', () => {
    it('returns 0 when fewer than 3 samples are provided', () => {
      expect(analyzeJitter([])).toBe(0);
      expect(
        analyzeJitter([
          { x: 0, y: 0 },
          { x: 5, y: 5 },
        ]),
      ).toBe(0);
    });

    it('returns 0 for uniform step sizes', () => {
      const samples = [
        { x: 0, y: 0 },
        { x: 3, y: 4 },
        { x: 6, y: 8 },
        { x: 9, y: 12 },
      ];
      expect(analyzeJitter(samples)).toBeCloseTo(0, 6);
    });

    it('returns 0 for collinear points even with uneven step sizes', () => {
      const samples = [
        { x: 0, y: 0 },
        { x: 1, y: 0 },
        { x: 6, y: 0 },
        { x: 7, y: 0 },
      ];
      expect(analyzeJitter(samples)).toBeCloseTo(0, 6);
    });

    it('computes RMS perpendicular distance from the net-displacement line', () => {
      const samples = [
        { x: 0, y: 0 },
        { x: 3, y: 3 },
        { x: 7, y: -4 },
        { x: 10, y: 0 },
      ];
      // Line is y = 0; interior perpendicular distances are 3 and 4 -> RMS = sqrt((9 + 16) / 2)
      expect(analyzeJitter(samples)).toBeCloseTo(Math.sqrt(12.5), 6);
    });

    it('reduces to RMS distance from start when start and end coincide', () => {
      const samples = [
        { x: 0, y: 0 },
        { x: 3, y: 4 },
        { x: 0, y: 0 },
      ];
      expect(analyzeJitter(samples)).toBeCloseTo(5, 6);
    });
  });
});
