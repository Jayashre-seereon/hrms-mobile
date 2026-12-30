import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Button, Muted } from './components';
import { Enter } from './Enter';
import { useColors } from './theme';

/**
 * A bottom sheet for a short action form (the web's dialog): title, fields, Cancel and the action.
 * `actionVariant`: 'danger' for a destructive action (withdraw, reject).
 * The dark backdrop fades in while the sheet rises.
 */
export function Sheet({
  visible,
  title,
  hint,
  action,
  actionVariant = 'primary',
  disabled,
  onAction,
  onClose,
  closeLabel = 'Cancel',
  children,
}) {
  const c = useColors();
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <Pressable style={styles.backdrop} onPress={onClose} accessibilityLabel="Close" />
        <Enter from={360} fade={false} style={[styles.sheet, { backgroundColor: c.background }]}>
          <ScrollView contentContainerStyle={{ padding: 16, gap: 14 }} keyboardShouldPersistTaps="handled">
            <Text style={{ color: c.text, fontSize: 18, fontWeight: '800' }}>{title}</Text>
            {hint ? <Muted>{hint}</Muted> : null}
            {children}
            <View style={{ flexDirection: 'row', gap: 10, paddingBottom: 12 }}>
              <View style={{ flex: 1 }}>
                <Button title={closeLabel} variant="outline" onPress={onClose} />
              </View>
              {action ? (
                <View style={{ flex: 1 }}>
                  <Button title={action} variant={actionVariant} disabled={disabled} onPress={onAction} />
                </View>
              ) : null}
            </View>
          </ScrollView>
        </Enter>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: '#0008' },
  sheet: { maxHeight: '85%', borderTopLeftRadius: 20, borderTopRightRadius: 20 },
});
