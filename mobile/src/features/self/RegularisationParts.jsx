/** Parts of a regularisation request card: its times and its approval steps (web RegularisationPieces). */
import Ionicons from '@expo/vector-icons/Ionicons';
import { Text, View } from 'react-native';
import { Muted } from '@/ui/components';
import { useColors } from '@/ui/theme';
import {
  approvalSteps,
  clockLabel,
  durationLabel,
  workedMinutes,
} from '@/web/features/attendance/data/regularisation';

function Time({ label, value, note }) {
  const c = useColors();
  return (
    <View style={{ flexShrink: 1 }}>
      <Text style={{ color: c.muted, fontSize: 11.5 }}>{label}</Text>
      <Text style={{ color: c.text, fontSize: 14.5, fontWeight: '700' }}>{value}</Text>
      {note ? <Text style={{ color: c.muted, fontSize: 11.5 }}>{note}</Text> : null}
    </View>
  );
}

/** Punch in → Punch out · total. No in time: the request keeps the time the employee punched in at. */
export function RequestTimes({ r }) {
  const c = useColors();
  const out = r.approved_out_time || r.requested_out_time;
  const total = durationLabel(workedMinutes(r.requested_in_time, out, r.next_day));
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        backgroundColor: c.mutedBg,
        borderRadius: 12,
        paddingHorizontal: 12,
        paddingVertical: 9,
      }}>
      <Time label="Punch in" value={clockLabel(r.requested_in_time) || 'Not changed'} />
      <Ionicons name="arrow-forward" size={15} color={c.muted} />
      <Time
        label={r.approved_out_time && r.approved_out_time !== r.requested_out_time ? 'Punch out (approved)' : 'Punch out'}
        value={clockLabel(out)}
        note={r.next_day ? 'Next day' : null}
      />
      {total ? (
        <View style={{ marginLeft: 'auto' }}>
          <Time label="Total" value={total} />
        </View>
      ) : null}
    </View>
  );
}

const STATE = {
  approved: { icon: 'checkmark', text: 'Approved' },
  rejected: { icon: 'close', text: 'Rejected' },
  current: { icon: 'time-outline', text: 'Waiting' },
  waiting: { icon: null, text: 'Not reached yet' },
  skipped: { icon: 'remove', text: 'Not needed' },
};
const when = (at) =>
  new Date(at).toLocaleString([], { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });

/** Sent → each approval: who decided it and when, or who it waits for. */
export function ApprovalTimeline({ r }) {
  const c = useColors();
  const steps = [{ key: 'SENT', label: 'Request sent', state: 'approved', at: r.created_at }, ...approvalSteps(r)];
  return (
    <View>
      {steps.map((s, i) => {
        const { icon, text } = STATE[s.state];
        const fill = s.state === 'approved' ? c.primary : s.state === 'rejected' ? c.danger : null;
        const edge = fill ?? (s.state === 'current' ? c.warning : c.border);
        const last = i === steps.length - 1;
        const detail =
          s.key === 'SENT'
            ? s.at && when(s.at)
            : s.state === 'current'
              ? `Waiting${s.by ? ` for ${s.by}` : ''}`
              : s.at
                ? `${text}${s.by ? ` by ${s.by}` : ''} · ${when(s.at)}`
                : text;
        return (
          <View key={s.key} style={{ flexDirection: 'row', gap: 10 }}>
            <View style={{ alignItems: 'center' }}>
              <View
                style={{
                  width: 22,
                  height: 22,
                  borderRadius: 11,
                  borderWidth: 1,
                  borderColor: edge,
                  backgroundColor: fill ?? 'transparent',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}>
                {icon ? (
                  <Ionicons name={icon} size={13} color={fill ? c.primaryText : edge === c.border ? c.muted : edge} />
                ) : (
                  <Text style={{ color: c.muted, fontSize: 11, fontWeight: '600' }}>{s.order}</Text>
                )}
              </View>
              {last ? null : (
                <View
                  style={{ width: 1, flex: 1, minHeight: 10, backgroundColor: s.state === 'approved' ? c.primary : c.border }}
                />
              )}
            </View>
            <View style={{ flex: 1, paddingBottom: last ? 0 : 10, paddingTop: 1 }}>
              <Text style={{ color: c.text, fontSize: 13.5, fontWeight: '600' }}>{s.label}</Text>
              {detail ? <Muted style={{ fontSize: 12.5 }}>{detail}</Muted> : null}
              {s.remarks ? <Text style={{ color: c.text, fontSize: 12.5, marginTop: 2 }}>“{s.remarks}”</Text> : null}
            </View>
          </View>
        );
      })}
    </View>
  );
}
