import Ionicons from '@expo/vector-icons/Ionicons';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { Card, Muted } from './components';
import { useColors } from './theme';

/**
 * Head of a list screen (web master pages): the total, the page's description, search, and the small import / export
 * buttons passed as children. Adding is the round + button of the screen (kit Fab).
 */
export function ListToolbar({ icon = 'layers-outline', label, note, total, shown, search, onSearch, placeholder, children }) {
  const c = useColors();
  return (
    <Card style={{ gap: 14 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <View style={[styles.icon, { backgroundColor: c.primarySoft }]}>
          <Ionicons name={icon} size={20} color={c.primary} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={{ color: c.text, fontSize: 22, fontWeight: '800' }}>{total ?? '—'}</Text>
          <Muted style={{ fontSize: 12 }}>{label}</Muted>
        </View>
      </View>
      {note ? <Muted style={{ fontSize: 12.5, marginTop: -4 }}>{note}</Muted> : null}
      {onSearch ? (
        <View style={[styles.search, { borderColor: c.border, backgroundColor: c.card }]}>
          <Ionicons name="search-outline" size={18} color={c.muted} />
          <TextInput
            value={search}
            onChangeText={onSearch}
            placeholder={placeholder}
            placeholderTextColor={c.muted}
            accessibilityLabel={placeholder}
            autoCapitalize="none"
            autoCorrect={false}
            style={{ flex: 1, minWidth: 0, height: 42, fontSize: 15, color: c.text, outlineStyle: 'none' }}
          />
          {search ? (
            <Pressable onPress={() => onSearch('')} hitSlop={10} accessibilityLabel="Clear search">
              <Ionicons name="close-circle" size={18} color={c.muted} />
            </Pressable>
          ) : null}
        </View>
      ) : null}
      {children ? <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{children}</View> : null}
      {search && total ? (
        <Muted style={{ fontSize: 12 }}>
          Showing {shown} of {total}
        </Muted>
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  icon: { width: 42, height: 42, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  search: { flexDirection: 'row', alignItems: 'center', gap: 8, borderWidth: 1, borderRadius: 12, paddingHorizontal: 12 },
});
