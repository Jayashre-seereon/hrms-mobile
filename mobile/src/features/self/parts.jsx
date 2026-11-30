/** Small pieces shared by the employee self-service screens. */
import Ionicons from '@expo/vector-icons/Ionicons';
import { Pressable, Text, View } from 'react-native';
import Panel from '@/features/dashboard/Panel';
import { Muted } from '@/ui/components';
import { Pill, Progress } from '@/ui/dashboard';
import { useColors } from '@/ui/theme';

export const SAMPLE_TEXT = 'Sample data — not from your server';

/** Marks a section built from the web app's on-device sample records. */
export const SampleNote = () => <Pill tone="warning" icon="flask-outline" label={SAMPLE_TEXT} />;

/** Card with a title, an optional subtitle and "Open" style link, and the sample marker when needed. */
export function Section({ title, subtitle, action, onAction, sample, right, children, style }) {
  const c = useColors();
  return (
    <Panel style={style}>
      <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 8 }}>
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={{ color: c.text, fontWeight: '800', fontSize: 15 }}>{title}</Text>
          {subtitle ? <Muted style={{ fontSize: 12 }}>{subtitle}</Muted> : null}
        </View>
        {right}
        {action ? (
          <Pressable onPress={onAction} hitSlop={8}>
            <Text style={{ color: c.primary, fontWeight: '700', fontSize: 13 }}>{action}</Text>
          </Pressable>
        ) : null}
      </View>
      {sample ? <SampleNote /> : null}
      {children}
    </Panel>
  );
}

/** Text link / small inline action. */
export function LinkText({ label, onPress, danger, disabled }) {
  const c = useColors();
  return (
    <Pressable onPress={onPress} disabled={disabled} hitSlop={8} style={{ paddingVertical: 4 }}>
      <Text style={{ color: disabled ? c.muted : danger ? c.danger : c.primary, fontWeight: '700', fontSize: 13 }}>
        {label}
      </Text>
    </Pressable>
  );
}

/** Label + percentage bar. */
export function Meter({ label, right, percent, tone }) {
  const c = useColors();
  return (
    <View style={{ gap: 4 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8 }}>
        <Text style={{ color: c.text, fontSize: 13, flexShrink: 1 }}>{label}</Text>
        <Muted style={{ fontSize: 12 }}>{right}</Muted>
      </View>
      <Progress value={(percent ?? 0) / 100} tone={tone} />
    </View>
  );
}

/** A row of tappable numbers 1–5; `star` draws stars instead. */
export function Rating({ value, onChange, star }) {
  const c = useColors();
  return (
    <View style={{ flexDirection: 'row', gap: 6 }}>
      {[1, 2, 3, 4, 5].map((n) => {
        const on = value >= n;
        return (
          <Pressable
            key={n}
            onPress={() => onChange(n)}
            accessibilityRole="button"
            accessibilityLabel={`Rate ${n} of 5`}
            accessibilityState={{ selected: on }}
            style={
              star
                ? { padding: 4 }
                : {
                    width: 38,
                    height: 38,
                    borderRadius: 8,
                    borderWidth: 1,
                    alignItems: 'center',
                    justifyContent: 'center',
                    borderColor: on ? c.primary : c.border,
                    backgroundColor: on ? c.primary : 'transparent',
                  }
            }>
            {star ? (
              <Ionicons name={on ? 'star' : 'star-outline'} size={28} color={on ? c.warning : c.muted} />
            ) : (
              <Text style={{ color: on ? c.primaryText : c.text, fontWeight: '700' }}>{n}</Text>
            )}
          </Pressable>
        );
      })}
    </View>
  );
}

/** Horizontal stage stepper drawn as wrapped chips: done ✓, current filled, the rest grey. */
export function Steps({ steps, current, done = (i) => i < 0, failed }) {
  const c = useColors();
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
      {steps.map((label, i) => {
        const isCurrent = i === current;
        const isDone = done(i);
        const bad = failed && isCurrent;
        return (
          <View
            key={label}
            accessible
            accessibilityLabel={`${label}${isCurrent ? ' (current)' : isDone ? ' (done)' : ''}`}
            style={{
              borderRadius: 8,
              paddingHorizontal: 8,
              paddingVertical: 5,
              backgroundColor: bad ? c.danger : isCurrent ? c.primary : isDone ? c.primarySoft : c.mutedBg,
            }}>
            <Text
              style={{
                fontSize: 11.5,
                fontWeight: '700',
                color: bad || isCurrent ? c.primaryText : isDone ? c.primary : c.muted,
              }}>
              {bad ? '! ' : isDone ? '✓ ' : `${i + 1}. `}
              {label}
            </Text>
          </View>
        );
      })}
    </View>
  );
}
