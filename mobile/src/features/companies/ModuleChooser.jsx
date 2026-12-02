import Ionicons from '@expo/vector-icons/Ionicons';
import { Pressable, Text, View } from 'react-native';
import { CORE_MODULES, moduleLabel, OPTIONAL_MODULES } from '@/api/admin/companies';
import { Muted } from '@/ui/components';
import { useColors } from '@/ui/theme';

/** Core (always on) and optional module checkboxes (web ModuleChooser). `value` holds the optional keys only. */
export function ModuleChooser({ value, onChange, optional = OPTIONAL_MODULES, core = CORE_MODULES }) {
  const c = useColors();
  const allOn = optional.length > 0 && optional.every((k) => value.includes(k));
  const toggle = (k) => onChange(value.includes(k) ? value.filter((x) => x !== k) : [...value, k]);
  const box = { flexDirection: 'row', alignItems: 'center', gap: 10, borderWidth: 1, borderRadius: 12, padding: 12 };
  const label = { color: c.text, fontWeight: '600', fontSize: 13.5, flex: 1 };
  return (
    <View style={{ gap: 18 }}>
      <View style={{ gap: 8 }}>
        <View>
          <Text style={{ color: c.text, fontWeight: '700', fontSize: 14 }}>Core modules</Text>
          <Muted style={{ fontSize: 12 }}>Included for every company. They cannot be switched off.</Muted>
        </View>
        {core.map((k) => (
          <View key={k} style={[box, { borderColor: c.primary, backgroundColor: c.primarySoft }]}>
            <Ionicons name="checkbox" size={20} color={c.primary} style={{ opacity: 0.6 }} />
            <Text style={label}>{moduleLabel(k)}</Text>
            <Ionicons name="lock-closed-outline" size={13} color={c.muted} />
            <Muted style={{ fontSize: 11.5 }}>Included</Muted>
          </View>
        ))}
      </View>
      <View style={{ gap: 8 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <View style={{ flex: 1 }}>
            <Text style={{ color: c.text, fontWeight: '700', fontSize: 14 }}>Optional modules</Text>
            <Muted style={{ fontSize: 12 }}>Only the checked ones are available to this company&apos;s users.</Muted>
          </View>
          <Pressable onPress={() => onChange(allOn ? [] : [...optional])} hitSlop={8} accessibilityRole="button">
            <Text style={{ color: c.primary, fontWeight: '600', fontSize: 13 }}>
              {allOn ? 'Deselect all' : 'Select all'}
            </Text>
          </Pressable>
        </View>
        {optional.map((k) => {
          const on = value.includes(k);
          return (
            <Pressable
              key={k}
              onPress={() => toggle(k)}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: on }}
              style={[box, { borderColor: on ? c.primary : c.border, backgroundColor: on ? c.primarySoft : c.card }]}>
              <Ionicons name={on ? 'checkbox' : 'square-outline'} size={20} color={on ? c.primary : c.muted} />
              <Text style={label}>{moduleLabel(k)}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}
