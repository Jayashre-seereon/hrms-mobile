import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { Alert, View } from 'react-native';
import { Gate } from '@/features/ops/Gate';
import { useOrgPage } from '@/features/ops/access';
import { Actions, ChoiceChip, Heading, NumberField, ReadOnly, Wrap } from '@/features/ops/parts';
import { daysIn, markColor, useWageAccess, WAGE_PERIOD } from '@/features/ops/wages';
import { Card, Field, Muted } from '@/ui/components';
import { DateField, Header, Page, toISODate } from '@/ui/kit';
import { useColors } from '@/ui/theme';
import { useCurrentUser } from '@/web/features/auth/data/auth-session';
import { isAttendanceLocked } from '@/web/features/attendance/data/attendance-pattern';
import {
  markWageAttendance,
  useWageAttendance,
  useWageWorkers,
  WAGE_MARKS,
} from '@/web/features/employees/data/wage-workers';
import { useActiveOrgId } from '@/web/features/organization/data/group-data';
import { useScopeMatch } from '@/web/features/organization/data/tenancy';

/** In / out times that go with a mark (the web fills them when the mark is picked). */
const timesFor = (mark, v) => ({
  mark,
  inAt: mark === 'P' || mark === 'H' ? v.inAt || '09:00' : '',
  outAt: mark === 'P' ? v.outAt || '18:00' : mark === 'H' ? '13:00' : '',
});

/** Daily muster (web: DailyWagesTab → Mark attendance). Inactive workers are not on the muster. */
function Muster({ period }) {
  const router = useRouter();
  const c = useColors();
  const me = useCurrentUser();
  const orgId = useActiveOrgId();
  const inScope = useScopeMatch();
  const workers = useWageWorkers().filter((w) => inScope(w.orgId, null, w.branch) && w.status === 'Active');
  const attendance = useWageAttendance();
  const [date, setDate] = useState(
    `${period}-${String(Math.min(new Date().getDate(), daysIn(period))).padStart(2, '0')}`,
  );
  const [draft, setDraft] = useState({});

  const get = (id) => {
    if (draft[id]) return draft[id];
    const ex = attendance.find((a) => a.workerId === id && a.date === date);
    return ex
      ? { mark: ex.mark, inAt: ex.inAt, outAt: ex.outAt, otHours: ex.otHours, note: ex.note }
      : { mark: 'P', inAt: '09:00', outAt: '18:00', otHours: 0, note: '' };
  };
  const set = (id, patch) => setDraft((d) => ({ ...d, [id]: { ...get(id), ...patch } }));
  const markAll = (mark) =>
    setDraft(Object.fromEntries(workers.map((w) => [w.id, { ...get(w.id), ...timesFor(mark, get(w.id)) }])));

  const save = () => {
    const fail = (message) => Alert.alert('Mark attendance', message);
    if (!date) return fail('Choose the muster date.');
    if (date > toISODate(new Date())) return fail('Attendance cannot be marked for a future date.');
    if (isAttendanceLocked(date.slice(0, 7), orgId))
      return fail(`Attendance for ${date.slice(0, 7)} is locked for payroll — unlock it first.`);
    const r = markWageAttendance(
      workers.map((w) => ({ workerId: w.id, date, ...get(w.id) })),
      me,
    );
    Alert.alert('Mark attendance', r.message);
    if (r.ok) router.back();
  };

  return (
    <Page>
      <Header title="Mark attendance" />
      <Heading>Mark wage-worker attendance</Heading>
      <Muted>
        Daily muster: mark present / half day / absent with in–out times and overtime hours. Attendance only — no wage
        figures here.
      </Muted>
      <DateField
        label="Date"
        value={date}
        onChange={(v) => {
          setDate(v);
          setDraft({});
        }}
      />
      <Wrap>
        {WAGE_MARKS.map((m) => (
          <ChoiceChip
            key={m.key}
            label={`All ${m.key}`}
            on
            color={markColor(c, m.key)}
            onPress={() => markAll(m.key)}
          />
        ))}
      </Wrap>

      {workers.map((w) => {
        const v = get(w.id);
        const timed = v.mark === 'P' || v.mark === 'H';
        return (
          <Card key={w.id} style={{ gap: 10 }}>
            <View>
              <Heading>{w.name}</Heading>
              <Muted style={{ fontSize: 12 }}>
                {w.trade} · {w.site}
              </Muted>
            </View>
            <Wrap gap={6}>
              {WAGE_MARKS.map((m) => (
                <ChoiceChip
                  key={m.key}
                  label={m.key}
                  on={v.mark === m.key}
                  color={markColor(c, m.key)}
                  onPress={() => set(w.id, timesFor(m.key, v))}
                />
              ))}
            </Wrap>
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <View style={{ flex: 1 }}>
                {timed ? (
                  <DateField label="In" mode="time" value={v.inAt} onChange={(t) => set(w.id, { inAt: t })} />
                ) : (
                  <ReadOnly label="In" value={v.inAt} />
                )}
              </View>
              <View style={{ flex: 1 }}>
                {timed ? (
                  <DateField label="Out" mode="time" value={v.outAt} onChange={(t) => set(w.id, { outAt: t })} />
                ) : (
                  <ReadOnly label="Out" value={v.outAt} />
                )}
              </View>
            </View>
            {v.mark === 'P' ? (
              <NumberField
                key={`${w.id}-${date}`}
                label="OT (h)"
                value={v.otHours}
                onChange={(n) => set(w.id, { otHours: n })}
              />
            ) : (
              <ReadOnly label="OT (h)" value={String(v.otHours)} />
            )}
            <Field
              label="Note"
              value={v.note}
              onChangeText={(t) => set(w.id, { note: t })}
              placeholder="Site / remark"
            />
          </Card>
        );
      })}
      <Actions
        actions={[
          { title: 'Cancel', onPress: () => router.back() },
          { title: `Save muster for ${date}`, variant: 'primary', onPress: save },
        ]}
      />
    </Page>
  );
}

export default function MarkWageAttendanceScreen() {
  const { period } = useLocalSearchParams();
  const page = useOrgPage('/org/attendance', 'attendance');
  const { canView, canEdit } = useWageAccess();
  const month = /^\d{4}-\d{2}$/.test(String(period)) ? String(period) : WAGE_PERIOD;
  return (
    <Gate page={page} title="Mark attendance" allow={canView && canEdit}>
      <Muster key={month} period={month} />
    </Gate>
  );
}
