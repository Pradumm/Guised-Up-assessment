import { RANKING, type RankingConfig } from '../config/ranking.config.js';

/**
 * Pure feed-ranking math (TSD §9). No I/O — every function takes plain data and
 * returns numbers, so the whole engine is unit-testable without a database.
 */

export interface ScoreBreakdown {
  authenticity: number;
  relationship: number;
  semantic: number;
  recency: number;
}

/** Relationship depth: saturating curve over weighted interactions (§9.2). */
export function relationshipScore(rawWeightedInteractions: number, cfg: RankingConfig = RANKING): number {
  if (rawWeightedInteractions <= 0) return 0;
  return 1 - Math.exp(-rawWeightedInteractions / cfg.relationshipSaturation);
}

/** Semantic similarity: cosine in [-1,1] mapped to [0,1] (§9.3). */
export function semanticScore(cosine: number): number {
  return (cosine + 1) / 2;
}

/** Recency: exponential half-life decay in [0,1] (§9.4). */
export function recencyScore(ageHours: number, cfg: RankingConfig = RANKING): number {
  if (ageHours <= 0) return 1;
  return Math.pow(0.5, ageHours / cfg.recencyHalfLifeHours);
}

/** Weighted combination of the four signals (§9.5). */
export function overallScore(b: ScoreBreakdown, cfg: RankingConfig = RANKING): number {
  const w = cfg.weights;
  return (
    w.authenticity * b.authenticity +
    w.relationship * b.relationship +
    w.semantic * b.semantic +
    w.recency * b.recency
  );
}

/** Cosine similarity between two equal-length vectors. */
export function cosineSimilarity(a: number[], b: number[]): number {
  let dot = 0;
  let na = 0;
  let nb = 0;
  const n = Math.min(a.length, b.length);
  for (let i = 0; i < n; i++) {
    dot += a[i]! * b[i]!;
    na += a[i]! * a[i]!;
    nb += b[i]! * b[i]!;
  }
  const denom = Math.sqrt(na) * Math.sqrt(nb);
  return denom === 0 ? 0 : dot / denom;
}

export const hoursSince = (date: Date, now: Date = new Date()): number =>
  (now.getTime() - date.getTime()) / 3_600_000;
