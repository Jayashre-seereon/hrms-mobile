/**
 * Apply for leave (web My Leave → Apply for leave). Server data only. The day count and deduction come from
 * GET /leave-requests/clubbing/preview (working days only — weekly offs and holidays left out; it refuses a short
 * balance, Max Consecutive and half-day mistakes). Overlapping dates and back-dating are checked here as the server
 * does, and submit (POST /leave-requests) stays off until everything is right.
 */
import Ionicons from '@expo/vector-icons/Ionicons';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import * as DocumentPicker from 'expo-document-picker';
import { useRouter } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { loadEmployeeHolidays } from '@/api/holidays';
import {
  BACKDATED_LIMIT_DAYS,
  DAY_PARTS,
  applyForLeave,
  getMyBalances,
  listMyLeaveRequests,
  loadEmployeeLeaveTypes,
  loadReasonCategories,
  loadTeamMembers,
  previewLeaveClubbing,
} from '@/api/leave';
import { DashPanel, balanceLines } from '@/features/self/DashboardSections';
import { buildBalances, daysText, fmtDay, fmtRange, isLop, isoOf, overlapping, useLeaveFlow } from '@/features/self/leaveKit';
import { errorMessage } from '@/lib/api';
import { Button, ErrorText, Field } from '@/ui/components';
import { DateField, Header, Page, Segments, Select } from '@/ui/kit';
import { useColors } from '@/ui/theme';
import { tone } from '@/ui/tones';

const MAX_FILES = 10;
const MAX_SIZE = 5 * 1024 * 1024;
const ALLOWED = ['application/pdf', 'image/jpeg', 'image/jpg', 'image/png'];

