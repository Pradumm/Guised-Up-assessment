import { StyleSheet, Text, View } from 'react-native';
import { theme } from '@/theme';

/** Deterministic colored initial avatar (placeholder per brief). */
export function Avatar({ username, size = 44 }: { username: string; size?: number }) {
  const initial = username.charAt(0).toUpperCase();
  const hue = [...username].reduce((h, c) => (h + c.charCodeAt(0)) % 360, 0);
  const bg = `hsl(${hue}, 45%, 42%)`;

  return (
    <View
      style={[
        styles.wrap,
        { width: size, height: size, borderRadius: size / 2, backgroundColor: bg },
      ]}
    >
      <Text style={[styles.initial, { fontSize: size * 0.42 }]}>{initial}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: 'center', justifyContent: 'center' },
  initial: { color: theme.colors.text, fontWeight: '700' },
});
