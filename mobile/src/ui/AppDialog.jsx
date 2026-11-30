import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useDialogs } from '@/lib/dialogs';
import { useColors } from './theme';

/**
 * The phone-style dialog for the web preview: title, message and the buttons passed to Alert.alert. Two buttons sit
 * side by side; longer menus are listed one under another. Nothing is drawn on Android / iOS (native dialogs).
 */
export function AppDialog() {
  const c = useColors();
  const dialog = useDialogs((s) => s.queue[0]);
  const close = useDialogs((s) => s.close);
  // Mounted only while needed, so it opens above any sheet already on screen.
  if (!dialog) return null;

  const { title, message, buttons, options } = dialog;
  const cancel = buttons.find((b) => b.style === 'cancel');
  const press = (button) => {
    close();
    button?.onPress?.();
  };
  // Escape / back: the cancel button, or the only button.
  const dismiss = () => {
    if (cancel || buttons.length === 1) press(cancel ?? buttons[0]);
    else if (options?.cancelable) {
      close();
      options.onDismiss?.();
    }
  };
  const row = buttons.length === 2;
  // Like the phone: cancel on the left of a pair, at the bottom of a list.
  const ordered = cancel
    ? row
      ? [cancel, ...buttons.filter((b) => b !== cancel)]
      : [...buttons.filter((b) => b !== cancel), cancel]
    : buttons;

  return (
    <Modal visible transparent animationType="fade" onRequestClose={dismiss}>
      <View style={styles.backdrop}>
        <View style={[styles.card, { backgroundColor: c.card }]} accessibilityRole="alert">
          <ScrollView style={{ flexGrow: 0 }} contentContainerStyle={{ gap: 8 }}>
            {title ? <Text style={[styles.title, { color: c.text }]}>{title}</Text> : null}
            {message ? <Text style={{ color: c.muted, fontSize: 14, lineHeight: 20 }}>{message}</Text> : null}
          </ScrollView>
          <View style={{ flexDirection: row ? 'row' : 'column', gap: 8 }}>
            {ordered.map((b, i) => {
              const quiet = b.style === 'cancel';
              const fill = quiet ? c.mutedBg : b.style === 'destructive' ? c.danger : c.primary;
              return (
                <Pressable
                  key={`${b.text}-${i}`}
                  onPress={() => press(b)}
                  accessibilityRole="button"
                  style={({ pressed }) => [
                    styles.button,
                    row && { flex: 1 },
                    { backgroundColor: fill, opacity: pressed ? 0.8 : 1 },
                  ]}>
                  <Text style={{ color: quiet ? c.text : '#FFFFFF', fontWeight: '700', fontSize: 15 }}>
                    {b.text ?? 'OK'}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: '#0008', alignItems: 'center', justifyContent: 'center', padding: 24 },
  card: { width: '100%', maxWidth: 340, maxHeight: '80%', borderRadius: 18, padding: 20, gap: 18 },
  title: { fontSize: 18, fontWeight: '800' },
  button: { minHeight: 44, borderRadius: 12, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 14 },
});
