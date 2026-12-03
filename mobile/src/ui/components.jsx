import Ionicons from '@expo/vector-icons/Ionicons';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useColors } from './theme';
export function Screen({ children, scroll = true, refreshControl }) {
  const c = useColors();
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: c.screen }} edges={['top']}>
      {scroll ? (
        <ScrollView
          contentContainerStyle={styles.screen}
          refreshControl={refreshControl}
          keyboardShouldPersistTaps="handled">
          {children}
        </ScrollView>
      ) : (
        <View style={[styles.screen, { flex: 1 }]}>{children}</View>
      )}
    </SafeAreaView>
  );
}
export function Title({ children }) {
  const c = useColors();
  return <Text style={[styles.title, { color: c.text }]}>{children}</Text>;
}
export function Muted({ children, style }) {
  const c = useColors();
  return <Text style={[{ color: c.muted, fontSize: 14 }, style]}>{children}</Text>;
}
export function Card({ children, style }) {
  const c = useColors();
  return <View style={[styles.card, { backgroundColor: c.panel, borderColor: c.border }, style]}>{children}</View>;
}
/** `size="sm"` is the web's small button; `icon` is an Ionicons name drawn before the text (after it with `iconAfter`). */
export function Button({ title, onPress, loading, disabled, variant = 'primary', size, icon, iconAfter }) {
  const c = useColors();
  // Outline buttons get the panel colour over a wallpaper so they stay readable.
  const clear = c.screen === 'transparent' ? c.panel : 'transparent';
  const bg = variant === 'primary' ? c.primary : variant === 'danger' ? c.danger : clear;
  const fg = variant === 'outline' ? c.text : c.primaryText;
  const small = size === 'sm';
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled || loading}
      accessibilityRole="button"
      style={({ pressed }) => [
        styles.button,
        small && styles.buttonSmall,
        {
          backgroundColor: bg,
          borderColor: variant === 'outline' ? c.border : bg,
          opacity: disabled ? 0.5 : pressed ? 0.85 : 1,
        },
      ]}>
      {loading ? (
        <ActivityIndicator color={fg} size="small" />
      ) : (
        <>
          {icon && !iconAfter ? <Ionicons name={icon} size={small ? 15 : 18} color={fg} /> : null}
          <Text style={[styles.buttonText, small && { fontSize: 13.5 }, { color: fg }]}>{title}</Text>
          {icon && iconAfter ? <Ionicons name={icon} size={small ? 15 : 18} color={fg} /> : null}
        </>
      )}
    </Pressable>
  );
}
export function Field({ label, error, ...props }) {
  const c = useColors();
  return (
    <View style={{ gap: 6 }}>
      {label ? <Text style={{ color: c.text, fontWeight: '600', fontSize: 14 }}>{label}</Text> : null}
      <TextInput
        placeholderTextColor={c.muted}
        {...props}
        style={[
          styles.input,
          props.multiline && { height: undefined, minHeight: 96, paddingTop: 12, textAlignVertical: 'top' },
          {
            color: c.text,
            borderColor: error ? c.danger : c.border,
            backgroundColor: props.editable === false ? c.mutedBg : c.card,
          },
        ]}
      />
      {error ? <Text style={{ color: c.danger, fontSize: 13 }}>{error}</Text> : null}
    </View>
  );
}
export function ErrorText({ children }) {
  const c = useColors();
  if (!children) return null;
  return <Text style={{ color: c.danger, fontSize: 14 }}>{children}</Text>;
}
export function Row({ label, value }) {
  const c = useColors();
  return (
    <View style={[styles.row, { borderBottomColor: c.border }]}>
      <Text style={{ color: c.muted, fontSize: 14 }}>{label}</Text>
      <Text style={{ color: c.text, fontSize: 14, fontWeight: '500', flexShrink: 1, textAlign: 'right' }}>
        {value === undefined || value === null || value === '' ? '—' : value}
      </Text>
    </View>
  );
}
export function Loading() {
  const c = useColors();
  return (
    <View style={{ padding: 24, alignItems: 'center' }}>
      <ActivityIndicator color={c.primary} />
    </View>
  );
}
const styles = StyleSheet.create({
  screen: { padding: 16, gap: 16 },
  title: { fontSize: 24, fontWeight: '700' },
  card: { borderWidth: 1, borderRadius: 14, padding: 16, gap: 10 },
  button: {
    height: 48,
    borderRadius: 12,
    borderWidth: 1,
    flexDirection: 'row',
    gap: 6,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  buttonSmall: { height: 38, borderRadius: 10, paddingHorizontal: 14 },
  buttonText: { fontSize: 16, fontWeight: '600' },
  input: { height: 48, borderWidth: 1, borderRadius: 12, paddingHorizontal: 14, fontSize: 16 },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 12,
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
});
