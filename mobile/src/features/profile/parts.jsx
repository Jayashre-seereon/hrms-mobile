import Ionicons from '@expo/vector-icons/Ionicons';
import { useRef, useState } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { resolveApiUrl } from '@/api/documents';
import { Card, Muted } from '@/ui/components';
import { initials } from '@/ui/format';
import { useColors } from '@/ui/theme';

/** Building blocks of My Profile: plain text on cards, one neutral colour scheme, the accent colour only on buttons. */
export const join = (...v) => v.filter(Boolean).join(' · ');
export const range = (...v) => v.filter(Boolean).join(' – ');
export const isBlank = (v) => v === null || v === undefined || v === '';

/** "2021-06-14" → "14 Jun 2021", "2016-07" → "Jul 2016". Date-only values are read as local dates (no day shift). */
export function day(v) {
  if (!v) return '';
  const month = /^(\d{4})-(\d{2})$/.exec(String(v));
  if (month)
    return new Date(Number(month[1]), Number(month[2]) - 1, 1).toLocaleDateString([], { month: 'short', year: 'numeric' });
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(v));
  const d = m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])) : new Date(v);
  return Number.isNaN(d.getTime())
    ? String(v)
    : d.toLocaleDateString([], { day: 'numeric', month: 'short', year: 'numeric' });
}

/** "ACKNOWLEDGEMENT_PENDING" → "Acknowledgement pending". */
export function words(v) {
  const s = String(v ?? '').replace(/_/g, ' ').trim().toLowerCase();
  return s ? s[0].toUpperCase() + s.slice(1) : '';
}

/** A card with a plain title and an optional action on the right. */
export function Section({ title, action, children }) {
  const c = useColors();
  return (
    <Card style={{ gap: 2 }}>
      {title || action ? (
        <View style={styles.sectionHead}>
          <Text style={{ color: c.text, fontWeight: '600', fontSize: 15, flex: 1 }}>{title}</Text>
          {action}
        </View>
      ) : null}
      {children}
    </Card>
  );
}

/** Small text action for a section header: "All payslips ›", or with `icon` drawn before the label ("✎ Edit"). */
export function HeadLink({ label, onPress, icon }) {
  const c = useColors();
  return (
    <Pressable
      onPress={onPress}
      hitSlop={8}
      accessibilityRole={icon ? 'button' : 'link'}
      accessibilityLabel={label}
      style={styles.headLink}>
      {icon ? <Ionicons name={icon} size={14} color={c.muted} /> : null}
      <Text style={{ color: c.text, fontSize: 13, fontWeight: '600' }}>{label}</Text>
      {icon ? null : <Ionicons name="chevron-forward" size={14} color={c.muted} />}
    </Pressable>
  );
}

/** Label / value lines. Empty values are left out, so only what HR has filled in is shown. */
export function Fields({ items, empty = 'Nothing on record yet.' }) {
  const c = useColors();
  const shown = items.filter(([, v]) => !isBlank(v));
  if (!shown.length) return empty ? <Muted>{empty}</Muted> : null;
  return shown.map(([k, v], i) => (
    <View key={k} style={[styles.field, i > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: c.border }]}>
      <Text style={{ color: c.muted, fontSize: 14 }}>{k}</Text>
      <Text style={{ color: c.text, fontSize: 14, fontWeight: '500', flexShrink: 1, textAlign: 'right' }}>
        {String(v)}
      </Text>
    </View>
  ));
}

/** One list line: title, muted detail lines, an optional value on the right and a chevron when it opens something. */
export function Line({ title, sub, right, onPress, first, children }) {
  const c = useColors();
  const body = (
    <View style={styles.line}>
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={{ color: c.text, fontSize: 14.5, fontWeight: '600' }}>{title}</Text>
        {[].concat(sub ?? []).filter(Boolean).map((s, i) => (
          <Muted key={i} style={{ fontSize: 13 }}>
            {s}
          </Muted>
        ))}
        {children}
      </View>
      {isBlank(right) ? null : (
        <Text style={{ color: c.text, fontSize: 14, fontWeight: '600', textAlign: 'right' }}>{right}</Text>
      )}
      {onPress ? <Ionicons name="chevron-forward" size={16} color={c.muted} /> : null}
    </View>
  );
  const border = first ? null : { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: c.border };
  if (!onPress) return <View style={border}>{body}</View>;
  return (
    <Pressable onPress={onPress} accessibilityRole="button" style={({ pressed }) => [border, pressed && { opacity: 0.6 }]}>
      {body}
    </Pressable>
  );
}

