import { useMutation, useQueryClient } from '@tanstack/react-query';
import { interactionsApi } from '@/api/endpoints';
import { queryKeys } from '@/api/queryKeys';
import type { FeedItem, FeedPage } from '@/api/types';

/**
 * React to a post with optimistic UI: flip viewerReacted immediately, roll back
 * on error. Reaction feeds the relationship-depth signal server-side.
 */
export function useReaction() {
  const qc = useQueryClient();

  return useMutation({
    mutationFn: (postId: string) => interactionsApi.react(postId),
    onMutate: async (postId) => {
      await qc.cancelQueries({ queryKey: queryKeys.feed });
      const prev = qc.getQueryData<{ pages: FeedPage[]; pageParams: unknown[] }>(queryKeys.feed);

      qc.setQueryData<{ pages: FeedPage[]; pageParams: unknown[] }>(queryKeys.feed, (data) => {
        if (!data) return data;
        return {
          ...data,
          pages: data.pages.map((pg) => ({
            ...pg,
            items: pg.items.map((it: FeedItem) =>
              it.id === postId ? { ...it, viewerReacted: true } : it,
            ),
          })),
        };
      });

      return { prev };
    },
    onError: (_err, _postId, ctx) => {
      if (ctx?.prev) qc.setQueryData(queryKeys.feed, ctx.prev);
    },
  });
}
