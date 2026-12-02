import Ionicons from '@expo/vector-icons/Ionicons';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Muted } from '@/ui/components';
import { useColors } from '@/ui/theme';
import Panel from './Panel';

/** A module: opens its screens, or the screen itself when it has only one. */
function Tile({ group, expanded, onPress }) {
  const c = useColors();
  const only = group.items.length === 1 ? group.items[0] : null;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={only ? undefined : { expanded }}
      style={({ pressed }) => [
        styles.tile,
        {
          borderColor: expanded ? c.primary : c.border,
          backgroundColor: expanded ? c.primarySoft : c.card,
          opacity: pressed ? 0.75 : 1,
        },
      ]}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <View style={[styles.icon, { backgroundColor: expanded ? c.primary : c.primarySoft }]}>
          <Ionicons name={group.items[0].icon} size={18} color={expanded ? c.primaryText : c.primary} />
        </View>
        <Ionicons
          name={only ? 'chevron-forward' : expanded ? 'chevron-up' : 'chevron-down'}
          size={15}
          color={expanded ? c.primary : c.muted}
        />
      </View>
      <View style={{ gap: 2 }}>
        <Text style={{ color: c.text, fontWeight: '700', fontSize: 13.5, lineHeight: 18 }}>
          {only ? only.label : group.label}
        </Text>
        <Muted style={{ fontSize: 11.5 }}>{only ? group.label : `${group.items.length} screens`}</Muted>
      </View>
    </Pressable>
  );
}

/**
 * Every module on one card, two per row (web ModuleExplorer). Tapping a module opens its screens under its row, so a
 * module with a single screen no longer takes a whole section of the dashboard.
 */
export default function ModuleExplorer({ groups }) {
  const c = useColors();
  const router = useRouter();
  const [open, setOpen] = useState(null);
  const modules = groups
    .map((g) => ({ ...g, items: g.items.filter((i) => i.href !== '/') }))
    .filter((g) => g.items.length);
  if (!modules.length) return null;
  const rows = [];
  for (let i = 0; i < modules.length; i += 2) rows.push(modules.slice(i, i + 2));
  return (
    <Panel style={{ gap: 14 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <Ionicons name="grid-outline" size={18} color={c.primary} />
        <Text style={{ color: c.text, fontSize: 16, fontWeight: '800', flex: 1 }}>Modules</Text>
        <Muted style={{ fontSize: 12 }}>{modules.reduce((n, g) => n + g.items.length, 0)} screens</Muted>
      </View>
      {rows.map((pair) => {
        const shown = pair.find((g) => g.key === open);
        return (
          <View key={pair[0].key} style={{ gap: 10 }}>
            <View style={{ flexDirection: 'row', gap: 10 }}>
              {pair.map((g) => (
                <Tile
                  key={g.key}
                  group={g}
                  expanded={g.key === open}
                  onPress={() =>
                    g.items.length === 1 ? router.push(g.items[0].href) : setOpen(g.key === open ? null : g.key)
                  }
                />
              ))}
              {/* Keeps a last, single tile as wide as the others. */}
              {pair.length === 1 ? <View style={[styles.tile, { borderColor: 'transparent' }]} /> : null}
            </View>
            {shown ? (
              <View style={[styles.list, { backgroundColor: c.mutedBg }]}>
                {shown.items.map((i) => (
                  <Pressable
                    key={i.id ?? i.href}
                    onPress={() => router.push(i.href)}
                    accessibilityRole="button"
                    style={({ pressed }) => [styles.link, { backgroundColor: c.card, opacity: pressed ? 0.7 : 1 }]}>
                    <Ionicons name={i.icon} size={17} color={c.primary} />
                    <Text style={{ color: c.text, fontSize: 13.5, fontWeight: '600', flex: 1 }}>{i.label}</Text>
                    <Ionicons name="chevron-forward" size={15} color={c.muted} />
                  </Pressable>
                ))}
              </View>
            ) : null}
          </View>
        );
      })}
    </Panel>
  );
}

const styles = StyleSheet.create({
  tile: { flex: 1, gap: 10, borderWidth: 1, borderRadius: 14, padding: 12 },
  icon: { width: 36, height: 36, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  list: { borderRadius: 14, padding: 8, gap: 6 },
  link: { flexDirection: 'row', alignItems: 'center', gap: 10, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 11 },
});
