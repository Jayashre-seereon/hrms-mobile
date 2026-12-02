/** Small shared pieces of the Master Data screens ported from the web. */
import { useState } from 'react';
import { Switch, Text, View } from 'react-native';
import { Card, Field, Muted, Row } from '@/ui/components';
import { ownTouch } from '@/ui/RowActions';
import { Sheet } from '@/ui/Sheet';
import { useColors } from '@/ui/theme';

export const MONTHS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** `["A", "B"]` → Select / chip options. */
export const optionsOf = (list) => list.map((x) => ({ label: x, value: x }));

export function Title({ children, size = 15 }) {
  const c = useColors();
  return <Text style={{ color: c.text, fontWeight: '800', fontSize: size }}>{children}</Text>;
}

export function Body({ children, bold, style }) {
  const c = useColors();
  return <Text style={[{ color: c.text, fontSize: 14, fontWeight: bold ? '700' : '400' }, style]}>{children}</Text>;
}

/** A web card with its heading, helper line and an optional element on the right. */
export function Panel({ title, subtitle, right, children }) {
  return (
    <Card style={{ gap: 12 }}>
      <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 8 }}>
        <View style={{ flex: 1, gap: 2 }}>
          <Title>{title}</Title>
          {subtitle ? <Muted style={{ fontSize: 12 }}>{subtitle}</Muted> : null}
        </View>
        {right}
      </View>
      {children}
    </Card>
  );
}

export function SwitchRow({ label, hint, value, onChange, disabled }) {
  const c = useColors();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={{ color: c.text, fontWeight: '600', fontSize: 14 }}>{label}</Text>
        {hint ? <Muted style={{ fontSize: 12 }}>{hint}</Muted> : null}
      </View>
      <View {...ownTouch}>
        <Switch value={!!value} onValueChange={onChange} disabled={disabled} accessibilityLabel={label} />
      </View>
    </View>
  );
}

/** "8,5" (comma decimal pad) → 8.5, "75,000" / "1,50,000" → 75000 / 150000. */
const asNumber = (text) => {
  const s = String(text ?? '').trim();
  const grouped = /^-?\d{1,3}(,\d{2,3})*,\d{3}(\.\d*)?$/.test(s);
  return Number(grouped ? s.replace(/,/g, '') : s.replace(',', '.')) || 0;
};

/**
 * Text field for a number kept as a number (web `<Input type="number">`): what is typed stays on screen
 * ("8.", "") while the parent receives the number; it follows the value when it changes from outside (Discard).
 */
export function NumberField({ value, onChange, ...props }) {
  const [text, setText] = useState(String(value ?? ''));
  const [seen, setSeen] = useState(value);
  if (!Object.is(seen, value)) {
    setSeen(value);
    if (asNumber(text) !== value) setText(String(value ?? ''));
  }
  return (
    <Field
      keyboardType="decimal-pad"
      {...props}
      value={text}
      onChangeText={(t) => {
        setText(t);
        onChange(asNumber(t));
      }}
    />
  );
}

/** Value shown in a record popup (web RecordDetail formatValue). */
export function shown(v) {
  if (v === null || v === undefined || v === '') return '—';
  if (typeof v === 'boolean') return v ? 'Yes' : 'No';
  if (Array.isArray(v)) return v.length ? v.join(', ') : '—';
  return String(v);
}

/**
 * The web's "click a row → whole record" popup. `sections`: [{ title, items: [[label, value]] }].
 */
export function RecordSheet({ visible, title, subtitle, badges, sections, onClose, action, onAction, children }) {
  return (
    <Sheet
      visible={visible}
      title={title}
      hint={subtitle}
      closeLabel="Close"
      onClose={onClose}
      action={action}
      onAction={onAction}>
      {badges ? <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>{badges}</View> : null}
      {(sections ?? []).map((s, i) => (
        <Card key={s.title ?? i} style={{ gap: 0 }}>
          {s.title ? <Muted style={{ fontSize: 12, fontWeight: '700' }}>{s.title.toUpperCase()}</Muted> : null}
          {s.items.map(([label, value]) => (
            <Row key={label} label={label} value={shown(value)} />
          ))}
        </Card>
      ))}
      {children}
    </Sheet>
  );
}
