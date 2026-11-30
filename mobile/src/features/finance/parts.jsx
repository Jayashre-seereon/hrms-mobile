import Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { CompanyScopeNotice } from '@/lib/CompanyScopeNotice';
import { Card, Field, Muted, Row } from '@/ui/components';
import { DateField, Header, Page } from '@/ui/kit';
import { useColors } from '@/ui/theme';

export const opt = (list) => list.map((x) => ({ value: x, label: x }));

export function Heading({ children, style }) {
  const c = useColors();
  return <Text style={[{ color: c.text, fontWeight: '800', fontSize: 15 }, style]}>{children}</Text>;
}

export function Strong({ children, style }) {
  const c = useColors();
  return <Text style={[{ color: c.text, fontWeight: '600' }, style]}>{children}</Text>;
}

/** A titled card; `right` sits beside the title (badge, count). */
export function Panel({ title, subtitle, right, children, style }) {
  return (
    <Card style={[{ gap: 10 }, style]}>
      {title ? (
        <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 8 }}>
          <View style={{ flex: 1, gap: 2 }}>
            <Heading>{title}</Heading>
            {subtitle ? <Muted style={{ fontSize: 12 }}>{subtitle}</Muted> : null}
          </View>
          {right}
        </View>
      ) : null}
      {children}
    </Card>
  );
}

export function Tiles({ children }) {
  return <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>{children}</View>;
}

/** Small figure boxes, two per row (the web's bordered stat boxes). */
export function Figures({ items }) {
  const c = useColors();
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
      {items.map(([label, value, hint, tone]) => (
        <View
          key={label}
          style={{
            flexBasis: '46%',
            flexGrow: 1,
            borderWidth: 1,
            borderRadius: 12,
            padding: 10,
            gap: 2,
            borderColor: tone ? c[tone] : c.border,
          }}>
          <Muted style={{ fontSize: 11, textTransform: 'uppercase' }}>{label}</Muted>
          <Text style={{ color: tone ? c[tone] : c.text, fontWeight: '700', fontSize: 16 }}>{value}</Text>
          {hint ? <Text style={{ color: tone ? c[tone] : c.muted, fontSize: 11 }}>{hint}</Text> : null}
        </View>
      ))}
    </View>
  );
}

/** A label that may wrap, with its figure on the right (payslip and tax lines). */
export function Line({ k, v, strong }) {
  const c = useColors();
  return (
    <View
      style={{
        flexDirection: 'row',
        justifyContent: 'space-between',
        gap: 12,
        paddingVertical: 6,
        borderTopWidth: strong ? 1 : 0,
        borderTopColor: c.border,
      }}>
      <Text style={{ color: strong ? c.text : c.muted, fontWeight: strong ? '700' : '400', fontSize: 13, flex: 1 }}>
        {k}
      </Text>
      <Text style={{ color: c.text, fontWeight: strong ? '700' : '500', fontSize: 13 }}>{v}</Text>
    </View>
  );
}

/** [label, value] pairs as rows. */
export function KV({ items }) {
  return (
    <View>
      {items.map(([label, value]) => (
        <Row key={label} label={label} value={value} />
      ))}
    </View>
  );
}

export function Wrap({ children }) {
  return <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, alignItems: 'center' }}>{children}</View>;
}

/** Buttons side by side, wrapping two per row. */
export function Buttons({ children }) {
  const list = (Array.isArray(children) ? children.flat() : [children]).filter(Boolean);
  if (!list.length) return null;
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
      {list.map((child, i) => (
        <View key={child.key ?? i} style={{ flexBasis: '46%', flexGrow: 1 }}>
          {child}
        </View>
      ))}
    </View>
  );
}

export function Check({ label, value, onChange }) {
  const c = useColors();
  return (
    <Pressable
      onPress={() => onChange(!value)}
      accessibilityRole="checkbox"
      accessibilityState={{ checked: value }}
      style={{ flexDirection: 'row', gap: 10, alignItems: 'flex-start' }}>
      <Ionicons name={value ? 'checkbox' : 'square-outline'} size={22} color={value ? c.primary : c.muted} />
      <Text style={{ color: c.text, flex: 1, fontSize: 13, lineHeight: 19 }}>{label}</Text>
    </Pressable>
  );
}

/** Numeric input that reports a number but keeps what is being typed ("8." stays "8."). */
export function NumberField({ value, onChange, ...props }) {
  const [text, setText] = useState(String(value ?? ''));
  const shown = Number(text) === value ? text : String(value ?? '');
  return (
    <Field
      {...props}
      value={shown}
      keyboardType="numeric"
      selectTextOnFocus
      onChangeText={(t) => {
        const clean = t.replace(/[^\d.]/g, '');
        setText(clean);
        onChange(Number(clean) || 0);
      }}
    />
  );
}

/** A date that may be left empty (the web's date inputs can be cleared). */
export function OptionalDate({ label, value, onChange, minimumDate }) {
  const c = useColors();
  return (
    <View style={{ gap: 4 }}>
      <DateField label={label} value={value} onChange={onChange} minimumDate={minimumDate} />
      {value ? (
        <Pressable onPress={() => onChange('')} hitSlop={8}>
          <Text style={{ color: c.primary, fontSize: 13, fontWeight: '600' }}>Clear date</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

/** Stands in for the web's "access denied" card. */
export function NoAccess({ title, reason, role }) {
  const why =
    reason === 'module'
      ? ['Module not available', 'This module is not available for your company.']
      : reason === 'permission'
        ? ['No access', 'You do not have permission to open this. Ask your administrator if you need it.']
        : ['Access restricted', `Your ${role ?? ''} role does not include this screen.`];
  return (
    <Page>
      <Header title={title} />
      {reason === 'company' ? (
        // A Super Admin who has not picked a company yet.
        <CompanyScopeNotice />
      ) : (
        <Panel title={why[0]}>
          <Muted>{why[1]}</Muted>
        </Panel>
      )}
    </Page>
  );
}

