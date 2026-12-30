/**
 * Shared pieces of the Resignation & Exit and Resignation Approvals screens (web exit/views + ApprovalSteps), in the
 * look of the Leave screens: status pills, the three approval steps as dots and as a timeline, the editable mail that
 * goes with every step, the letter chip, facts, notices and the route a resignation takes.
 */
import Ionicons from '@expo/vector-icons/Ionicons';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { openResignationLetter } from '@/api/careerExit';
import { Pill, fmtDay, isoOf } from '@/features/self/leaveKit';
import { errorMessage } from '@/lib/api';
import { Field } from '@/ui/components';
import { initials } from '@/ui/format';
import { useColors } from '@/ui/theme';
import { tone } from '@/ui/tones';

/* ------------------------------------------------------------------ colours and text */

/** Resignation statuses as the API reports them. */
export const RESIGNATION_TONE = { Pending: 'gold', Approved: 'green', Rejected: 'red', Withdrawn: 'slate' };
/** Full & Final settlement statuses. */
export const FNF_TONE = { Draft: 'gold', Settled: 'green' };
/** Asset return checklist. */
export const ASSET_TONE = { Pending: 'gold', Returned: 'green', Damaged: 'orange', Lost: 'red' };

/** The three approval steps, used until the company's flow has been read. */
export const DEFAULT_STEPS = [
  { key: 'first-approval', label: 'First approval', order: 1, roles: [] },
  { key: 'second-approval', label: 'Second approval', order: 2, roles: [] },
  { key: 'final-approval', label: 'Final approval', order: 3, roles: [] },
];
export const FINAL_STEP = 'final-approval';

