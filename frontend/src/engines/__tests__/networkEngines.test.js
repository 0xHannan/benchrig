import { describe, expect, it } from 'vitest';
import {
  aggregateStressMbps,
  calculateJitterStdDev,
  calculateMbps,
  calculatePacketLoss,
  calculateRunningJitter,
} from '../networkEngines.js';

describe('networkEngines', () => {
  describe('calculateMbps', () => {
    it('converts bytes and milliseconds to Mbps accurately', () => {
      expect(calculateMbps(1_000_000, 8000)).toBeCloseTo(1, 6);
      expect(calculateMbps(12_500_000, 1000)).toBeCloseTo(100, 6);
    });

    it('returns 0 for zero or negative elapsed time', () => {
      expect(calculateMbps(1000, 0)).toBe(0);
      expect(calculateMbps(1000, -50)).toBe(0);
    });
  });

  describe('calculateRunningJitter', () => {
    it('computes RFC 3550-style mean absolute consecutive difference', () => {
      expect(calculateRunningJitter([10, 14, 12, 20])).toBeCloseTo((4 + 2 + 8) / 3, 6);
      expect(calculateRunningJitter([15, 15, 15])).toBe(0);
    });

    it('returns 0 when fewer than 2 samples are provided', () => {
      expect(calculateRunningJitter([])).toBe(0);
      expect(calculateRunningJitter([12])).toBe(0);
      expect(calculateRunningJitter(null)).toBe(0);
    });
  });

  describe('calculateJitterStdDev', () => {
    it('computes population standard deviation of ping samples', () => {
      expect(calculateJitterStdDev([10, 10, 10])).toBe(0);
      expect(calculateJitterStdDev([10, 20, 30])).toBeCloseTo(Math.sqrt(200 / 3), 6);
    });

    it('returns 0 when fewer than 2 samples are provided', () => {
      expect(calculateJitterStdDev([10])).toBe(0);
    });
  });

  describe('calculatePacketLoss', () => {
    it('computes packet loss percentage correctly', () => {
      expect(calculatePacketLoss(100, 100)).toBe(0);
      expect(calculatePacketLoss(100, 95)).toBe(5);
      expect(calculatePacketLoss(50, 0)).toBe(100);
    });

    it('clamps over-received packets to 0% and handles sent <= 0', () => {
      expect(calculatePacketLoss(10, 12)).toBe(0);
      expect(calculatePacketLoss(0, 0)).toBe(0);
      expect(calculatePacketLoss(-5, 0)).toBe(0);
    });
  });

  describe('aggregateStressMbps', () => {
    it('computes concurrent throughput and guards zero duration', () => {
      expect(aggregateStressMbps(25_000_000, 2000)).toBeCloseTo(100, 6);
      expect(aggregateStressMbps(1000, 0)).toBe(0);
    });
  });
});
