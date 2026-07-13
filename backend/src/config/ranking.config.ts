/**
 * Single source of truth for feed-ranking behavior.
 * Every tunable weight/knob lives here — changing feed behavior never requires
 * touching feed logic. See TSD §9.
 */
export interface RankingConfig {
  /** Weights for the four signals; should sum to ~1 but need not (score is relative). */
  weights: {
    authenticity: number;
    relationship: number;
    semantic: number;
    recency: number;
  };
  /** Hours until the recency term halves (T = 0.5 ^ (ageHours / halfLife)). */
  recencyHalfLifeHours: number;
  /** k in the saturating relationship curve R = 1 - exp(-raw / k). */
  relationshipSaturation: number;
  /** Weight of each interaction type when computing relationship & interest. */
  interactionWeights: {
    view: number;
    reply: number;
    reaction: number;
  };
  /** Semantic score for viewers with no interaction history (cold start). */
  coldStartSemantic: number;
  /** How many recent posts to score per feed request. */
  candidateLimit: number;
  /** Candidate window in days. */
  candidateWindowDays: number;
}

export const RANKING: RankingConfig = {
  weights: { authenticity: 0.3, relationship: 0.3, semantic: 0.25, recency: 0.15 },
  recencyHalfLifeHours: 24,
  relationshipSaturation: 8,
  interactionWeights: { view: 1, reply: 5, reaction: 3 },
  coldStartSemantic: 0.5,
  candidateLimit: 500,
  candidateWindowDays: 30,
};