/** Figures in a three-column grid: the number large, its label underneath. */
export function Stats({ items }) {
  const c = useColors();
  return (
    <View style={styles.stats}>
      {items.map(([label, value]) => (
        <View key={label} style={styles.stat}>
          <Text style={{ color: c.text, fontSize: 20, fontWeight: '700' }}>{isBlank(value) ? '—' : value}</Text>
          <Muted style={{ fontSize: 12 }}>{label}</Muted>
        </View>
      ))}
    </View>
  );
}

/** Underlined text tabs that scroll sideways when they do not fit; the chosen tab is scrolled into view. */
export function TabStrip({ value, options, onChange }) {
  const c = useColors();
  const scroller = useRef(null);
  const spots = useRef({});
  const choose = (v) => {
    const x = spots.current[v];
    if (x !== undefined) scroller.current?.scrollTo({ x: Math.max(0, x - 40), animated: true });
    onChange(v);
  };
  return (
    <View style={{ borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: c.border }}>
      <ScrollView ref={scroller} horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 22 }}>
        {options.map((o) => {
          const on = o.value === value;
          return (
            <Pressable
              key={o.value}
              onLayout={(e) => {
                spots.current[o.value] = e.nativeEvent.layout.x;
              }}
              onPress={() => choose(o.value)}
              accessibilityRole="tab"
              accessibilityState={{ selected: on }}
              style={[styles.tab, { borderBottomColor: on ? c.text : 'transparent' }]}>
              <Text style={{ color: on ? c.text : c.muted, fontWeight: on ? '600' : '500', fontSize: 14 }}>
                {o.label}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
}

/** A person (manager, HR partner, peer): photo or initials on a grey circle, name and role. */
export function Person({ person, first }) {
  const c = useColors();
  const [failed, setFailed] = useState(false);
  const uri = resolveApiUrl(person.photo_url);
  return (
    <View style={[styles.person, !first && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: c.border }]}>
      {uri && !failed ? (
        <Image source={{ uri }} onError={() => setFailed(true)} style={styles.personPhoto} />
      ) : (
        <View style={[styles.personPhoto, { backgroundColor: c.mutedBg }]}>
          <Text style={{ color: c.text, fontWeight: '600', fontSize: 13 }}>{initials(person.name || '?')}</Text>
        </View>
      )}
      <View style={{ flex: 1 }}>
        <Text style={{ color: c.text, fontWeight: '600', fontSize: 14.5 }}>{person.name}</Text>
        <Muted style={{ fontSize: 13 }}>{join(person.designation, person.department)}</Muted>
        {person.email || person.phone ? <Muted style={{ fontSize: 13 }}>{join(person.email, person.phone)}</Muted> : null}
      </View>
    </View>
  );
}

/** Dated events, newest first, on a thin vertical line. `label` replaces the date line (e.g. a period). */
export function Timeline({ events }) {
  const c = useColors();
  return events.map((e, i) => (
    <View key={`${e.date}-${i}`} style={{ flexDirection: 'row', gap: 12 }}>
      <View style={{ alignItems: 'center', width: 12 }}>
        <View style={[styles.dot, { backgroundColor: i === 0 ? c.text : c.card, borderColor: c.muted }]} />
        {i < events.length - 1 ? <View style={[styles.rail, { backgroundColor: c.muted }]} /> : null}
      </View>
      <View style={{ flex: 1, paddingBottom: i < events.length - 1 ? 16 : 0, gap: 2 }}>
        <Muted style={{ fontSize: 12 }}>{e.label ?? day(e.date)}</Muted>
        <Text style={{ color: c.text, fontSize: 14.5, fontWeight: '600' }}>{e.title}</Text>
        {e.sub ? <Muted style={{ fontSize: 13 }}>{e.sub}</Muted> : null}
      </View>
    </View>
  ));
}

const styles = StyleSheet.create({
  sectionHead: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 6 },
  headLink: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  field: { flexDirection: 'row', justifyContent: 'space-between', gap: 16, paddingVertical: 10 },
  line: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10 },
  stats: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 14 },
  stat: { width: '33.33%', gap: 2 },
  tab: { paddingVertical: 10, borderBottomWidth: 2 },
  person: { flexDirection: 'row', gap: 12, alignItems: 'center', paddingVertical: 10 },
  personPhoto: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  dot: { width: 11, height: 11, borderRadius: 6, borderWidth: 1.5, marginTop: 3 },
  rail: { flex: 1, width: 1, marginTop: 3, opacity: 0.35 },
});
