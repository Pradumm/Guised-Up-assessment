import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { theme } from '@/theme';

const Wrap = ({ children }: { children: React.ReactNode }) => (
  <View style={styles.wrap}>{children}</View>
);

export function LoadingState({ label = 'Loading your feed…' }: { label?: string }) {
  return (
    <Wrap>
      <ActivityIndicator color={theme.colors.primary} size="large" />
      <Text style={styles.muted}>{label}</Text>
    </Wrap>
  );
}

export function EmptyState({
  title = 'Nothing here yet',
  subtitle = 'When people you connect with post, it shows up here.',
}: {
  title?: string;
  subtitle?: string;
}) {
  return (
    <Wrap>
      <Text style={styles.emoji}>🌱</Text>
      <Text style={styles.title}>{title}</Text>
      <Text style={styles.muted}>{subtitle}</Text>
    </Wrap>
  );
}

export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <Wrap>
      <Text style={styles.emoji}>⚠️</Text>
      <Text style={styles.title}>Something went wrong</Text>
      <Text style={styles.muted}>{message}</Text>
      {onRetry ? (
        <Pressable style={styles.retry} onPress={onRetry} accessibilityRole="button">
          <Text style={styles.retryText}>Try again</Text>
        </Pressable>
      ) : null}
    </Wrap>
  );
}

const styles = StyleSheet.create({
  wrap: { flexGrow: 1, alignItems: 'center', justifyContent: 'center', padding: theme.spacing(8) },
  emoji: { fontSize: 40, marginBottom: theme.spacing(3) },
  title: { color: theme.colors.text, fontSize: theme.font.lg, fontWeight: '700', marginBottom: theme.spacing(2) },
  muted: { color: theme.colors.textMuted, fontSize: theme.font.sm, textAlign: 'center', marginTop: theme.spacing(2) },
  retry: {
    marginTop: theme.spacing(5),
    paddingVertical: theme.spacing(2.5),
    paddingHorizontal: theme.spacing(6),
    borderRadius: theme.radius.pill,
    backgroundColor: theme.colors.primary,
  },
  retryText: { color: theme.colors.text, fontWeight: '700' },
});
