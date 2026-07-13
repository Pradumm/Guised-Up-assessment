import { Pressable, StyleSheet, TextInput, View } from 'react-native';
import { Text } from 'react-native';
import { theme } from '@/theme';

interface Props {
  value: string;
  onChange: (text: string) => void;
  onClear: () => void;
}

export function SearchBar({ value, onChange, onClear }: Props) {
  return (
    <View style={styles.wrap}>
      <Text style={styles.icon}>🔍</Text>
      <TextInput
        value={value}
        onChangeText={onChange}
        placeholder="Search — e.g. funny travel stories"
        placeholderTextColor={theme.colors.textFaint}
        style={styles.input}
        returnKeyType="search"
        autoCapitalize="none"
        autoCorrect={false}
      />
      {value.length > 0 ? (
        <Pressable onPress={onClear} hitSlop={10} accessibilityLabel="Clear search">
          <Text style={styles.clear}>✕</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: theme.colors.surfaceAlt,
    borderRadius: theme.radius.pill,
    paddingHorizontal: theme.spacing(4),
    height: 46,
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  icon: { fontSize: 16, marginRight: theme.spacing(2) },
  input: { flex: 1, color: theme.colors.text, fontSize: theme.font.md },
  clear: { color: theme.colors.textMuted, fontSize: theme.font.md, paddingLeft: theme.spacing(2) },
});
