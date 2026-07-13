/** DTOs mirrored from the backend contract (TSD §5). */
export interface Author {
  id: string;
  username: string;
  avatarUrl: string | null;
}

export interface ScoreBreakdown {
  authenticity: number;
  relationship: number;
  semantic: number;
  recency: number;
}

export interface FeedItem {
  id: string;
  author: Author;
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

export interface SearchItem {
  id: string;
  author: Author;
  text: string;
  imageUrl: string | null;
  createdAt: string;
  similarity: number;
}

export interface SearchResult {
  query: string;
  items: SearchItem[];
}

export interface AuthUser {
  id: string;
  username: string;
  email: string;
  avatarUrl?: string | null;
}

export interface AuthResponse {
  user: AuthUser;
  token: string;
}
