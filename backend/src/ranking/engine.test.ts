import { describe, expect, it } from 'vitest';
import {
  cosineSimilarity,
  hoursSince,
  overallScore,
  recencyScore,
  relationshipScore,
  semanticScore,
} from './engine.js';
import { RANKING } from '../config/ranking.config.js';

describe('ranking engine (pure math)', () => {
  describe('relationshipScore', () => {
    it('is 0 for no interactions', () => {
      expect(relationshipScore(0)).toBe(0);
    });
    it('saturates toward 1 and is monotonic increasing', () => {
      const a = relationshipScore(4);
      const b = relationshipScore(20);
      expect(a).toBeGreaterThan(0);
      expect(b).toBeGreaterThan(a);
      expect(b).toBeLessThan(1);
    });
    it('matches the closed form 1 - e^(-raw/k)', () => {
      const raw = 8;
      const expected = 1 - Math.exp(-raw / RANKING.relationshipSaturation);
      expect(relationshipScore(raw)).toBeCloseTo(expected, 10);
    });
  });

  describe('recencyScore', () => {
    it('is 1 at age 0', () => {
      expect(recencyScore(0)).toBe(1);
    });
    it('halves at one half-life', () => {
      expect(recencyScore(RANKING.recencyHalfLifeHours)).toBeCloseTo(0.5, 10);
    });
    it('quarters at two half-lives', () => {
      expect(recencyScore(RANKING.recencyHalfLifeHours * 2)).toBeCloseTo(0.25, 10);
    });
  });

  describe('semanticScore', () => {
    it('maps cosine [-1,1] to [0,1]', () => {
      expect(semanticScore(-1)).toBe(0);
      expect(semanticScore(0)).toBe(0.5);
      expect(semanticScore(1)).toBe(1);
    });
  });

  describe('cosineSimilarity', () => {
    it('is 1 for identical direction, 0 for orthogonal', () => {
      expect(cosineSimilarity([1, 0], [2, 0])).toBeCloseTo(1, 10);
      expect(cosineSimilarity([1, 0], [0, 1])).toBeCloseTo(0, 10);
    });
    it('handles zero vectors without NaN', () => {
      expect(cosineSimilarity([0, 0], [1, 1])).toBe(0);
    });
  });

  describe('overallScore', () => {
    it('is the weighted sum of the four signals', () => {
      const b = { authenticity: 1, relationship: 1, semantic: 1, recency: 1 };
      const w = RANKING.weights;
      expect(overallScore(b)).toBeCloseTo(
        w.authenticity + w.relationship + w.semantic + w.recency,
        10,
      );
    });
    it('ranks a fresh, close, on-topic, authentic post above a stale unrelated one', () => {
      const good = overallScore({ authenticity: 0.9, relationship: 0.9, semantic: 0.9, recency: 0.95 });
      const bad = overallScore({ authenticity: 0.2, relationship: 0, semantic: 0.3, recency: 0.05 });
      expect(good).toBeGreaterThan(bad);
    });
  });

  describe('hoursSince', () => {
    it('computes elapsed hours', () => {
      const now = new Date('2026-07-13T12:00:00Z');
      const then = new Date('2026-07-13T06:00:00Z');
      expect(hoursSince(then, now)).toBeCloseTo(6, 10);
    });
  });
});
