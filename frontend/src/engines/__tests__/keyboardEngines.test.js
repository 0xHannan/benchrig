import { describe, expect, it } from 'vitest';
import {
  analyzeKeyPollingRate,
  analyzeRollover,
  calculateWpm,
  detectChatter,
} from '../keyboardEngines.js';

describe('keyboardEngines', () => {
  describe('calculateWpm', () => {
    it('computes WPM, raw WPM, and accuracy', () => {
      const res = calculateWpm(250, 300, 60);
      expect(res.wpm).toBeCloseTo(50, 6);
      expect(res.rawWpm).toBeCloseTo(60, 6);
      expect(res.accuracyPercent).toBeCloseTo((250 * 100) / 300, 6);
      expect(res.correctChars).toBe(250);
      expect(res.totalChars).toBe(300);
    });

    it('handles zero or negative duration and zero chars', () => {
      expect(calculateWpm(0, 0, 0)).toEqual({
        wpm: 0,
        rawWpm: 0,
        accuracyPercent: 0,
        correctChars: 0,
        totalChars: 0,
      });
      expect(calculateWpm(50, 50, -10).wpm).toBe(0);
    });
  });

  describe('detectChatter', () => {
    it('detects bounces below the default 50ms threshold and records min interval', () => {
      const events = [
        { code: 'KeyA', isDown: true, timeStampMs: 0 },
        { code: 'KeyA', isDown: false, timeStampMs: 100 },
        { code: 'KeyA', isDown: true, timeStampMs: 130 }, // 30ms bounce
        { code: 'KeyA', isDown: false, timeStampMs: 200 },
        { code: 'KeyA', isDown: true, timeStampMs: 215 }, // 15ms bounce
      ];
      expect(detectChatter(events)).toEqual([
        { code: 'KeyA', bounceCount: 2, intervalMs: 15 },
      ]);
    });

    it('sorts out-of-order events and ignores normal intervals', () => {
      const events = [
        { code: 'KeyB', isDown: true, timeStampMs: 200 }, // 100ms after keyup
        { code: 'KeyB', isDown: false, timeStampMs: 100 },
        { code: 'KeyB', isDown: true, timeStampMs: 0 },
      ];
      expect(detectChatter(events)).toEqual([]);
      expect(detectChatter(events, 120)).toEqual([
        { code: 'KeyB', bounceCount: 1, intervalMs: 100 },
      ]);
    });
  });

  describe('analyzeRollover', () => {
    it('tracks max simultaneously held keys', () => {
      const events = [
        { code: 'KeyA', isDown: true, timeStampMs: 10 },
        { code: 'KeyS', isDown: true, timeStampMs: 20 },
        { code: 'KeyD', isDown: true, timeStampMs: 30 },
        { code: 'KeyS', isDown: false, timeStampMs: 40 },
        { code: 'KeyF', isDown: true, timeStampMs: 50 },
        { code: 'KeyG', isDown: true, timeStampMs: 55 },
        { code: 'KeyA', isDown: false, timeStampMs: 60 },
      ];
      expect(analyzeRollover(events)).toEqual({
        maxSimultaneousKeys: 4,
        ghostedKeys: [],
      });
    });

    it('handles empty event arrays', () => {
      expect(analyzeRollover([])).toEqual({
        maxSimultaneousKeys: 0,
        ghostedKeys: [],
      });
    });
  });

  describe('analyzeKeyPollingRate', () => {
    it('returns 0 Hz with fewer than 2 timestamps', () => {
      expect(analyzeKeyPollingRate([])).toEqual({ hz: 0, sampleWindow: 0 });
      expect(analyzeKeyPollingRate([100])).toEqual({ hz: 0, sampleWindow: 1 });
    });

    it('computes average Hz and ignores non-positive deltas', () => {
      const res = analyzeKeyPollingRate([0, 8, 8, 16, 24]);
      expect(res.hz).toBeCloseTo(125, 6);
      expect(res.sampleWindow).toBe(5);
    });
  });
});
