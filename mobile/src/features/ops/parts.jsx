/** Small pieces shared by the helpdesk settings and catalog screens (ported from web tabs). */
import { useState } from 'react';
import { Pressable, Switch, Text, View } from 'react-native';
import { Button, Card, Field, Muted } from '@/ui/components';
import { useColors } from '@/ui/theme';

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