/** "₹12,500.00" (web inr). */
export const inr = (value) =>
  `₹${Number(value ?? 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

/** "18 Dec 2026" of a date or of a date-time the server sends in UTC (on the phone's own calendar). */
export function dayText(value, { weekday = false, year = true } = {}) {
  if (!value) return '';
  const s = String(value);
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return fmtDay(s, { weekday, year });
  const d = new Date(s);
  return Number.isNaN(d.getTime()) ? s : fmtDay(isoOf(d), { weekday, year });
}

/** Role names of a step, as "HR Manager or Unit Head": the flow sends [{ name }], the summary [name], an item a string. */
export const rolesText = (roles) =>
  Array.isArray(roles)
    ? roles
        .map((r) => (typeof r === 'string' ? r : r?.name))
        .filter(Boolean)
        .join(' or ')
    : String(roles ?? '').trim();

/** Today as YYYY-MM-DD on the phone's calendar. */
export const todayIso = () => isoOf(new Date());

export function useDebounced(value, delay = 300) {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(timer);
  }, [value, delay]);
  return debounced;
}

/* ------------------------------------------------------------------ small pieces */

export function StatusPill({ status, label, tones = RESIGNATION_TONE }) {
  return (
    <Pill toneName={tones[status] ?? 'slate'} dot>
      {label || status || '—'}
    </Pill>
  );
}

/** Label over value, two per row (`wide` takes the whole row); nothing for an empty value. */
export function Fact({ label, value, wide }) {
  const c = useColors();
  if (value == null || value === '') return null;
  return (
    <View style={{ flexBasis: wide ? '100%' : '46%', flexGrow: 1, gap: 2 }}>
      <Text style={{ color: c.muted, fontSize: 11.5, fontWeight: '600' }}>{label}</Text>
      {typeof value === 'string' || typeof value === 'number' ? (
        <Text style={{ color: c.text, fontSize: 13.5, fontWeight: '500' }}>{value}</Text>
      ) : (
        value
      )}
    </View>
  );
}

/** A tinted band of facts. */
export function FactBand({ children }) {
  const c = useColors();
  return <View style={[styles.band, { backgroundColor: c.mutedBg }]}>{children}</View>;
}

/** A note in a tone: icon + text. */
export function Notice({ toneName = 'slate', icon = 'information-circle-outline', children }) {
  const c = useColors();
  const [fg, bg] = tone(c, toneName);
  return (
    <View style={[styles.notice, { backgroundColor: bg }]}>
      <Ionicons name={icon} size={16} color={fg} style={{ marginTop: 1 }} />
      <View style={{ flex: 1 }}>
        {typeof children === 'string' ? (
          <Text style={{ color: fg, fontSize: 12.5, fontWeight: '600' }}>{children}</Text>
        ) : (
          children
        )}
      </View>
    </View>
  );
}

/** Someone's words, quoted in a muted box. */
export function Quote({ children }) {
  const c = useColors();
  if (!children) return null;
  return (
    <View style={{ backgroundColor: c.mutedBg, borderRadius: 12, padding: 10 }}>
      <Text style={{ color: c.text, fontSize: 13, lineHeight: 19 }}>“{children}”</Text>
    </View>
  );
}

/** Initials, name and a muted line, with something on the right. */
export function PersonRow({ name, sub, right }) {
  const c = useColors();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
      <View style={[styles.avatar, { backgroundColor: c.primarySoft }]}>
        <Text style={{ color: c.primary, fontWeight: '800', fontSize: 14 }}>{initials(name || '?')}</Text>
      </View>
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text numberOfLines={1} style={{ color: c.text, fontSize: 14.5, fontWeight: '700' }}>
          {name || 'Employee'}
        </Text>
        {sub ? (
          <Text numberOfLines={1} style={{ color: c.muted, fontSize: 12 }}>
            {sub}
          </Text>
        ) : null}
      </View>
      {right}
    </View>
  );
}

/** Numbered step title of a form. */
export function StepTitle({ n, title, hint }) {
  const c = useColors();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
      <View style={[styles.stepNo, { backgroundColor: c.primary }]}>
        <Text style={{ color: c.primaryText, fontSize: 12, fontWeight: '800' }}>{n}</Text>
      </View>
      <Text style={{ flex: 1, color: c.text, fontSize: 15, fontWeight: '700' }}>{title}</Text>
      {hint ? <Text style={{ color: c.muted, fontSize: 12 }}>{hint}</Text> : null}
    </View>
  );
}

/** "‹ Back" inside a sheet that has a second step. */
export function BackLink({ label = 'Back', onPress }) {
  const c = useColors();
  return (
    <Pressable onPress={onPress} hitSlop={8} accessibilityRole="button" style={styles.back}>
      <Ionicons name="chevron-back" size={15} color={c.muted} />
      <Text style={{ color: c.muted, fontSize: 13, fontWeight: '600' }}>{label}</Text>
    </Pressable>
  );
}

/** "You approved · First approval · 18 Dec 2026" and the remark: the viewer's own decision on a request. */
export function MyDecision({ row }) {
  const c = useColors();
  const d = row.my_decision;
  if (!d) return null;
  const rejected = d.action === 'rejected';
  const [ink] = tone(c, rejected ? 'red' : 'green');
  const stepLabel = (row.steps ?? []).find((st) => st.key === d.step)?.label;
  return (
    <View style={[styles.decision, { borderTopColor: c.border }]}>
      <Text style={{ color: ink, fontSize: 13, fontWeight: '700' }}>
        You {rejected ? 'rejected' : 'approved'}
        <Text style={{ color: c.muted, fontWeight: '500' }}>
          {' · '}
          {[stepLabel, dayText(d.at)].filter(Boolean).join(' · ')}
        </Text>
      </Text>
      {d.remarks ? <Text style={{ color: c.text, fontSize: 12.5 }}>“{d.remarks}”</Text> : null}
    </View>
  );
}

/** "2 of 3 accounted for · 1 pending". */
export function AssetProgress({ total, pending }) {
  const c = useColors();
  const [gold] = tone(c, 'gold');
  if (!total) return <Text style={{ color: c.muted, fontSize: 12 }}>No assets to return</Text>;
  return (
    <Text style={{ color: c.muted, fontSize: 12 }}>
      {total - pending} of {total} accounted for
      {pending > 0 ? <Text style={{ color: gold, fontWeight: '700' }}> · {pending} pending</Text> : null}
    </Text>
  );
}

/**
 * The resignation letter as a chip: read through the API when tapped (share sheet on a phone, download in the
 * browser preview). "Not attached" without one.
 */
export function LetterChip({ id, letter }) {
  const c = useColors();
  const [busy, setBusy] = useState(false);
  if (!letter) return <Text style={{ color: c.text, fontSize: 13.5, fontWeight: '500' }}>Not attached</Text>;
  const open = async () => {
    setBusy(true);
    try {
      await openResignationLetter(id, letter.name || 'resignation-letter');
    } catch (e) {
      Alert.alert('Resignation letter', errorMessage(e, 'Could not open the letter.'));
    } finally {
      setBusy(false);
    }
  };
  return (
    <Pressable
      onPress={open}
      disabled={busy}
      accessibilityRole="link"
      accessibilityLabel={`Open ${letter.name || 'the resignation letter'}`}
      style={({ pressed }) => [styles.chip, { backgroundColor: c.mutedBg, opacity: pressed ? 0.8 : 1 }]}>
      {busy ? (
        <ActivityIndicator size="small" color={c.primary} />
      ) : (
        <Ionicons name="document-attach-outline" size={14} color={c.primary} />
      )}
      <Text numberOfLines={1} style={{ color: c.primary, fontSize: 12.5, fontWeight: '600', flexShrink: 1 }}>
        {letter.name || 'View letter'}
      </Text>
    </Pressable>
  );
}

/**
 * The mail that goes with a step (to the approvers or to the employee), prefilled and editable before it is sent.
 * `mail`: { subject, body }.
 */
export function MailFields({ mail, onChange, to }) {
  const c = useColors();
  return (
    <>
      {to ? (
        <View style={[styles.to, { backgroundColor: c.mutedBg }]}>
          <Ionicons name="mail-outline" size={15} color={c.muted} />
          <Text numberOfLines={2} style={{ flex: 1, color: c.text, fontSize: 12.5 }}>
            <Text style={{ color: c.muted }}>To </Text>
            {to}
          </Text>
        </View>
      ) : null}
      <Field
        label="Subject *"
        value={mail.subject}
        maxLength={300}
        onChangeText={(subject) => onChange({ ...mail, subject })}
      />
      <Field
        label="Message *"
        value={mail.body}
        maxLength={5000}
        multiline
        numberOfLines={9}
        onChangeText={(body) => onChange({ ...mail, body })}
      />
    </>
  );
}

/* ------------------------------------------------------------------ the three approval steps */

const DOT = {
  approved: { icon: 'checkmark', toneName: 'green', fill: true },
  rejected: { icon: 'close', toneName: 'red', fill: true },
  current: { icon: 'time-outline', toneName: 'gold' },
  waiting: { icon: null },
  skipped: { icon: 'remove' },
};

/** The steps of a request in one line of dots (web StepTrack). */
export function StepTrack({ steps }) {
  const c = useColors();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center' }} accessibilityLabel={(steps ?? []).map((s) => `${s.label}: ${s.state}`).join(', ')}>
      {(steps ?? []).map((st, i) => {
        const look = DOT[st.state] ?? DOT.waiting;
        const [fg, bg] = look.toneName ? tone(c, look.toneName) : [c.muted, c.background];
        return (
          <View key={st.key} style={{ flexDirection: 'row', alignItems: 'center' }}>
            {i > 0 ? <View style={{ width: 10, height: 1.5, backgroundColor: c.border }} /> : null}
            <View
              style={[
                styles.dot,
                look.fill
                  ? { backgroundColor: fg, borderColor: fg }
                  : { backgroundColor: look.toneName ? bg : c.background, borderColor: look.toneName ? fg : c.border },
              ]}>
              {look.icon ? (
                <Ionicons name={look.icon} size={12} color={look.fill ? '#fff' : fg} />
              ) : (
                <Text style={{ color: c.muted, fontSize: 10.5, fontWeight: '700' }}>{st.order}</Text>
              )}
            </View>
          </View>
        );
      })}
    </View>
  );
}

/**
 * Submitted → first → second → final approval → notice period, each step with who approved or rejected it (and
 * their role), when, and their remark; the step under review says which roles it waits for. A withdrawal closes the
 * line. `rolesOf(key)`: the roles of a step when the item does not name them.
 */
export function ExitTimeline({ r, rolesOf }) {
  const nodes = [{ key: 'submitted', title: 'Submitted', state: 'done', icon: 'paper-plane', note: dayText(r.submitted_at) }];
  let reached = false;
  for (const st of r.steps ?? []) {
    const who = rolesText(st.roles) || rolesOf?.(st.key) || '';
    if (st.state === 'approved' || st.state === 'rejected') {
      const verb = st.state === 'approved' ? 'Approved' : 'Rejected';
      const by = st.by ? `${verb} by ${st.by}${st.by_role ? ` (${st.by_role})` : ''}` : verb;
      nodes.push({
        key: st.key,
        title: st.label,
        state: st.state === 'approved' ? 'done' : 'failed',
        note: [by, dayText(st.at)].filter(Boolean).join(' · '),
        remark: st.remarks,
      });
    } else if (st.state === 'current') {
      reached = true;
      nodes.push({
        key: st.key,
        title: st.label,
        state: 'current',
        tag: 'In review',
        note: who ? `Waiting for ${who}` : 'Waiting for a role to be given this step',
      });
    } else if (st.state === 'waiting') {
      nodes.push({ key: st.key, title: st.label, state: 'waiting', note: reached && who ? `Then ${who}` : 'Not reached yet' });
    } else {
      nodes.push({ key: st.key, title: st.label, state: 'skipped', note: 'Not needed' });
    }
  }
  if (r.status === 'Approved') {
    nodes.push({
      key: 'notice',
      title: 'Notice period',
      state: 'done',
      icon: 'calendar',
      note: r.final_last_working_day
        ? `Last working day ${dayText(r.final_last_working_day, { weekday: true })}`
        : 'Started with the final approval',
    });
  } else if (r.status === 'Withdrawn') {
    const event = [...(r.history ?? [])].reverse().find((h) => h.action === 'withdrawn');
    nodes.push({
      key: 'withdrawn',
      title: r.status_label || 'Withdrawn',
      state: 'withdrawn',
      note: [event?.by_name ? `By ${event.by_name}` : '', dayText(event?.at)].filter(Boolean).join(' · '),
      remark: event?.remarks,
    });
  } else if (r.status === 'Pending') {
    nodes.push({ key: 'notice', title: 'Notice period', state: 'waiting', note: 'Starts with the final approval' });
  }
  return <Timeline nodes={nodes} />;
}

/**
 * Steps down a line, each with its state's dot. `nodes`: [{ key, title, state, icon?, tag?, note?, remark? }] with
 * state "done" | "current" | "waiting" | "failed" | "withdrawn" | "skipped".
 */
export function Timeline({ nodes }) {
  const c = useColors();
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
          <View key={n.key} style={{ flexDirection: 'row', gap: 12 }}>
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
                    backgroundColor: n.state === 'done' && nodes[i + 1].state === 'done' ? green : c.border,
                  }}
                />
              ) : null}
            </View>
            <View style={{ flex: 1, paddingBottom: last ? 0 : 14, gap: 2, paddingTop: 3 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                <Text style={{ color: faded ? c.muted : c.text, fontWeight: '700', fontSize: 14 }}>{n.title}</Text>
                {n.tag ? <Pill toneName="gold">{n.tag}</Pill> : null}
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
 * The route a resignation takes (web "How the exit process works"), with the roles the company gave each approval
 * step in Master Data → Career & Exit approval flow.
 */
export function ExitRoute({ flow }) {
  const c = useColors();
  const steps = flow?.steps?.length ? flow.steps : DEFAULT_STEPS;
  const items = [
    { key: 'submit', title: 'You submit', note: 'Your resignation is recorded and waits for the first approval.', icon: 'paper-plane-outline', toneName: 'blue' },
    ...steps.map((s) => ({
      key: s.key,
      title: s.label,
      note: rolesText(s.roles) || (flow?.configured ? 'No role given this step yet' : 'By the role your company chose'),
      n: s.order,
      toneName: 'gold',
    })),
    { key: 'notice', title: 'Notice period', note: 'Starts with the final approval, which confirms your last working day.', icon: 'calendar-outline', toneName: 'green' },
    { key: 'exit', title: 'Exit complete', note: 'Exit interview and full & final settlement close the record.', icon: 'flag-outline', toneName: 'slate' },
  ];
  return (
    <View style={{ gap: 12 }}>
      {items.map((it) => {
        const [fg, bg] = tone(c, it.toneName);
        return (
          <View key={it.key} style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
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
  band: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, borderRadius: 14, padding: 12 },
  notice: { flexDirection: 'row', gap: 8, borderRadius: 12, padding: 10 },
  avatar: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  stepNo: { width: 24, height: 24, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  back: { flexDirection: 'row', alignItems: 'center', gap: 2, alignSelf: 'flex-start' },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 5,
    alignSelf: 'flex-start',
    maxWidth: '100%',
  },
  decision: { borderTopWidth: StyleSheet.hairlineWidth, paddingTop: 8, gap: 2 },
  to: { flexDirection: 'row', alignItems: 'center', gap: 8, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 9 },
  dot: { width: 22, height: 22, borderRadius: 11, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  node: { width: 28, height: 28, borderRadius: 14, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  step: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
});
