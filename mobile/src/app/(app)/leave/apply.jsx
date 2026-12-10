import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import * as DocumentPicker from 'expo-document-picker';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Alert, Pressable, Text, View } from 'react-native';
import {
  applyForLeave,
  DAY_PARTS,
  getMyBalances,
  loadEmployeeLeaveTypes,
  loadReasonCategories,
  loadTeamMembers,
  previewLeaveClubbing,
  validateApplication,
} from '@/api/leave';
import { ClubbingPreview } from '@/features/self/LeaveParts';
import { errorMessage } from '@/lib/api';
import { displayName, useSession } from '@/store/session';
import { Button, Card, ErrorText, Field, Muted } from '@/ui/components';
import { DateField, Header, Page, Segments, Select } from '@/ui/kit';
import { useColors } from '@/ui/theme';
const MAX_FILES = 10;
const MAX_SIZE = 5 * 1024 * 1024;
const ALLOWED = ['application/pdf', 'image/jpeg', 'image/jpg', 'image/png'];
export default function ApplyLeaveScreen() {
  const c = useColors();
  const me = useSession((s) => s.me);
  const router = useRouter();
  const qc = useQueryClient();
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
  // Backend validation while the form is filled (POST /leave/applications/validate), debounced like the web.
  const [check, setCheck] = useState(null);
  useEffect(() => {
    if (!leaveType || !from || !to) {
      setCheck(null);
      return;
    }
    const timer = setTimeout(() => {
      validateApplication({ leave_type: leaveType, from_date: from, to_date: to, day_part: dayPart })
        .then(setCheck)
        .catch(() => setCheck(null));
    }, 300);
    return () => clearTimeout(timer);
  }, [leaveType, from, to, dayPart]);
  // CL / EL clubbing preview (GET /leave-requests/clubbing/preview), as in the web: which leave types the dates are
  // deducted from. `clubError` is the server's reason (422) when the leave cannot be applied at all.
  const [clubPreview, setClubPreview] = useState(null);
  const [clubError, setClubError] = useState('');
  useEffect(() => {
    if (!leaveType || !from || !to || to < from) {
      setClubPreview(null);
      setClubError('');
      return;
    }
    let active = true;
    const timer = setTimeout(async () => {
      try {
        const preview = await previewLeaveClubbing({ leaveType, from, to, dayPart });
        if (!active) return;
        setClubPreview(preview);
        setClubError('');
      } catch (err) {
        if (!active) return;
        const d = err?.response?.data?.detail;
        setClubPreview(null);
        // Only a validation answer (422) is a reason to show; anything else just hides the preview.
        setClubError(
          err?.response?.status === 422 ? (Array.isArray(d) && d[0]?.msg) || (typeof d === 'string' ? d : '') : '',
        );
      }
    }, 300);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [leaveType, from, to, dayPart]);
  // The clubbing preview is the authority on balance: a short balance is not an error when the extra days are clubbed
  // (Earned Leave / Loss of Pay), and it carries the exact working-day count.
  const isBalanceError = (e) => /insufficient/i.test(String(e));
  const checkErrors = (check?.errors ?? []).map(String);
  const errors = clubPreview
    ? checkErrors.filter((e) => !isBalanceError(e))
    : clubError
      ? [clubError, ...checkErrors.filter((e) => !isBalanceError(e) && e !== clubError)]
      : checkErrors;
  const calendarDays =
    from && to && to >= from
      ? Math.round((new Date(`${to}T00:00:00`).getTime() - new Date(`${from}T00:00:00`).getTime()) / 86400000) + 1
      : 0;
  const approxDays = dayPart !== 'Full day' && calendarDays === 1 ? 0.5 : calendarDays;
  const days = clubPreview?.days || (typeof check?.days === 'number' ? check.days : approxDays);
  const selectedType = (types.data ?? []).find((t) => t.name === leaveType);
  const attachAfter = Number(selectedType?.attachmentAfterDays) || 0;
  const needsDoc = attachAfter > 0 && days > attachAfter && files.length === 0;
  // Server balances for the "· N available" hint of each leave type (optional, as in the web).
  const balances = useQuery({ queryKey: ['leave', 'balances'], queryFn: () => getMyBalances().catch(() => []) });
  const availableOf = (t) => {
    const same = (v) => String(v ?? '').trim().toLowerCase() === t.name.trim().toLowerCase();
    const line = (balances.data ?? []).find((b) =>
      [b.type, b.leave_type, b.name, b.code, b.leave_type_code, b.leave_type_name].some(same),
    );
    if (line?.available != null) return Number(line.available);
    if (line) return Math.max(0, Number(line.entitled ?? line.total ?? 0) - (line.used ?? 0) - (line.pending ?? 0));
    return Number(t.annual ?? 0);
  };
  const defaultReason = reasons.data?.[0]?.value;
  useEffect(() => {
    if (defaultReason) setReasonCategory((previous) => previous || defaultReason);
  }, [defaultReason]);
  const dateRangeValid = Boolean(from && to) && to >= from;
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
        // Clubbed: one request per leave type was created.
        const ids = res.clubbing.parts
          .map((p) => p.requestId)
          .filter(Boolean)
          .join(', ');
        Alert.alert('Leave', `Leave submitted and clubbed as ${res.clubbing.summary}${ids ? ` (${ids})` : ''}.`);
      } else {
        Alert.alert('Leave', `Leave request ${res?.id || ''} submitted successfully.`.replace('  ', ' '));
      }
      router.back();
    },
    onError: (err) => setError(errorMessage(err, 'Could not submit leave request.')),
  });
  function onSubmit() {
    setError('');
    if (!leaveType || !from || !to || !reasonCategory || !description.trim()) {
      return setError('Please complete all required fields.');
    }
    if (!dateRangeValid) return setError('Please select valid leave dates.');
    if (needsDoc) return setError(`Attach a supporting document for ${leaveType} beyond ${attachAfter} day(s).`);
    submit.mutate();
  }
  async function pickFiles() {
    const res = await DocumentPicker.getDocumentAsync({ type: ALLOWED, multiple: true, copyToCacheDirectory: true });
    if (res.canceled) return;
    const next = [...files];
    for (const a of res.assets) {
      if (a.mimeType && !ALLOWED.includes(a.mimeType)) {
        Alert.alert('Attachment', `${a.name}: Only PDF, JPG, JPEG and PNG are allowed.`);
        continue;
      }
      if (a.size && a.size > MAX_SIZE) {
        Alert.alert('Attachment', `${a.name}: Maximum file size is 5 MB.`);
        continue;
      }
      if (!next.some((f) => f.name === a.name && f.size === a.size)) {
        next.push({ uri: a.uri, name: a.name, mimeType: a.mimeType, size: a.size });
      }
    }
    if (next.length > MAX_FILES) Alert.alert('Attachment', 'You can attach a maximum of 10 documents.');
    setFiles(next.slice(0, MAX_FILES));
  }
  return (
    <>
      <Header title="Apply for leave" />
      <Page>
        <Muted>
          Submitted as {displayName(me)} — leave type, dates & day part, number of days, reason, supporting documents,
          contact and handover.
        </Muted>
        <Card style={{ gap: 14 }}>
          <Text style={{ color: c.text, fontWeight: '700' }}>1. Leave & dates</Text>
          <Select
            label="Leave type *"
            value={leaveType}
            onChange={setLeaveType}
            options={(types.data ?? []).map((t) => ({ label: `${t.name} · ${availableOf(t)} available`, value: t.name }))}
            placeholder={types.isLoading ? 'Loading…' : 'Choose leave type'}
          />
          {types.error ? <ErrorText>{errorMessage(types.error, 'Could not load leave types.')}</ErrorText> : null}
          <DateField
            label="From *"
            value={from}
            onChange={(v) => {
              setFrom(v);
              if (!to || to < v || dayPart !== 'Full day') setTo(v);
            }}
          />
          <DateField
            label="To *"
            value={to}
            onChange={(v) => {
              setTo(v);
              if (v !== from && dayPart !== 'Full day') setDayPart('Full day');
            }}
          />
          <View style={{ gap: 6 }}>
            <Text style={{ color: c.text, fontWeight: '600', fontSize: 14 }}>Day part</Text>
            <Segments
              value={dayPart}
              options={DAY_PARTS.map((d) => ({ label: d, value: d }))}
              onChange={(v) => {
                setDayPart(v);
                if (v !== 'Full day' && from) setTo(from);
              }}
            />
          </View>
          {days > 0 ? (
            <Muted>
              {days} working day(s) · weekly offs & holidays excluded
              {dayPart !== 'Full day' ? ' · half day' : ''}
            </Muted>
          ) : null}
          <ClubbingPreview preview={clubPreview} />
          {errors.map((e, i) => (
            <ErrorText key={`e${i}`}>{e}</ErrorText>
          ))}
          {check?.warnings?.map((w, i) => (
            <Text key={`w${i}`} style={{ color: c.warning, fontSize: 14 }}>
              {String(w)}
            </Text>
          ))}
        </Card>

        <Card style={{ gap: 14 }}>
          <Text style={{ color: c.text, fontWeight: '700' }}>2. Reason & supporting documents</Text>
          <Select
            label="Reason category *"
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
            placeholder="Reason for the leave"
          />
          <Field
            label="Contact during leave"
            value={contact}
            onChangeText={setContact}
            placeholder="Phone / e-mail reachable during leave"
          />
          <Field
            label="Location during leave"
            value={location}
            onChangeText={setLocation}
            placeholder="City / out of station"
          />
        </Card>

        <Card style={{ gap: 14 }}>
          <Text style={{ color: c.text, fontWeight: '700' }}>3. Availability & handover</Text>
          <Select
            label="Handover to"
            value={handoverTo}
            onChange={setHandoverTo}
            options={(team.data ?? []).map((m) => ({
              label: m.designation ? `${m.name} · ${m.designation}` : m.name,
              value: String(m.id),
            }))}
            placeholder="Optional"
          />
          <Field label="Handover notes" value={handoverNotes} onChangeText={setHandoverNotes} multiline />
        </Card>

        <Card style={{ gap: 10 }}>
          <Text style={{ color: c.text, fontWeight: '600', fontSize: 14 }}>
            Supporting documents{attachAfter > 0 ? ` (required beyond ${attachAfter} day(s))` : ''}
          </Text>
          {files.map((f, i) => (
            <View key={`${f.name}-${i}`} style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8 }}>
              <Muted style={{ flex: 1 }}>{f.name}</Muted>
              <Pressable onPress={() => setFiles(files.filter((_, j) => j !== i))}>
                <Text style={{ color: c.danger }}>Remove</Text>
              </Pressable>
            </View>
          ))}
          <Button title="Attach file" variant="outline" onPress={pickFiles} />
          <Muted style={{ fontSize: 12 }}>
            {needsDoc
              ? `Supporting document required for ${leaveType} beyond ${attachAfter} day(s)`
              : 'PDF/JPG/JPEG/PNG · Maximum 5 MB each · Maximum 10 files'}
          </Muted>
        </Card>

        <ErrorText>{error}</ErrorText>
        <Button title="Submit request" onPress={onSubmit} loading={submit.isPending} />
      </Page>
    </>
  );
}
