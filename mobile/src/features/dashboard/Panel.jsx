import { StyleSheet, View } from 'react-native';
import { useColors } from '@/ui/theme';

/** Raised card of the company dashboard. */
export default function Panel({ children, style }) {
  const c = useColors();
  return (
    <View style={[styles.panel, { backgroundColor: c.panel, borderColor: c.border, shadowColor: c.primaryDark }, style]}>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  panel: {
    borderWidth: 1,
    borderRadius: 18,
    padding: 16,
    gap: 12,
    shadowOpacity: 0.08,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 2,
  },
});
