import Ionicons from '@expo/vector-icons/Ionicons';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { Button, Card, Muted } from './components';
import { useColors } from './theme';

/**
 * Head of a list screen (web master pages): the total with the Add button, search, and the small import / export
 * buttons passed as children.
 */
export function ListToolbar({ icon = 'layers-outline', label, total, shown, search, onSearch, placeholder, addLabel, onAdd, children }) {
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
        {onAdd ? <Button size="sm" icon="add" title={addLabel} onPress={onAdd} /> : null}
      </View>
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
