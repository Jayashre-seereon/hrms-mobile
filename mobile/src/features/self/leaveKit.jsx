/**
 * Shared pieces of the Leave and Holiday screens, in the dashboard's look (the same as the web My Leave / Holiday
 * pages): status and holiday-type colours, pills, date chips, filter chips, number tiles, the approval timeline and
 * route, balances per leave type, and date helpers.
 */
import Ionicons from '@expo/vector-icons/Ionicons';
import { useQuery } from '@tanstack/react-query';
import { Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { getMyRecord } from '@/api/auth';
import { flowSteps, getLeaveFlow, namesText } from '@/api/leave';
import { useColors } from '@/ui/theme';
import { tone } from '@/ui/tones';

/* ------------------------------------------------------------------ colours */

/** Holiday types (as the holiday API labels them): Public orange, State blue, Optional violet — also on the dashboard. */
export const HOLIDAY_TYPES = [
  { key: 'Public', tone: 'orange' },
  { key: 'State', tone: 'blue' },
  { key: 'Optional', tone: 'violet' },
];
export const holidayToneName = (type) => HOLIDAY_TYPES.find((t) => t.key === type)?.tone ?? 'orange';

/** Leave statuses: Pending, Approved, Rejected, Cancelled (a cancelled request is one the employee withdrew). */
export const LEAVE_STATUS = {
  Pending: { label: 'Pending', tone: 'gold' },
  Approved: { label: 'Approved', tone: 'green' },
  Rejected: { label: 'Rejected', tone: 'red' },
  Cancelled: { label: 'Withdrawn', tone: 'slate' },
};
export const statusOf = (s) => LEAVE_STATUS[s] ?? { label: s || '—', tone: 'slate' };

/* ------------------------------------------------------------------ dates */

const pad = (n) => String(n).padStart(2, '0');
export const isoOf = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const todayIso = () => isoOf(new Date());
export function parseIso(s) {
  if (!s) return null;
  const [y, m, d] = String(s).slice(0, 10).split('-').map(Number);
  const date = new Date(y, (m || 1) - 1, d || 1);
  return Number.isNaN(date.getTime()) ? null : date;
}
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const WD = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
export const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
export const weekdayOf = (iso) => WD[parseIso(iso)?.getDay() ?? 0];

/** "Mon, 22 Dec 2026"; `year: false` → "Mon, 22 Dec". */
export function fmtDay(iso, { year = true, weekday = true } = {}) {
  const d = parseIso(iso);
  if (!d) return iso ? String(iso) : '—';
  return `${weekday ? `${WD[d.getDay()]}, ` : ''}${d.getDate()} ${MON[d.getMonth()]}${year ? ` ${d.getFullYear()}` : ''}`;
}
/** "Mon, 22 Dec → Wed, 24 Dec 2026", or one date. */
export function fmtRange(from, to) {
  if (!from) return '—';
  if (!to || to === from) return fmtDay(from);
  const sameYear = String(from).slice(0, 4) === String(to).slice(0, 4);
  return `${fmtDay(from, { year: !sameYear })} → ${fmtDay(to)}`;
}
/** Days from today to `iso` (negative = past). */
export function dayDiff(iso) {
  const d = parseIso(iso);
  if (!d) return 0;
  const now = new Date();
  return Math.round((d - new Date(now.getFullYear(), now.getMonth(), now.getDate())) / 86_400_000);
}
export function whenText(diff) {
  if (diff < 0) return 'Passed';
  if (diff === 0) return 'Today';
  if (diff === 1) return 'Tomorrow';
  if (diff < 7) return `In ${diff} days`;
  if (diff < 60) return `In ${Math.round(diff / 7)} wk${Math.round(diff / 7) === 1 ? '' : 's'}`;
  return `In ${Math.round(diff / 30)} months`;
}
export const daysText = (n) => {
  const v = Number(n) || 0;
  return `${Number.isInteger(v) ? v : v.toFixed(1)} day${v === 1 ? '' : 's'}`;
};
export const round = (n) => (Number.isInteger(Number(n)) ? Number(n) : Number(n).toFixed(1));

/* ------------------------------------------------------------------ data */

const key = (v) =>
  String(v ?? '')
    .trim()
    .toLowerCase();
/** Loss of Pay: unpaid, no balance. */
// Loss of Pay, or Leave Without Pay (the same thing under another name): unpaid, no balance.
export const isLop = (t) =>
  ['lop', 'lwp'].includes(key(t?.code)) || /loss of pay|without pay|\blop\b|\blwp\b|unpaid/.test(key(t?.name));

/**
 * One balance per active leave type (LOP last, unpaid). The server line (balanceLines) wins; without one, the
 * entitlement the admin set minus the employee's own requests this year (approved = used, pending = on hold).
 */
export function buildBalances(types, lines, requests) {
  const year = String(new Date().getFullYear());
  const same = (a, b) => key(a) !== '' && key(a) === key(b);
  // a clubbed leave shown as one row counts each part against its own leave type
  const rows = requests.flatMap((r) =>
    r.clubParts ? r.clubParts.map((p) => ({ ...r, leaveType: p.leaveType || p.code, days: p.days, from: p.from })) : [r],
  );
  return types
    .map((t) => {
      if (isLop(t)) return { key: t.id, name: t.name, code: t.code || 'LOP', unpaid: true };
      const line = lines.find((l) => same(l.name, t.name) || same(l.code, t.code) || same(l.name, t.code));
      if (line) return { key: t.id, ...line, name: t.name, code: t.code || line.code };
      const mine = rows.filter(
        (r) => (same(r.leaveType, t.name) || same(r.leaveType, t.code)) && String(r.from).startsWith(year),
      );
      const sum = (st) => mine.filter((r) => r.status === st).reduce((s, r) => s + (Number(r.days) || 0), 0);
      const entitled = Number(t.leaveBalance ?? t.annual) || 0;
      const used = sum('Approved');
      const pending = sum('Pending');
      return { key: t.id, name: t.name, code: t.code, entitled, used, pending, available: Math.max(0, entitled - used - pending) };
    })
    .sort((a, b) => Number(Boolean(a.unpaid)) - Number(Boolean(b.unpaid)));
}

/** An existing pending / approved request overlapping from–to (the server refuses those). */
export const overlapping = (requests, from, to) =>
  !from || !to
    ? null
    : (requests.find((r) => (r.status === 'Pending' || r.status === 'Approved') && r.from <= to && r.to >= from) ?? null);

/**
 * The two approval steps with who decides each and the caller's own steps: GET /leave/flow (read again when the app
 * comes back to the front, so a flow the admin just saved shows) and the employee's reporting manager
 * (GET /me/record, the same cache entry as the dashboard).
 */
export function useLeaveFlow() {
  const q = useQuery({ queryKey: ['leave', 'flow'], queryFn: getLeaveFlow, retry: false });
  const record = useQuery({ queryKey: ['me', 'record'], queryFn: () => getMyRecord(), retry: false });
  const rec = record.data?.record ?? record.data;
  const manager = record.isSuccess ? (rec?.reporting_manager?.name ?? null) : undefined;
  return {
    steps: flowSteps(q.data, { manager }),
    mySteps: q.data?.my_steps ?? null,
    configured: Boolean(q.data?.configured),
  };
}

/* ------------------------------------------------------------------ pieces */

export function Pill({ toneName = 'slate', dot, children, style }) {
  const c = useColors();
  const [fg, bg] = tone(c, toneName);
  return (
    <View style={[styles.pill, { backgroundColor: bg }, style]}>
      {dot ? <View style={[styles.dot, { backgroundColor: fg }]} /> : null}
      <Text numberOfLines={1} style={{ color: fg, fontSize: 11.5, fontWeight: '700' }}>
        {children}
      </Text>
    </View>
  );
}

/**
 * A clubbed leave shown as one: its split (e.g. 3 CL + 2 EL + 1 LOP) and each part with its own id and dates.
 * The parts move together - one approval, rejection, withdrawal or cancellation covers all of them. (Web ClubParts.)
 */
export function ClubParts({ r, note = 'All parts are approved, rejected or withdrawn together.' }) {
  const c = useColors();
  const [gold, goldSoft] = tone(c, 'gold');
  if (!r?.clubParts?.length) return null;
  return (
    <View style={{ backgroundColor: goldSoft, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 10, gap: 5 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
        <Ionicons name="layers-outline" size={15} color={gold} />
        <Text style={{ flex: 1, color: gold, fontSize: 12.5, fontWeight: '700' }}>
          Clubbed leave: {r.clubbing?.summary} · {daysText(r.days)}
        </Text>
      </View>
      {r.clubParts.map((p) => (
        <Text key={p.requestId || p.code} style={{ color: gold, fontSize: 12.5 }}>
          <Text style={{ fontWeight: '700' }}>{p.leaveType || p.code}</Text> · {daysText(p.days)} · {fmtRange(p.from, p.to)}
          {p.paid ? '' : ' · unpaid'}
          {p.requestId ? <Text style={{ opacity: 0.7 }}>{`  ${p.requestId}`}</Text> : null}
        </Text>
      ))}
      {note ? <Text style={{ color: gold, fontSize: 12, opacity: 0.85 }}>{note}</Text> : null}
    </View>
  );
}

export function StatusPill({ status, label }) {
  const s = statusOf(status);
  return (
    <Pill toneName={s.tone} dot>
      {label || s.label}
    </Pill>
  );
}

/** Day number over the short month, in a tone. */
export function DateChip({ iso, toneName = 'orange', size = 44 }) {
  const c = useColors();
  const [fg, bg] = tone(c, toneName);
  const d = parseIso(iso);
  return (
    <View style={[styles.chip, { width: size, height: size, backgroundColor: bg }]}>
      <Text style={{ color: fg, fontSize: 15.5, fontWeight: '800', lineHeight: 18 }}>{d ? d.getDate() : '—'}</Text>
      <Text style={{ color: fg, fontSize: 9.5, fontWeight: '700' }}>{d ? MON[d.getMonth()].toUpperCase() : ''}</Text>
    </View>
  );
}

/** Horizontal filter chips with counts. */
export function FilterChips({ options, value, onChange }) {
  const c = useColors();
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
      {options.map((o) => {
        const on = o.key === value;
        return (
          <Pressable
            key={o.key}
            onPress={() => onChange(o.key)}
            accessibilityRole="button"
            accessibilityState={{ selected: on }}
            style={[
              styles.filter,
              on ? { backgroundColor: c.primary, borderColor: c.primary } : { backgroundColor: c.background, borderColor: c.border },
            ]}>
            <Text style={{ color: on ? c.primaryText : c.muted, fontSize: 12.5, fontWeight: '600' }}>{o.label}</Text>
            {o.count != null ? (
              <View style={[styles.count, { backgroundColor: on ? 'rgba(255,255,255,0.22)' : c.mutedBg }]}>
                <Text style={{ color: on ? c.primaryText : c.muted, fontSize: 11, fontWeight: '700' }}>{o.count}</Text>
              </View>
            ) : null}
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

/** A number tile as on the dashboard: label + tinted icon, big number, optional bar and note. */
export function StatTile({ icon, toneName = 'slate', label, value, unit, ratio, note, onPress, active }) {
  const c = useColors();
  const [fg, bg] = tone(c, toneName);
  const shown = value != null && value !== '';
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      accessibilityRole={onPress ? 'button' : undefined}
      style={({ pressed }) => [
        styles.tile,
        { backgroundColor: c.background, borderColor: active ? fg : c.border, borderWidth: active ? 1.5 : 1, opacity: pressed ? 0.85 : 1 },
      ]}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
        <Text numberOfLines={1} style={{ flex: 1, color: c.text, fontSize: 12.5, fontWeight: '700' }}>
          {label}
        </Text>
        <View style={[styles.bubble, { backgroundColor: bg }]}>
          <Ionicons name={icon} size={14} color={fg} />
        </View>
      </View>
      <Text numberOfLines={1} style={{ color: fg, fontSize: 24, fontWeight: '800', letterSpacing: -0.4 }}>
        {shown ? value : '—'}
        {shown && unit ? <Text style={{ fontSize: 12.5, fontWeight: '700' }}> {unit}</Text> : null}
      </Text>
      {ratio != null ? (
        <View style={[styles.track, { backgroundColor: c.mutedBg }]}>
          <View style={[styles.fill, { backgroundColor: fg, width: `${Math.round(Math.min(1, Math.max(0, ratio)) * 100)}%` }]} />
        </View>
      ) : null}
      {note ? (
        <Text numberOfLines={1} style={{ color: c.muted, fontSize: 11, fontWeight: '500' }}>
          {note}
        </Text>
      ) : null}
    </Pressable>
  );
}

/** Two tiles per row. */
export function TileGrid({ children }) {
  return <View style={styles.grid}>{children}</View>;
}

export function EmptyNote({ icon = 'file-tray-outline', title, text }) {
  const c = useColors();
  return (
    <View style={{ alignItems: 'center', gap: 6, paddingVertical: 18 }}>
      <View style={[styles.emptyIcon, { backgroundColor: c.mutedBg }]}>
        <Ionicons name={icon} size={20} color={c.muted} />
      </View>
      {title ? <Text style={{ color: c.text, fontWeight: '700', fontSize: 14 }}>{title}</Text> : null}
      {text ? <Text style={{ color: c.muted, fontSize: 12.5, textAlign: 'center' }}>{text}</Text> : null}
    </View>
  );
}

/** Tappable document chips; opens the file link when there is one. */
export function FileChips({ files }) {
  const c = useColors();
  if (!files?.length) return null;
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
      {files.map((f) => {
        const url = /^https?:/i.test(f.url ?? '') ? f.url : '';
        return (
          <Pressable
            key={f.name + (f.url ?? '')}
            disabled={!url}
            onPress={() => Linking.openURL(url)}
            accessibilityRole={url ? 'link' : undefined}
            style={[styles.pill, { backgroundColor: c.mutedBg, maxWidth: '100%' }]}>
            <Ionicons name="document-text-outline" size={13} color={url ? c.primary : c.muted} />
            <Text numberOfLines={1} style={{ color: url ? c.primary : c.text, fontSize: 12, fontWeight: '600', flexShrink: 1 }}>
              {f.name}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/* ------------------------------------------------------------------ approval */

/** Local calendar day (YYYY-MM-DD) of a date-time the server sends in UTC. */
const localDay = (value) => {
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? '' : isoOf(d);
};

/** An approved leave the employee cancelled before it started: both steps approved, then Cancelled. */
export const cancelledAfterApproval = (r) =>
  r.status === 'Cancelled' && (r.approvalSteps ?? []).length > 0 && r.approvalSteps.every((a) => a.status === 'approved');

/** One line on where a request stands: the step it waits for (approval_steps), or its decision. */
export function progressText(r) {
  const known = r.approvalSteps ?? [];
  const on = r.decidedOn ? ` on ${fmtDay(r.decidedOn, { year: false })}` : '';
  if (r.status === 'Pending') {
    const done = known.find((a) => a.status === 'approved');
    const next = known.find((a) => a.status === 'pending');
    // The other step already approved: "Waiting for final approval" says it (short enough for a phone row), with
    // who it is pending with when the server names them.
    const people = namesText(next?.pendingWith ?? []);
    if (next && done) return `Waiting for ${next.label.toLowerCase()}${people ? ` · ${people}` : ''}`;
    if (next) return `Waiting for ${next.label.toLowerCase()} · applied ${fmtDay(r.appliedOn, { year: false })}`;
    return `With your approvers · applied ${fmtDay(r.appliedOn, { year: false })}`;
  }
  if (r.status === 'Approved') return `Approved${on}`;
  if (r.status === 'Rejected') {
    const at = known.find((a) => a.status === 'rejected');
    return `Rejected${at ? ` at ${at.label.toLowerCase()}` : ''}${on}`;
  }
  if (r.status === 'Cancelled') return `${cancelledAfterApproval(r) ? 'Cancelled' : 'Withdrawn'}${on}`;
  return r.status;
}

/**
 * The approval steps as timeline nodes (same as web MyLeaveParts). With the request's approval_steps: approved /
 * rejected by whom and when, the step under review now, a later step still waiting, or a step the request never
 * reached. A request from a server that does not send them yet shows every step "In review" while pending.
 */
function stepNodes(r, steps) {
  const known = r.approvalSteps ?? [];
  if (!known.length) {
    const state = r.status === 'Approved' ? 'done' : r.status === 'Pending' ? 'current' : 'skipped';
    return steps.map((st) => ({ title: st.label, state, note: st.who, tag: r.status === 'Pending' ? 'In review' : null }));
  }
  let earlierOpen = false;
  return steps.map((st) => {
    const a = known.find((x) => x.key === st.key);
    const day = a?.on ? localDay(a.on) : '';
    const when = day ? fmtDay(day) : '';
    // The remark of the step that closed the request is the decision reason, shown on the last node.
    const remark = a?.remarks && a.remarks !== r.decisionReason ? a.remarks : '';
    if (a?.status === 'approved' || a?.status === 'rejected') {
      const verb = a.status === 'approved' ? 'Approved' : 'Rejected';
      return {
        title: st.label,
        state: a.status === 'approved' ? 'done' : 'failed',
        note: [a.by ? `${verb} by ${a.by}` : verb, when].filter(Boolean).join(' · '),
        remark,
      };
    }
    if (a?.status === 'pending') {
      // the people it is pending with (any one of them decides the step), else the route's roles
      const people = namesText(a.pendingWith ?? []);
      const node = earlierOpen
        ? { state: 'waiting', tag: 'Waiting', tagTone: 'slate', note: people ? `Then ${people}` : st.who }
        : { state: 'current', tag: 'In review', note: people ? `Pending with ${people}` : st.who };
      earlierOpen = true;
      return { title: st.label, ...node };
    }
    return { title: st.label, state: 'skipped', note: 'Not reached' };
  });
}

/** Applied → first approval → final approval → decision, each step with who decided it and when. */
export function ApprovalTimeline({ r, steps }) {
  const c = useColors();
  const s = r.status;
  const final =
    s === 'Approved'
      ? { title: 'Approved', state: 'done', note: r.decidedOn && fmtDay(r.decidedOn) }
      : s === 'Rejected'
        ? { title: 'Rejected', state: 'failed', note: r.decidedOn && fmtDay(r.decidedOn) }
        : s === 'Cancelled'
          ? { title: cancelledAfterApproval(r) ? 'Cancelled by you' : 'Withdrawn by you', state: 'withdrawn', note: r.decidedOn && fmtDay(r.decidedOn) }
          : { title: 'Decision', state: 'waiting', note: 'Once both approvals are done' };
  const nodes = [
    { title: 'Applied', state: 'done', note: fmtDay(r.appliedOn), icon: 'paper-plane' },
    ...stepNodes(r, steps),
    { ...final, remark: s !== 'Pending' ? r.decisionReason : '' },
  ];
  const [green] = tone(c, 'green');
  const [gold, goldSoft] = tone(c, 'gold');
  const [red] = tone(c, 'red');
  const [slate] = tone(c, 'slate');
  const look = {
    done: { bg: green, border: green, icon: 'checkmark', fg: '#fff' },
    current: { bg: goldSoft, border: gold, icon: 'time-outline', fg: gold },
    waiting: { bg: c.background, border: c.border, icon: null },
    failed: { bg: red, border: red, icon: 'close', fg: '#fff' },
    withdrawn: { bg: slate, border: slate, icon: 'arrow-undo', fg: '#fff' },
    skipped: { bg: c.mutedBg, border: c.border, icon: null },
  };
  return (
    <View>
      {nodes.map((n, i) => {
        const v = look[n.state];
        const last = i === nodes.length - 1;
        const icon = n.state === 'done' && n.icon ? n.icon : v.icon;
        const faded = n.state === 'skipped' || n.state === 'waiting';
        return (
          <View key={n.title} style={{ flexDirection: 'row', gap: 12 }}>
            <View style={{ alignItems: 'center' }}>
              <View style={[styles.node, { backgroundColor: v.bg, borderColor: v.border }]}>
                {icon ? <Ionicons name={icon} size={14} color={v.fg} /> : null}
              </View>
              {!last ? (
                <View
                  style={{
                    flex: 1,
                    width: 2,
                    minHeight: 14,
                    backgroundColor: n.state === 'done' && nodes[i + 1].state !== 'skipped' ? green : c.border,
                  }}
                />
              ) : null}
            </View>
            <View style={{ flex: 1, paddingBottom: last ? 0 : 14, gap: 2, paddingTop: 3 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                <Text style={{ color: faded ? c.muted : c.text, fontWeight: '700', fontSize: 14 }}>{n.title}</Text>
                {n.tag ? <Pill toneName={n.tagTone ?? 'gold'}>{n.tag}</Pill> : null}
              </View>
              {n.note ? <Text style={{ color: c.muted, fontSize: 12.5 }}>{n.note}</Text> : null}
              {n.remark ? (
                <View style={{ backgroundColor: c.mutedBg, borderRadius: 10, padding: 8, marginTop: 4 }}>
                  <Text style={{ color: c.text, fontSize: 12.5 }}>“{n.remark}”</Text>
                </View>
              ) : null}
            </View>
          </View>
        );
      })}
    </View>
  );
}

/**
 * The route the server applies: you apply → first approval → final approval → approved, each step with who does it
 * (the company's saved flow or the standard one, the same for every employee — see flowSteps).
 */
export function ApprovalRoute({ steps }) {
  const c = useColors();
  const items = [
    { title: 'You apply', note: 'Working days are counted for you', icon: 'paper-plane-outline', toneName: 'blue' },
    ...steps.map((s, i) => ({ title: s.label, note: s.who, n: i + 1, toneName: 'gold' })),
    { title: 'Approved', note: 'Days are deducted from your balance', icon: 'checkmark', toneName: 'green' },
  ];
  return (
    <View style={{ gap: 12 }}>
      {items.map((it) => {
        const [fg, bg] = tone(c, it.toneName);
        return (
          <View key={it.title} style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <View style={[styles.step, { backgroundColor: bg }]}>
              {it.icon ? (
                <Ionicons name={it.icon} size={15} color={fg} />
              ) : (
                <Text style={{ color: fg, fontWeight: '800', fontSize: 12.5 }}>{it.n}</Text>
              )}
            </View>
            <View style={{ flex: 1 }}>
              <Text style={{ color: c.text, fontWeight: '700', fontSize: 13.5 }}>{it.title}</Text>
              <Text numberOfLines={2} style={{ color: c.muted, fontSize: 12 }}>
                {it.note}
              </Text>
            </View>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
    alignSelf: 'flex-start',
  },
  dot: { width: 6, height: 6, borderRadius: 3 },
  chip: { borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  filter: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  count: { borderRadius: 999, paddingHorizontal: 6, paddingVertical: 1 },
  tile: { flexBasis: '47%', flexGrow: 1, borderRadius: 16, padding: 12, gap: 4 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  bubble: { width: 26, height: 26, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  track: { height: 5, borderRadius: 999, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: 999 },
  emptyIcon: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  node: { width: 28, height: 28, borderRadius: 14, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  step: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
});
