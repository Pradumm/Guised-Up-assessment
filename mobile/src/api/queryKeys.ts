/** Centralized React Query keys — avoids typo-driven cache bugs. */
export const queryKeys = {
  feed: ['feed'] as const,
  search: (q: string) => ['search', q] as const,
};
