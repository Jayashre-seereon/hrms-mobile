/** Small pieces shared by the organisation screens ported from web tabs. */
import Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import { Pressable, Switch, Text, View } from 'react-native';
import { Button, Card, Field, Muted } from '@/ui/components';
import { useColors } from '@/ui/theme';
import { viewAttachment } from './files';

export function Heading({ children, style }) {
  const c = useColors();
  return <Text style={[{ color: c.text, fontWeight: '800', fontSize: 15 }, style]}>{children}</Text>;
}

/** A titled card. */
export function Section({ title, subtitle, children }) {
  return (
    <Card style={{ gap: 10 }}>
      <View style={{ gap: 2 }}>
        <Heading>{title}</Heading>
        {subtitle ? <Muted style={{ fontSize: 12 }}>{subtitle}</Muted> : null}
      </View>
      {children}
    </Card>
  );
}

export function Wrap({ children, gap = 8, style }) {
  return <View style={[{ flexDirection: 'row', flexWrap: 'wrap', gap }, style]}>{children}</View>;
}

/** Buttons laid out two per row: [{ title, onPress, variant, disabled }]. */
export function Actions({ actions }) {
  const shown = actions.filter(Boolean);
  if (!shown.length) return null;
  return (
    <Wrap>
      {shown.map((a) => (
        <View key={a.title} style={{ minWidth: '47%', flexGrow: 1 }}>
          <Button title={a.title} onPress={a.onPress} disabled={a.disabled} variant={a.variant ?? 'outline'} />
        </View>
      ))}
    </Wrap>
  );
}

export function ToggleRow({ label, hint, value, onValueChange, disabled }) {
  const c = useColors();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
      <View style={{ flex: 1 }}>
        <Text style={{ color: c.text, fontSize: 14, fontWeight: '600' }}>{label}</Text>
        {hint ? <Muted style={{ fontSize: 12 }}>{hint}</Muted> : null}
      </View>
      <Switch value={value} onValueChange={onValueChange} disabled={disabled} accessibilityLabel={label} />
    </View>
  );
}

/** A selectable pill (marks, permissions, features). */
export function ChoiceChip({ label, on, onPress, disabled, dim, color, strikeOff }) {
  const c = useColors();
  const tint = color ?? c.primary;
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityState={{ selected: on, disabled: Boolean(disabled) }}
      style={{
        borderWidth: on ? 1.5 : 1,
        borderColor: on ? tint : c.border,
        backgroundColor: on ? c.mutedBg : 'transparent',
        borderRadius: 999,
        paddingHorizontal: 10,
        paddingVertical: 6,
        minWidth: 36,
        alignItems: 'center',
        opacity: disabled || dim ? 0.5 : 1,
      }}>
      <Text
        style={{
          color: on ? tint : c.muted,
          fontSize: 12.5,
          fontWeight: '700',
          textDecorationLine: strikeOff && !on ? 'line-through' : 'none',
        }}>
        {label}
      </Text>
    </Pressable>
  );
}

export function RemovableChip({ label, onRemove }) {
  const c = useColors();
  return (
    <Pressable
      onPress={onRemove}
      disabled={!onRemove}
      accessibilityLabel={onRemove ? `Remove ${label}` : label}
      style={{ borderWidth: 1, borderColor: c.border, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 6 }}>
      <Text style={{ color: c.text, fontSize: 12.5 }}>{onRemove ? `${label} ✕` : label}</Text>
    </Pressable>
  );
}

/** Uploaded file names: tap one to view it. */
export function FileChips({ names, context }) {
  const c = useColors();
  const list = (Array.isArray(names) ? names : [names]).filter(Boolean);
  if (!list.length) return null;
  return (
    <Wrap gap={6}>
      {list.map((n) => (
        <Pressable
          key={n}
          onPress={() => viewAttachment(n, context)}
          accessibilityLabel={`View ${n}`}
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: 4,
            borderWidth: 1,
            borderColor: c.border,
            borderRadius: 999,
            paddingHorizontal: 10,
            paddingVertical: 5,
            maxWidth: '100%',
          }}>
          <Ionicons name="attach" size={14} color={c.primary} />
          <Text numberOfLines={1} style={{ color: c.text, fontSize: 12, flexShrink: 1 }}>
            {n}
          </Text>
        </Pressable>
      ))}
    </Wrap>
  );
}

/** A value that cannot be edited right now, drawn like a field. */
export function ReadOnly({ label, value }) {
  return <Field label={label} value={value || '—'} editable={false} style={{ opacity: 0.6 }} />;
}

/** Numeric text field that lets decimals and an empty box be typed; reports a number ("" = 0, like the web). */
export function NumberField({ label, value, onChange, ...props }) {
  const [text, setText] = useState(String(value ?? ''));
  const [seen, setSeen] = useState(value);
  if (seen !== value) {
    setSeen(value);
    if (Number(text) !== value) setText(String(value ?? ''));
  }
  return (
    <Field
      label={label}
      keyboardType="numbers-and-punctuation"
      {...props}
      value={text}
      onChangeText={(t) => {
        setText(t);
        const n = Number(t);
        if (Number.isFinite(n)) {
          setSeen(n);
          onChange(n);
        }
      }}
    />
  );
}

const shiftMonth = (value, by) => {
  const d = new Date(Number(value.slice(0, 4)), Number(value.slice(5, 7)) - 1 + by, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
};

export const monthLabel = (m) =>
  new Date(`${m}-01T00:00:00`).toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });

/** Month picker ("YYYY-MM"): previous / next month, and by year. */
export function MonthStepper({ label, value, onChange }) {
  const c = useColors();
  const arrow = (name, by, hint) => (
    <Pressable onPress={() => onChange(shiftMonth(value, by))} hitSlop={8} accessibilityLabel={hint}>
      <Ionicons name={name} size={22} color={c.primary} />
    </Pressable>
  );
  return (
    <View style={{ gap: 6 }}>
      <Text style={{ color: c.text, fontWeight: '600', fontSize: 14 }}>{label}</Text>
      <View
        style={{
          height: 48,
          borderWidth: 1,
          borderRadius: 12,
          borderColor: c.border,
          backgroundColor: c.card,
          paddingHorizontal: 12,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
        }}>
        <View style={{ flexDirection: 'row', gap: 12 }}>
          {arrow('play-back', -12, 'Previous year')}
          {arrow('chevron-back', -1, 'Previous month')}
        </View>
        <Text style={{ color: c.text, fontSize: 16, fontWeight: '600' }}>{monthLabel(value)}</Text>
        <View style={{ flexDirection: 'row', gap: 12 }}>
          {arrow('chevron-forward', 1, 'Next month')}
          {arrow('play-forward', 12, 'Next year')}
        </View>
      </View>
    </View>
  );
}
