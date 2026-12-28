import Ionicons from '@expo/vector-icons/Ionicons';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { Alert, Switch, Text, View } from 'react-native';
import { apiError, createRegularisation, getTodayStatus } from '@/api/attendance';
import { ClockField } from '@/ui/ClockField';
import { Button, Card, ErrorText, Field, Muted } from '@/ui/components';
import { DateField, Header, Page, Select } from '@/ui/kit';
import { useColors } from '@/ui/theme';
import {
  clockLabel,
  dayLabel,
  durationLabel,
  endsNextDay,
  toHHMM,
  workedMinutes,
} from '@/web/features/attendance/data/regularisation';
/**
 * Employee regularisation request (web RegularisationDialog), three ways in:
 *   - a missed punch-out (picked here, or `punch_id` from the banner): the out time; the in time can be corrected too
 *   - the open punch (`punch_id` + `open`, from the office geofence notice: the employee left the office and cannot
 *     punch out): the time they finished
 *   - a day with no punch (a date): in + out time
 * Both times are picked on a clock. "Next day" follows from them and can be changed. Plus a reason.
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
  const [inTime, setInTime] = useState(params.punch_id ? toHHMM(params.in_time) : '');
  const [outTime, setOutTime] = useState('');
  const [nextDay, setNextDay] = useState(false);
  const [reason, setReason] = useState('');
  const selected = missed.find((m) => String(m.punch_id) === punchId);
  // no punch picked: a date, i.e. (usually) a day with no punch
  const dayMode = !punchId;
  const punchedIn = dayMode ? '' : toHHMM(selected?.in_time ?? params.in_time);
  const inChanged = !dayMode && inTime !== punchedIn;
  const save = useMutation({
    mutationFn: () =>
      createRegularisation({
        ...(punchId ? { punch_id: punchId } : { date }),
        // an unchanged in time is not sent: the punch keeps the exact time it was made at
        ...(dayMode || inChanged ? { requested_in_time: inTime } : {}),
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
  const changeTimes = (nextIn, nextOut) => {
    setInTime(nextIn);
    setOutTime(nextOut);
    setNextDay(endsNextDay(nextIn, nextOut));
    save.reset();
  };
  const worked = workedMinutes(inTime, outTime, nextDay, !dayMode && !inChanged);
  const badTimes = Boolean(inTime && outTime) && worked == null;
  // Web RegularisationDialog: server field errors are shown under their own field, the rest as one message.
  const failure = save.error ? apiError(save.error, 'Could not send the request.') : null;
  const fieldErrors = failure?.fields ?? {};
  const timeError = fieldErrors.requested_in_time || fieldErrors.requested_out_time;
  const inline = Boolean(timeError || fieldErrors.date || fieldErrors.reason);
  // Web MissedPunchBanner: no requests while the month is locked.
  const locked = Boolean(today.data?.locked);
  const valid = (punchId || date) && inTime && outTime && !badTimes && reason.trim() && !locked;
  const aboutToday = openPunch || (dayMode && date && date === today.data?.date);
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
              changeTimes(toHHMM(missed.find((m) => String(m.punch_id) === v)?.in_time), '');
            }}
            placeholder="Pick a day"
            options={missed.map((m) => ({
              label: `${dayLabel(m.date)} · in ${clockLabel(m.in_time)}`,
              value: String(m.punch_id),
            }))}
          />
        ) : null}
        {dayMode ? (
          <DateField
            label={missed.length ? 'Or another date' : 'Date'}
            value={date}
            onChange={(v) => {
              setDate(v);
              save.reset();
            }}
            maximumDate={new Date()}
            error={fieldErrors.date}
          />
        ) : (
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: 10,
              backgroundColor: c.mutedBg,
              borderRadius: 12,
              padding: 12,
            }}>
            <Ionicons name="calendar-outline" size={18} color={c.muted} />
            <Text style={{ color: c.text, fontSize: 15, fontWeight: '600' }}>
              {dayLabel(selected?.date ?? params.date)}
            </Text>
          </View>
        )}
        {!dayMode && fieldErrors.date ? <ErrorText>{fieldErrors.date}</ErrorText> : null}

        <View style={{ gap: 8 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <View style={{ flex: 1 }}>
              <ClockField
                label="Punch in"
                value={inTime}
                start="09:00"
                error={fieldErrors.requested_in_time}
                onChange={(v) => changeTimes(v, outTime)}
              />
            </View>
            <Ionicons name="arrow-forward" size={17} color={c.muted} />
            <View style={{ flex: 1 }}>
              <ClockField
                label="Punch out"
                value={outTime}
                start="18:00"
                error={fieldErrors.requested_out_time || badTimes}
                onChange={(v) => changeTimes(inTime, v)}
              />
            </View>
          </View>
          {inChanged ? (
            <Muted style={{ fontSize: 12.5 }}>
              {`You punched in at ${clockLabel(punchedIn) || 'another time'}. The change needs approval.`}
            </Muted>
          ) : null}
          {timeError ? <Text style={{ color: c.danger, fontSize: 13 }}>{timeError}</Text> : null}
          {badTimes && !timeError ? (
            <Text style={{ color: c.danger, fontSize: 13 }}>
              {nextDay
                ? 'That is more than 24 hours. Check the times, or turn off next day.'
                : 'Punch out must be after punch in. Turn on next day for a night shift.'}
            </Text>
          ) : null}
        </View>

        <View style={{ borderWidth: 1, borderColor: c.border, borderRadius: 12 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', padding: 12 }}>
            <Muted>Total hours</Muted>
            <Text style={{ color: c.text, fontSize: 15, fontWeight: '700' }}>{durationLabel(worked) || '—'}</Text>
          </View>
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: 10,
              borderTopWidth: 1,
              borderTopColor: c.border,
              paddingHorizontal: 12,
              paddingVertical: 8,
            }}>
            <Ionicons name="moon-outline" size={17} color={c.muted} />
            <Muted style={{ flex: 1 }}>Finished the next day (night shift)</Muted>
            <Switch
              value={nextDay}
              onValueChange={(v) => {
                setNextDay(v);
                save.reset();
              }}
              trackColor={{ true: c.primary, false: c.border }}
              accessibilityLabel="Finished the next day"
            />
          </View>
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
        {aboutToday && !timeError ? (
          <Muted style={{ fontSize: 12.5 }}>
            {"Still working? Send this once you finish for the day: the out time can't be later than now."}
          </Muted>
        ) : null}
        {failure && !inline ? <ErrorText>{failure.general}</ErrorText> : null}
        <Button title="Send request" onPress={() => save.mutate()} loading={save.isPending} disabled={!valid} />
      </Card>
    </Page>
  );
}
