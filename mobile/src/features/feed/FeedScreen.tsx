import { useMemo, useState } from 'react';
import {
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { theme } from '@/theme';
import { useAuth } from '@/store/useAuth';
import { apiErrorMessage } from '@/api/client';
import { PostCard } from '@/components/PostCard';
import { EmptyState, ErrorState, LoadingState } from '@/components/StateViews';
import { useDebounce } from '@/utils/useDebounce';
import { SearchBar } from './SearchBar';
import { useFeed } from './useFeed';
import { useSearch } from './useSearch';
import { useReaction } from './useReaction';
import type { FeedItem, SearchItem } from '@/api/types';

export function FeedScreen() {
  const { user, signOut } = useAuth();
  const [rawQuery, setRawQuery] = useState('');
  const debouncedQuery = useDebounce(rawQuery, 350);
  const searching = debouncedQuery.trim().length > 0;

  const feed = useFeed();
  const search = useSearch(debouncedQuery);
  const react = useReaction();

  // Flatten paginated feed into a single list for FlatList.
  const feedItems = useMemo<FeedItem[]>(
    () => feed.data?.pages.flatMap((p) => p.items) ?? [],
    [feed.data],
  );

  const onReact = (postId: string, alreadyReacted: boolean) => {
    if (!alreadyReacted) react.mutate(postId);
  };

  const Header = (
    <View style={styles.header}>
      <View style={styles.topRow}>
        <View>
          <Text style={styles.brand}>Guised Up</Text>
          <Text style={styles.subtitle}>Real connections, not highlight reels</Text>
        </View>
        <Pressable onPress={signOut} hitSlop={8} accessibilityLabel="Sign out">
          <Text style={styles.signOut}>Hi @{user?.username} ›</Text>
        </Pressable>
      </View>
      <SearchBar value={rawQuery} onChange={setRawQuery} onClear={() => setRawQuery('')} />
      {searching ? <Text style={styles.resultsLabel}>Semantic results</Text> : null}
    </View>
  );

  // ---- SEARCH MODE ----------------------------------------------------------
  if (searching) {
    const items = search.data?.items ?? [];
    return (
      <SafeAreaView style={styles.safe} edges={['top']}>
        <FlatList
          data={items}
          keyExtractor={(it) => it.id}
          ListHeaderComponent={Header}
          contentContainerStyle={styles.listContent}
          keyboardShouldPersistTaps="handled"
          renderItem={({ item }: { item: SearchItem }) => (
            <PostCard
              author={item.author}
              text={item.text}
              imageUrl={item.imageUrl}
              createdAt={item.createdAt}
              reacted={false}
              badge={`${Math.round(item.similarity * 100)}% match`}
              onReact={() => onReact(item.id, false)}
            />
          )}
          ListEmptyComponent={
            search.isLoading ? (
              <LoadingState label="Searching…" />
            ) : search.isError ? (
              <ErrorState message={apiErrorMessage(search.error)} onRetry={() => search.refetch()} />
            ) : (
              <EmptyState
                title="No matches"
                subtitle={`Nothing semantically close to "${debouncedQuery.trim()}" yet.`}
              />
            )
          }
        />
      </SafeAreaView>
    );
  }

  // ---- FEED MODE ------------------------------------------------------------
  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <FlatList
        data={feedItems}
        keyExtractor={(it) => it.id}
        ListHeaderComponent={Header}
        contentContainerStyle={styles.listContent}
        keyboardShouldPersistTaps="handled"
        onEndReachedThreshold={0.5}
        onEndReached={() => {
          if (feed.hasNextPage && !feed.isFetchingNextPage) feed.fetchNextPage();
        }}
        refreshControl={
          <RefreshControl
            refreshing={feed.isRefetching && !feed.isFetchingNextPage}
            onRefresh={() => feed.refetch()}
            tintColor={theme.colors.primary}
          />
        }
        renderItem={({ item }) => (
          <PostCard
            author={item.author}
            text={item.text}
            imageUrl={item.imageUrl}
            createdAt={item.createdAt}
            reacted={item.viewerReacted}
            reactionLoading={react.isPending && react.variables === item.id}
            onReact={() => onReact(item.id, item.viewerReacted)}
          />
        )}
        ListEmptyComponent={
          feed.isLoading ? (
            <LoadingState />
          ) : feed.isError ? (
            <ErrorState message={apiErrorMessage(feed.error)} onRetry={() => feed.refetch()} />
          ) : (
            <EmptyState />
          )
        }
        ListFooterComponent={
          feed.isFetchingNextPage ? <LoadingState label="Loading more…" /> : <View style={{ height: 24 }} />
        }
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: theme.colors.bg },
  listContent: { paddingHorizontal: theme.spacing(4), paddingBottom: theme.spacing(8), flexGrow: 1 },
  header: { paddingTop: theme.spacing(2), paddingBottom: theme.spacing(4) },
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: theme.spacing(4),
  },
  brand: { color: theme.colors.text, fontSize: theme.font.xl, fontWeight: '800' },
  subtitle: { color: theme.colors.textMuted, fontSize: theme.font.sm, marginTop: 2 },
  signOut: { color: theme.colors.primary, fontSize: theme.font.sm, fontWeight: '600', marginTop: 6 },
  resultsLabel: {
    color: theme.colors.textFaint,
    fontSize: theme.font.xs,
    textTransform: 'uppercase',
    letterSpacing: 1,
    marginTop: theme.spacing(4),
  },
});
