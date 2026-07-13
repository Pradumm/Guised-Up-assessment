import { ActivityIndicator, Pressable, StyleSheet, Text } from 'react-native';
import { theme } from '@/theme';

interface Props {
  reacted: boolean;
  loading?: boolean;
  onPress: () => void;
}

export function ReactionButton({ reacted, loading, onPress }: Props) {
  return (
    <Pressable
      onPress={onPress}
      disabled={loading}
      hitSlop={8}
      style={({ pressed }) => [
        styles.btn,
        reacted && styles.btnActive,
        pressed && styles.pressed,
      ]}
      accessibilityRole="button"
      accessibilityLabel={reacted ? 'Remove reaction' : 'React to post'}
    >
      {loading ? (
        <ActivityIndicator size="small" color={theme.colors.reaction} />
      ) : (
        <Text style={[styles.label, reacted && styles.labelActive]}>
          {reacted ? '♥  Reacted' : '♡  React'}
        </Text>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  btn: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    paddingVertical: theme.spacing(1.5),
    paddingHorizontal: theme.spacing(3),
    borderRadius: theme.radius.pill,
    borderWidth: 1,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.surfaceAlt,
  },
  btnActive: { borderColor: theme.colors.reaction, backgroundColor: 'rgba(255,107,129,0.12)' },
  pressed: { opacity: 0.7 },
  label: { color: theme.colors.textMuted, fontSize: theme.font.sm, fontWeight: '600' },
  labelActive: { color: theme.colors.reaction },
});
