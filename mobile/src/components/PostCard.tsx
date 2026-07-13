import { memo } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import { theme } from '@/theme';
import { timeAgo } from '@/utils/timeAgo';
import { Avatar } from './Avatar';
import { ReactionButton } from './ReactionButton';

interface Props {
  author: { username: string; avatarUrl: string | null };
  text: string;
  imageUrl: string | null;
  createdAt: string;
  reacted: boolean;
  reactionLoading?: boolean;
  /** Optional trailing badge, e.g. similarity % in search results. */
  badge?: string;
  onReact: () => void;
}

/** Reusable post card — used by both the feed and search results. */
function PostCardBase({
  author,
  text,
  imageUrl,
  createdAt,
  reacted,
  reactionLoading,
  badge,
  onReact,
}: Props) {
  return (
    <View style={styles.card}>
      <View style={styles.header}>
        <Avatar username={author.username} />
        <View style={styles.headerText}>
          <Text style={styles.username}>@{author.username}</Text>
          <Text style={styles.time}>{timeAgo(createdAt)}</Text>
        </View>
        {badge ? (
          <View style={styles.badge}>
            <Text style={styles.badgeText}>{badge}</Text>
          </View>
        ) : null}
      </View>

      <Text style={styles.body}>{text}</Text>

      {imageUrl ? <Image source={{ uri: imageUrl }} style={styles.image} resizeMode="cover" /> : null}

      <View style={styles.footer}>
        <ReactionButton reacted={reacted} loading={reactionLoading} onPress={onReact} />
      </View>
    </View>
  );
}

export const PostCard = memo(PostCardBase);

const styles = StyleSheet.create({
  card: {
    backgroundColor: theme.colors.surface,
    borderRadius: theme.radius.lg,
    padding: theme.spacing(4),
    marginBottom: theme.spacing(3),
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  header: { flexDirection: 'row', alignItems: 'center' },
  headerText: { marginLeft: theme.spacing(3), flex: 1 },
  username: { color: theme.colors.text, fontSize: theme.font.md, fontWeight: '700' },
  time: { color: theme.colors.textFaint, fontSize: theme.font.xs, marginTop: 2 },
  badge: {
    paddingVertical: 4,
    paddingHorizontal: theme.spacing(2.5),
    borderRadius: theme.radius.pill,
    backgroundColor: theme.colors.primaryMuted,
  },
  badgeText: { color: theme.colors.text, fontSize: theme.font.xs, fontWeight: '700' },
  body: {
    color: theme.colors.text,
    fontSize: theme.font.md,
    lineHeight: 22,
    marginTop: theme.spacing(3),
  },
  image: {
    width: '100%',
    height: 200,
    borderRadius: theme.radius.md,
    marginTop: theme.spacing(3),
    backgroundColor: theme.colors.surfaceAlt,
  },
  footer: { marginTop: theme.spacing(3.5) },
});
