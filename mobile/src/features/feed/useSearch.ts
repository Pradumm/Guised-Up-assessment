import { useQuery } from '@tanstack/react-query';
import { searchApi } from '@/api/endpoints';
import { queryKeys } from '@/api/queryKeys';

/**
 * Semantic search. Only enabled when the (debounced) query is non-empty, so an
 * empty search bar transparently falls back to the ranked feed.
 */
export function useSearch(debouncedQuery: string) {
  const q = debouncedQuery.trim();
  return useQuery({
    queryKey: queryKeys.search(q),
    queryFn: () => searchApi.query(q),
    enabled: q.length > 0,
    staleTime: 30_000,
  });
}
