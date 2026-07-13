import { useInfiniteQuery } from '@tanstack/react-query';
import { feedApi } from '@/api/endpoints';
import { queryKeys } from '@/api/queryKeys';
import type { FeedPage } from '@/api/types';

/**
 * Infinite feed via useInfiniteQuery. getNextPageParam reads `hasMore` from the
 * server so pagination logic stays server-authoritative (TSD §5.3).
 */
export function useFeed() {
  return useInfiniteQuery({
    queryKey: queryKeys.feed,
    queryFn: ({ pageParam }) => feedApi.getPage(pageParam),
    initialPageParam: 1,
    getNextPageParam: (last: FeedPage) => (last.hasMore ? last.page + 1 : undefined),
    staleTime: 30_000,
  });
}
