/** Small building blocks shared by the employee record tabs (web: Section / Stat / progress cells). */
import { Switch, Text, View } from 'react-native';
import { Card, Muted } from '@/ui/components';
import { Progress, StatTile } from '@/ui/dashboard';
import { useColors } from '@/ui/theme';

/** Uppercase section heading (with an optional right-hand element). */
export function Heading({ children, right }) {
  const c = useColors();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
      <Text style={{ color: c.muted, fontSize: 13, fontWeight: '600', textTransform: 'uppercase', flexShrink: 1 }}>
        {children}
      </Text>
      {right}
    </View>
  );
}

/** Heading plus a card of rows. */
export function Section({ title, right, children }) {
  return (
    <>
      <Heading right={right}>{title}</Heading>
      <Card style={{ gap: 0 }}>{children}</Card>
    </>
  );
}

/** Stat tiles two to a row: [{ icon, label, value, hint, tone }]. */
export function StatGrid({ items }) {
  const rows = [];
  for (let i = 0; i < items.length; i += 2) rows.push(items.slice(i, i + 2));
  return (
    <View style={{ gap: 10 }}>
      {rows.map((row) => (
        <View key={row[0].label} style={{ flexDirection: 'row', gap: 10 }}>
          {row.map((s) => (
            <StatTile key={s.label} {...s} />
          ))}
        </View>
      ))}
    </View>
  );
}

/** A label, a bar and a note under it. `percent` is 0–100. */
export function Meter({ label, right, percent, note }) {
  const c = useColors();
  return (
    <View style={{ gap: 6 }}>
      {label || right ? (
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8 }}>
          <Text style={{ color: c.text, fontWeight: '600', fontSize: 14, flexShrink: 1 }}>{label}</Text>
          {right ? <Muted style={{ fontSize: 13 }}>{right}</Muted> : null}
        </View>
      ) : null}
      <Progress value={(Number(percent) || 0) / 100} />
      {note ? <Muted style={{ fontSize: 12 }}>{note}</Muted> : null}
    </View>
  );
}

export function SwitchRow({ label, value, onChange }) {
  const c = useColors();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
      <Text style={{ color: c.text, fontSize: 14, flex: 1 }}>{label}</Text>
      <Switch
        value={Boolean(value)}
        onValueChange={onChange}
        accessibilityLabel={label}
        trackColor={{ true: c.primary }}
      />
    </View>
  );
}

/** Same colour meaning as the web's case badges (people-cases caseTone). */
export const caseBadgeTone = (s) =>
  ['Approved', 'Effective', 'Closed', 'Hired', 'Bonus paid'].includes(s)
    ? 'success'
    : ['Rejected', 'Withdrawn', 'Not selected'].includes(s)
      ? 'danger'
      : s === 'Draft'
        ? 'muted'
        : 'warning';

export const rupees = (n) => Math.round(n).toLocaleString('en-IN');