function StepTitle({ n, title, hint }) {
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

function Notice({ toneName = 'red', icon = 'alert-circle-outline', children }) {
  const c = useColors();
  const [fg, bg] = tone(c, toneName);
  return (
    <View style={[styles.notice, { backgroundColor: bg }]}>
      <Ionicons name={icon} size={16} color={fg} style={{ marginTop: 1 }} />
      <View style={{ flex: 1 }}>{typeof children === 'string' ? <Text style={{ color: fg, fontSize: 12.5, fontWeight: '600' }}>{children}</Text> : children}</View>
    </View>
  );
}

export default function ApplyLeaveScreen() {
  const c = useColors();
  const router = useRouter();
  const qc = useQueryClient();
  const { steps } = useLeaveFlow();
  const [leaveType, setLeaveType] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [dayPart, setDayPart] = useState('Full day');
  const [reasonCategory, setReasonCategory] = useState('');
  const [description, setDescription] = useState('');
  const [contact, setContact] = useState('');
  const [location, setLocation] = useState('');
  const [handoverTo, setHandoverTo] = useState('');
  const [handoverNotes, setHandoverNotes] = useState('');
  const [files, setFiles] = useState([]);
  const [error, setError] = useState('');

  const types = useQuery({ queryKey: ['leave', 'types'], queryFn: loadEmployeeLeaveTypes });
  const reasons = useQuery({ queryKey: ['leave', 'reason-categories'], queryFn: loadReasonCategories });
  const team = useQuery({ queryKey: ['leave', 'team-members'], queryFn: () => loadTeamMembers().catch(() => []) });
  const balances = useQuery({ queryKey: ['leave', 'balances'], queryFn: () => getMyBalances().catch(() => []) });
  const requests = useQuery({ queryKey: ['leave', 'my-requests'], queryFn: listMyLeaveRequests });
  const holidays = useQuery({ queryKey: ['holidays', 'employee'], queryFn: () => loadEmployeeHolidays(), retry: false });

  const rows = useMemo(() => requests.data ?? [], [requests.data]);
  const lines = useMemo(
    () => buildBalances(types.data ?? [], balanceLines(balances.data ?? []), rows),
    [types.data, balances.data, rows],
  );

  const defaultReason = reasons.data?.[0]?.value;
  useEffect(() => {
    if (defaultReason) setReasonCategory((prev) => prev || defaultReason);
  }, [defaultReason]);

  const half = dayPart !== 'Full day';

  // Day count + deduction from the server, 300 ms after the last change; older answers are dropped.
  const [preview, setPreview] = useState(null);
  const [previewError, setPreviewError] = useState('');
  const [checking, setChecking] = useState(false);
  useEffect(() => {
    setPreview(null);
    setPreviewError('');
    if (!leaveType || !from || !to || to < from) {
      setChecking(false);
      return undefined;
    }
    let live = true;
    setChecking(true);
    const timer = setTimeout(async () => {
      try {
        const p = await previewLeaveClubbing({ leaveType, from, to, dayPart });
        if (live) setPreview(p);
      } catch (err) {
        if (live && err?.response?.status === 422) setPreviewError(errorMessage(err, '').replace(/^Value error, /, ''));
      } finally {
        if (live) setChecking(false);
      }
    }, 300);
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [leaveType, from, to, dayPart]);

  const type = (types.data ?? []).find((t) => t.name === leaveType);
  const balance = lines.find((b) => b.key === type?.id);
  const days = preview?.days ?? null;
  const calendarDays =
    from && to && to >= from ? Math.round((new Date(`${to}T00:00:00`) - new Date(`${from}T00:00:00`)) / 86_400_000) + 1 : 0;
  const skipped = days != null && !half ? Math.max(0, calendarDays - days) : 0;
  const inRange = from && to ? (holidays.data ?? []).filter((h) => h.date >= from && h.date <= to) : [];

  const earliestDate = new Date(Date.now() - BACKDATED_LIMIT_DAYS * 86_400_000);
  const earliest = isoOf(earliestDate);
  const clash = overlapping(rows, from, to);
  const attachAfter = Number(type?.attachmentAfterDays) || 0;
  const docRequired = (attachAfter > 0 && days != null && days > attachAfter) || Boolean(preview?.needsDocument);
  const needsDoc = docRequired && files.length === 0;
  const problems = [
    from && to && to < from ? 'The To date is before the From date.' : '',
    from && from < earliest ? `Back-dated leave can start at most ${BACKDATED_LIMIT_DAYS} days ago (from ${fmtDay(earliest)}).` : '',
    clash ? `These dates overlap your ${clash.status.toLowerCase()} ${clash.leaveType} (${fmtRange(clash.from, clash.to)}).` : '',
    previewError,
    preview && days === 0 ? 'The selected dates have no working days (only weekly offs or holidays).' : '',
  ].filter(Boolean);
  const ready = Boolean(
    leaveType && from && to && reasonCategory && description.trim() && preview?.canApply && days > 0 && !problems.length && !needsDoc && !checking,
  );

  const submit = useMutation({
    mutationFn: () =>
      applyForLeave(
        {
          leaveType,
          from,
          to,
          dayPart,
          reasonCategory,
          description: description.trim(),
          contactDuringLeave: contact,
          locationDuringLeave: location,
          handoverTo,
          handoverNotes,
        },
        files,
      ),
    onSuccess: (res) => {
      qc.invalidateQueries({ queryKey: ['leave'] });
      if (res?.clubbing) {
        const ids = res.clubbing.parts
          .map((p) => p.requestId)
          .filter(Boolean)
          .join(', ');
        Alert.alert('Leave', `Leave applied as ${res.clubbing.summary}${ids ? ` (${ids})` : ''}.`);
      } else {
        Alert.alert('Leave', `Leave request ${res?.id || ''} sent for approval.`.replace('  ', ' '));
      }
      router.back();
    },
    onError: (err) => setError(errorMessage(err, 'Could not submit the leave request.')),
  });

  const pickFrom = (v) => {
    setFrom(v);
    if (!to || to < v || half) setTo(v);
  };
  const pickPart = (p) => {
    setDayPart(p);
    if (p !== 'Full day' && from) setTo(from);
  };

  async function pickFiles() {
    const res = await DocumentPicker.getDocumentAsync({ type: ALLOWED, multiple: true, copyToCacheDirectory: true });
    if (res.canceled) return;
    const next = [...files];
    for (const a of res.assets) {
      if (a.mimeType && !ALLOWED.includes(a.mimeType)) {
        Alert.alert('Attachment', `${a.name}: only PDF, JPG and PNG files.`);
        continue;
      }
      if (a.size && a.size > MAX_SIZE) {
        Alert.alert('Attachment', `${a.name}: larger than 5 MB.`);
        continue;
      }
      if (!next.some((f) => f.name === a.name && f.size === a.size)) next.push({ uri: a.uri, name: a.name, mimeType: a.mimeType, size: a.size, file: a.file });
    }
    if (next.length > MAX_FILES) Alert.alert('Attachment', `At most ${MAX_FILES} documents.`);
    setFiles(next.slice(0, MAX_FILES));
  }

  return (
    <>
      <Header title="Apply for leave" />
      <Page>
        <DashPanel>
          <StepTitle n={1} title="Leave & dates" />
          {types.error ? <ErrorText>{errorMessage(types.error, 'Could not load leave types.')}</ErrorText> : null}
          <View style={{ gap: 6 }}>
            <Text style={{ color: c.text, fontWeight: '600', fontSize: 14 }}>Leave type *</Text>
            <View style={styles.types}>
              {(types.data ?? []).map((t) => {
                const b = lines.find((x) => x.key === t.id);
                const on = t.name === leaveType;
                const empty = b && !b.unpaid && b.available <= 0;
                return (
                  <Pressable
                    key={t.id}
                    onPress={() => setLeaveType(t.name)}
                    accessibilityRole="radio"
                    accessibilityState={{ selected: on }}
                    style={[
                      styles.type,
                      { borderColor: on ? c.primary : c.border, backgroundColor: on ? c.primarySoft : c.background, borderWidth: on ? 1.5 : 1 },
                    ]}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                      <Text numberOfLines={1} style={{ flex: 1, color: c.text, fontSize: 13, fontWeight: '600' }}>
                        {t.name}
                      </Text>
                      {t.code ? <Text style={{ color: c.muted, fontSize: 10.5, fontWeight: '700' }}>{t.code}</Text> : null}
                    </View>
                    <Text style={{ color: empty ? c.danger : b?.unpaid ? c.muted : c.primary, fontSize: 12, fontWeight: '700' }}>
                      {b?.unpaid ? 'Unpaid' : b ? `${b.available} left` : ' '}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
            {types.isSuccess && !types.data?.length ? (
              <Notice toneName="slate" icon="information-circle-outline">
                No leave types are set up for you yet. Ask HR to add them.
              </Notice>
            ) : types.data?.length && types.data.every(isLop) ? (
              <Notice toneName="gold" icon="information-circle-outline">
                Only unpaid Loss of Pay is set up for you. Ask HR to add paid leave types for your company or branch.
              </Notice>
            ) : null}
          </View>

          <DateField label="From *" value={from} minimumDate={earliestDate} onChange={pickFrom} />
          {half ? (
            <Text style={{ color: c.muted, fontSize: 12.5 }}>A half day is one date only.</Text>
          ) : (
            <DateField label="To *" value={to} minimumDate={from ? new Date(`${from}T00:00:00`) : earliestDate} onChange={setTo} />
          )}
          <Segments value={dayPart} options={DAY_PARTS.map((d) => ({ label: d, value: d }))} onChange={pickPart} />

          {from && to && to >= from && leaveType ? (
            <View style={[styles.summary, { backgroundColor: c.mutedBg }]}>
              <View style={{ alignItems: 'center', minWidth: 54 }}>
                <Text style={{ color: c.text, fontSize: 28, fontWeight: '800' }}>{checking || days == null ? '…' : days}</Text>
                <Text style={{ color: c.muted, fontSize: 11, fontWeight: '600' }}>working day{days === 1 ? '' : 's'}</Text>
              </View>
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={{ color: c.text, fontSize: 12.5, fontWeight: '600' }}>
                  {fmtRange(from, to)}
                  {half ? ` · ${dayPart.toLowerCase()}` : ''}
                </Text>
                {skipped > 0 ? (
                  <Text style={{ color: c.muted, fontSize: 12 }}>{daysText(skipped)} not counted (weekly off / holiday)</Text>
                ) : null}
                {balance && !balance.unpaid && days != null ? (
                  <Text style={{ color: balance.available - days < 0 ? c.danger : c.muted, fontSize: 12, fontWeight: '600' }}>
                    Balance after: {Math.max(0, balance.available - days)} of {balance.entitled}
                  </Text>
                ) : null}
              </View>
            </View>
          ) : null}

          {inRange.length ? (
            <Notice toneName="orange" icon="sunny-outline">
              {`Includes ${inRange.length === 1 ? 'a holiday' : `${inRange.length} holidays`} — not counted: ${inRange
                .map((h) => `${h.name} (${fmtDay(h.date, { year: false })})`)
                .join(', ')}`}
            </Notice>
          ) : null}

          {needsDoc && preview?.canApply ? (
            // longer leave of this type needs proof: say so next to the dates, the file is attached further down
            <Notice toneName="gold" icon="document-attach-outline">
              {preview.needsDocument && preview.message
                ? preview.message
                : `${leaveType} of more than ${daysText(attachAfter)} needs a supporting document, like a medical certificate. Please attach it below.`}
            </Notice>
          ) : null}

          {preview && !preview.canApply && preview.message ? (
            // not enough leave / too many days in a row: the server says why, as a note (not an error)
            <Notice toneName="gold" icon="information-circle-outline">
              {preview.message}
            </Notice>
          ) : null}

          {preview && preview.parts.length > 0 && (preview.clubbed || preview.lopDays > 0) ? (
            <Notice toneName="gold" icon="layers-outline">
              <Text style={{ color: tone(c, 'gold')[0], fontSize: 12.5, fontWeight: '700' }}>
                {preview.clubbed ? `Clubbed as ${preview.summary}` : `Loss of Pay: ${preview.summary}`}
              </Text>
              {preview.parts.map((p) => (
                <Text key={`${p.code}-${p.from}`} style={{ color: tone(c, 'gold')[0], fontSize: 12 }}>
                  {daysText(p.days)} · {p.leaveType} · {fmtRange(p.from, p.to)}
                  {p.paid ? '' : ' · unpaid'}
                </Text>
              ))}
            </Notice>
          ) : null}

          {problems.map((p) => (
            <Notice key={p}>{p}</Notice>
          ))}
        </DashPanel>

        <DashPanel>
          <StepTitle n={2} title="Reason" />
          <Select
            label="Category *"
            value={reasonCategory}
            onChange={setReasonCategory}
            options={reasons.data ?? []}
            placeholder={reasons.isLoading ? 'Loading…' : 'Choose a reason'}
          />
          <Field
            label="Description *"
            value={description}
            onChangeText={setDescription}
            multiline
            placeholder="Tell your approvers why you need this leave"
          />
        </DashPanel>

        <DashPanel>
          <StepTitle n={3} title="While you're away" hint={docRequired ? 'Document required' : 'Optional'} />
          <Field label="Contact during leave" value={contact} onChangeText={setContact} placeholder="Phone or e-mail" />
          <Field label="Location during leave" value={location} onChangeText={setLocation} placeholder="City / out of station" />
          <Select
            label="Hand over to"
            value={handoverTo}
            onChange={setHandoverTo}
            options={(team.data ?? []).map((m) => ({ label: m.designation ? `${m.name} · ${m.designation}` : m.name, value: m.name }))}
            placeholder={team.isLoading ? 'Loading…' : team.data?.length ? 'Choose a colleague' : 'No colleagues found'}
          />
          <Field label="Handover notes" value={handoverNotes} onChangeText={setHandoverNotes} multiline placeholder="Open work, calls, deliverables" />
          <View style={{ gap: 8 }}>
            <Text style={{ color: c.text, fontWeight: '600', fontSize: 14 }}>Supporting documents{docRequired ? ' *' : ''}</Text>
            {files.length ? (
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                {files.map((f, i) => (
                  <View key={`${f.name}-${i}`} style={[styles.file, { backgroundColor: c.mutedBg }]}>
                    <Text numberOfLines={1} style={{ color: c.text, fontSize: 12, flexShrink: 1 }}>
                      {f.name}
                    </Text>
                    <Pressable hitSlop={8} onPress={() => setFiles(files.filter((_, j) => j !== i))} accessibilityLabel={`Remove ${f.name}`}>
                      <Ionicons name="close" size={14} color={c.muted} />
                    </Pressable>
                  </View>
                ))}
              </View>
            ) : null}
            <Button title="Attach file" variant="outline" size="sm" icon="attach-outline" onPress={pickFiles} />
            <Text style={{ color: needsDoc ? c.danger : c.muted, fontSize: 12 }}>
              {needsDoc
                ? 'Please attach a supporting document, like a medical certificate.'
                : 'PDF, JPG or PNG · up to 5 MB each · 10 files'}
            </Text>
          </View>
        </DashPanel>

        <View style={[styles.route, { backgroundColor: c.mutedBg }]}>
          <Ionicons name="git-commit-outline" size={16} color={c.primary} />
          <Text style={{ flex: 1, color: c.muted, fontSize: 12.5 }}>
            <Text style={{ color: c.text, fontWeight: '700' }}>Approval: </Text>
            {steps.map((s) => `${s.label} (${s.who})`).join(' → ')}
          </Text>
        </View>

        <ErrorText>{error}</ErrorText>
        <Button
          title={submit.isPending ? 'Sending…' : 'Send for approval'}
          onPress={() => {
            setError('');
            submit.mutate();
          }}
          loading={submit.isPending}
          disabled={!ready}
        />
      </Page>
    </>
  );
}

const styles = StyleSheet.create({
  stepNo: { width: 24, height: 24, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  types: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  type: { flexBasis: '47%', flexGrow: 1, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 10, gap: 2 },
  summary: { flexDirection: 'row', alignItems: 'center', gap: 14, borderRadius: 14, padding: 12 },
  notice: { flexDirection: 'row', gap: 8, borderRadius: 12, padding: 10 },
  file: { flexDirection: 'row', alignItems: 'center', gap: 6, borderRadius: 999, paddingVertical: 5, paddingLeft: 10, paddingRight: 8, maxWidth: '100%' },
  route: { flexDirection: 'row', alignItems: 'center', gap: 8, borderRadius: 14, padding: 12 },
});
