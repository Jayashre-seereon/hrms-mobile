import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { Alert, Switch, Text, View } from 'react-native';
import { apiError, createRegularisation, getTodayStatus } from '@/api/attendance';
import { Button, Card, ErrorText, Field, Muted } from '@/ui/components';
import { fmtDate, fmtTime } from '@/ui/format';
import { DateField, Header, Page, Select } from '@/ui/kit';
import { useColors } from '@/ui/theme';
/**
 * Employee regularisation request (web RegularisationDialog), three ways in:
 *   - a missed punch-out (picked here, or `punch_id` from the banner): the actual out time
 *   - the open punch (`punch_id` + `open`, from the office geofence notice: the employee left the office and cannot
 *     punch out): the time they finished
 *   - a day with no punch (a date, or `kind=day` from the geofence notice: e.g. worked away from the office): in + out
 * Plus next day (night shifts) and a reason. Body: punch_id or date (+ requested_in_time for a date),
 * requested_out_time, next_day, reason.
 */
export default function NewRegularisationScreen() {
  const c = useColors();
  const router = useRouter();
  const qc = useQueryClient();
  const params = useLocalSearchParams();
  const today = useQuery({ queryKey: ['attendance', 'today'], queryFn: getTodayStatus });
  const missed = (today.data?.missed_punch_outs ?? []).filter((m) => m.regularisation?.status !== 'PENDING');
  const openPunch = params.open === '1';
  const [punchId, setPunchId] = useState(params.punch_id ?? '');
  const [date, setDate] = useState(params.date ?? '');
  const [inTime, setInTime] = useState('');
  const [outTime, setOutTime] = useState('');
  const [nextDay, setNextDay] = useState(false);
  const [reason, setReason] = useState('');
  const selected = missed.find((m) => String(m.punch_id) === punchId);
  // no punch picked: a date, i.e. (usually) a day with no punch, so the in time is asked for too
  const dayMode = !punchId;
  const save = useMutation({
    mutationFn: () =>
      createRegularisation({
        ...(punchId ? { punch_id: punchId } : { date, requested_in_time: inTime }),
        requested_out_time: outTime,
        next_day: nextDay,
        reason: reason.trim(),
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['attendance'] });
      Alert.alert('Regularisation', 'Regularisation request sent');
      router.back();
    },
  });
  // Web RegularisationDialog: server field errors are shown under their own field, the rest as one message.
  const failure = save.error ? apiError(save.error, 'Could not send the request.') : null;
  const fieldErrors = failure?.fields ?? {};
  const inline = Boolean(
    fieldErrors.requested_out_time || fieldErrors.requested_in_time || fieldErrors.date || fieldErrors.reason
  );
  // Web MissedPunchBanner: no requests while the month is locked.
  const locked = Boolean(today.data?.locked);
  const valid = (punchId || (date && inTime)) && outTime && reason.trim() && !locked;
  return (
    <Page>
      <Header title="Request regularisation" />
      <Card style={{ gap: 16 }}>
        {locked ? (
          <Text style={{ color: c.danger, fontSize: 13 }}>Attendance for this month is locked.</Text>
        ) : null}
        {missed.length && !openPunch ? (
          <Select
            label="Missed punch-out"
            value={punchId}
            onChange={(v) => {
              setPunchId(v);
              setDate('');
            }}
            placeholder="Pick a day"
            options={missed.map((m) => ({
              label: `${fmtDate(m.date)} · in ${fmtTime(m.in_time)}`,
              value: String(m.punch_id),
            }))}
          />
        ) : null}
        {dayMode ? (
          <>
            <Muted>No punch that day? Tell us when you started and finished work.</Muted>
            <DateField
              label={missed.length ? 'Or another date' : 'Date'}
              value={date}
              onChange={setDate}
              maximumDate={new Date()}
              error={fieldErrors.date}
            />
            <DateField
              label="In time"
              mode="time"
              value={inTime}
              onChange={setInTime}
              error={fieldErrors.requested_in_time}
            />
          </>
        ) : (
          <Muted>
            {openPunch
              ? `You punched in at ${fmtTime(params.in_time)} today. Tell us when you finished work.`
              : `${fmtDate(selected?.date ?? params.date)} · punched in at ${fmtTime(selected?.in_time ?? params.in_time)}`}
          </Muted>
        )}
        <DateField
          label={dayMode ? 'Out time' : 'Actual punch-out time'}
          mode="time"
          value={outTime}
          onChange={setOutTime}
          error={fieldErrors.requested_out_time}
        />
        {/* about today: the out time cannot be later than now, so a request sent while still at work is refused */}
        {(openPunch || (dayMode && date && date === today.data?.date)) && !fieldErrors.requested_out_time ? (
          <Muted style={{ fontSize: 12 }}>
            {"Still working? Send this once you finish for the day: the out time can't be later than now."}
          </Muted>
        ) : null}
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <View style={{ flex: 1 }}>
            <Text style={{ color: c.text, fontWeight: '600' }}>Next day</Text>
            <Muted style={{ fontSize: 12 }}>Turn on if you left after midnight (night shift).</Muted>
          </View>
          <Switch value={nextDay} onValueChange={setNextDay} />
        </View>
        <Field
          label="Reason"
          value={reason}
          onChangeText={setReason}
          placeholder={
            dayMode
              ? 'Client visit, field work, forgot to punch…'
              : openPunch
                ? 'Client visit, left for a meeting…'
                : 'Why was the punch-out missed?'
          }
          multiline
          error={fieldErrors.reason}
        />
        {failure && !inline ? <ErrorText>{failure.general}</ErrorText> : null}
        <Button title="Send request" onPress={() => save.mutate()} loading={save.isPending} disabled={!valid} />
      </Card>
    </Page>
  );
}
