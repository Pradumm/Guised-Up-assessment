import { feedRepository, type EngagedEmbedding } from './feed.repository.js';
import { RANKING } from '../../config/ranking.config.js';
import {
  cosineSimilarity,
  hoursSince,
  overallScore,
  recencyScore,
  relationshipScore,
  semanticScore,
  type ScoreBreakdown,
} from '../../ranking/engine.js';

export interface FeedItem {
  id: string;
  author: { id: string; username: string; avatarUrl: string | null };
  text: string;
  imageUrl: string | null;
  createdAt: string;
  score: number;
  scoreBreakdown: ScoreBreakdown;
  viewerReacted: boolean;
}

export interface FeedPage {
  page: number;
  pageSize: number;
  hasMore: boolean;
  items: FeedItem[];
}

/** Build the viewer's interest vector as a weighted, normalized mean (§9.3). */
function buildInterestVector(engaged: EngagedEmbedding[]): number[] | null {
  if (engaged.length === 0) return null;
  const w = RANKING.interactionWeights;
  const dim = engaged[0]!.embedding.length;
  const acc = new Array<number>(dim).fill(0);
  for (const e of engaged) {
    const weight = w[e.type];
    for (let i = 0; i < dim; i++) acc[i]! += weight * e.embedding[i]!;
  }
  const norm = Math.sqrt(acc.reduce((s, x) => s + x * x, 0)) || 1;
  return acc.map((x) => x / norm);
}

export const feedService = {
  async getFeed(viewerId: string, page: number, pageSize = 20): Promise<FeedPage> {
    // Fetch the three inputs once (no N+1): candidates, relationship map, interest vector.
    const [candidates, relWeights, engaged] = await Promise.all([
      feedRepository.getCandidates(viewerId),
      feedRepository.getRelationshipWeights(viewerId),
      feedRepository.getEngagedEmbeddings(viewerId),
    ]);

    const interest = buildInterestVector(engaged);
    const now = new Date();

    const scored: FeedItem[] = candidates.map((c) => {
      const breakdown: ScoreBreakdown = {
        authenticity: c.authenticityScore,
        relationship: relationshipScore(relWeights.get(c.authorId) ?? 0),
        semantic:
          interest && c.embedding
            ? semanticScore(cosineSimilarity(interest, c.embedding))
            : RANKING.coldStartSemantic,
        recency: recencyScore(hoursSince(c.createdAt, now)),
      };
      return {
        id: c.id,
        author: { id: c.authorId, username: c.username, avatarUrl: c.avatarUrl },
        text: c.text,
        imageUrl: c.imageUrl,
        createdAt: c.createdAt.toISOString(),
        score: overallScore(breakdown),
        scoreBreakdown: breakdown,
        viewerReacted: c.viewerReacted,
      };
    });

    scored.sort((a, b) => b.score - a.score);

    // In-memory pagination over the scored candidate window.
    const start = (page - 1) * pageSize;
    const items = scored.slice(start, start + pageSize);
    return { page, pageSize, hasMore: start + pageSize < scored.length, items };
  },
};
