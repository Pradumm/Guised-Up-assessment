import { api } from './client';
import type { AuthResponse, FeedPage, SearchResult } from './types';

export const authApi = {
  login: (email: string, password: string) =>
    api.post<AuthResponse>('/auth/login', { email, password }).then((r) => r.data),
  register: (username: string, email: string, password: string) =>
    api.post<AuthResponse>('/auth/register', { username, email, password }).then((r) => r.data),
};

export const feedApi = {
  getPage: (page: number) =>
    api.get<FeedPage>('/feed', { params: { page } }).then((r) => r.data),
};

export const searchApi = {
  query: (q: string) =>
    api.get<SearchResult>('/search', { params: { q } }).then((r) => r.data),
};

export const interactionsApi = {
  react: (postId: string) =>
    api.post('/interactions', { postId, type: 'reaction' }).then((r) => r.data),
  view: (postId: string) =>
    api.post('/interactions', { postId, type: 'view' }).then((r) => r.data),
};
