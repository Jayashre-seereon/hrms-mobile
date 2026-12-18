/**
 * Apply for resignation (web My Resignation → Apply for resignation). Reason from GET /resignations/reasons (the
 * server refuses any other value), requested last working day (today or later), a note of more than 10 characters and
 * an optional letter. Before it is sent, the mail to the first approver is shown prefilled and can be edited; then
 * POST /resignations/apply. Not while another resignation is open.
 */
import Ionicons from '@expo/vector-icons/Ionicons';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import * as DocumentPicker from 'expo-document-picker';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { getMyRecord } from '@/api/auth';
import { getExitFlow, getMyResignations } from '@/api/careerExit';
import { LETTER_TYPES, applyForResignation, getResignationReasons, letterProblem, resignationError } from '@/api/resignation';
import { ExitRoute, MailFields, Notice, PersonRow, StepTitle, dayText, rolesText, todayIso } from '@/features/exit/exitKit';
import { DashPanel } from '@/features/self/DashboardSections';
import { dayDiff, isoOf } from '@/features/self/leaveKit';
import { errorMessage } from '@/lib/api';
import { Button, ErrorText, Field } from '@/ui/components';
import { DateField, Header, Page, Select } from '@/ui/kit';
import { Sheet } from '@/ui/Sheet';
import { useColors } from '@/ui/theme';
import { useCurrentUser } from '@/web/features/auth/data/auth-session';

const MIN_NOTE = 11; // the web asks for more than 10 characters
const in30Days = () => isoOf(new Date(Date.now() + 30 * 86_400_000));

export default function ApplyResignationScreen() {
  const c = useColors();
  const router = useRouter();
  const qc = useQueryClient();
  const me = useCurrentUser();
  const reasons = useQuery({ queryKey: ['resignation', 'reasons'], queryFn: getResignationReasons });
  const mine = useQuery({ queryKey: ['resignation', 'mine'], queryFn: getMyResignations });
  const flow = useQuery({ queryKey: ['career-exit', 'flow'], queryFn: getExitFlow, retry: false });
  const record = useQuery({ queryKey: ['me', 'record'], queryFn: () => getMyRecord(), retry: false });
  const rec = record.data?.record ?? record.data;
  const manager = rec?.reporting_manager?.name || '';

  const [reason, setReason] = useState('');
  const [lwd, setLwd] = useState(in30Days);
  const [note, setNote] = useState('');
  const [letter, setLetter] = useState(null);
  const [mail, setMail] = useState(null); // the confirm sheet is open while there is a mail draft
  const [error, setError] = useState('');

  const latest = mine.data?.[0];
  const busy = latest?.status === 'Pending' || latest?.status === 'Approved';
  const options = reasons.data ?? [];
  const letterError = letterProblem(letter);
  const noteLength = note.trim().length;
  const days = lwd ? dayDiff(lwd) : null;
  const valid = !busy && reason && noteLength >= MIN_NOTE && lwd && lwd >= todayIso() && !letterError;
  const firstApprovers = rolesText(flow.data?.steps?.find((s) => s.key === 'first-approval')?.roles);

  const submit = useMutation({
    mutationFn: () =>
      applyForResignation({ reason, requestedLwd: lwd, note, letter, emailSubject: mail.subject, emailMessage: mail.body }),
    onSuccess: (saved) => {
      setMail(null);
      qc.invalidateQueries({ queryKey: ['resignation'] });
      Alert.alert(
        'Resignation',
        `Resignation ${saved?.resignation_code ?? ''} submitted for approval.`.replace('  ', ' '),
      );
      if (router.canGoBack()) router.back();
      else router.replace('/resignation');
    },
    onError: (e) => {
      setMail(null);
      setError(resignationError(e, 'Could not submit the resignation.'));
    },
  });

  async function pickLetter() {
    const res = await DocumentPicker.getDocumentAsync({ type: LETTER_TYPES, copyToCacheDirectory: true });
    if (res.canceled) return;
    const a = res.assets[0];
    setError('');
    setLetter({ uri: a.uri, name: a.name, mimeType: a.mimeType, size: a.size ?? 0, file: a.file });
  }

  // Web openConfirm: the mail to the first approver, written from the form.
  const openConfirm = () => {
    setError('');
    setMail({
      subject: `Resignation request - ${me.name}`,
      body: [
        'I am writing to formally submit my resignation.',
        `Reason for leaving: ${reason}.\nMy requested last working day is ${dayText(lwd)}.`,
        note.trim(),
        'I will ensure a smooth handover of my responsibilities. Kindly review my request and let me know the next steps.',
      ].join('\n\n'),
    });
  };

  return (
    <>
      <Header title="Apply for resignation" />
      <Page>
        {busy ? (
          <Notice toneName="gold" icon="information-circle-outline">
            {`A resignation is already in progress (${latest.request_no}). You can apply again once it is closed.`}
          </Notice>
        ) : null}

        <DashPanel>
          <StepTitle n={1} title="Resignation details" />
          <View style={[styles.who, { backgroundColor: c.mutedBg }]}>
            <PersonRow name={me.name} sub={manager ? `Reporting manager · ${manager}` : 'Submitting as yourself'} />
          </View>
          <Select
            label="Reason *"
            value={reason}
            onChange={setReason}
            options={options.map((r) => ({ label: r, value: r }))}
            placeholder={reasons.isLoading ? 'Loading reasons…' : 'Select a reason'}
          />
          {reasons.error ? (
            <ErrorText>{errorMessage(reasons.error, 'Could not load the resignation reasons.')}</ErrorText>
          ) : reasons.isSuccess && !options.length ? (
            <Notice toneName="slate">HR has not set up any resignation reasons yet.</Notice>
          ) : null}
          <DateField
            label="Requested last working day *"
            value={lwd}
            onChange={setLwd}
            minimumDate={new Date(`${todayIso()}T00:00:00`)}
          />
          {lwd ? (
            <Text style={{ color: lwd < todayIso() ? c.danger : c.muted, fontSize: 12.5, marginTop: -6 }}>
              {lwd < todayIso()
                ? 'Choose today or a later date.'
                : days === 0
                  ? 'That is today.'
                  : `${dayText(lwd, { weekday: true })} · ${days} day${days === 1 ? '' : 's'} from today`}
            </Text>
          ) : null}
        </DashPanel>

        <DashPanel>
          <StepTitle n={2} title="Resignation note" hint={`${Math.min(noteLength, MIN_NOTE)}/${MIN_NOTE} characters`} />
          <Field
            value={note}
            onChangeText={setNote}
            multiline
            placeholder="Share the context of your decision and your handover plan…"
          />
          {noteLength > 0 && noteLength < MIN_NOTE ? (
            <Text style={{ color: c.danger, fontSize: 12.5, marginTop: -6 }}>Write a little more: at least {MIN_NOTE} characters.</Text>
          ) : null}
        </DashPanel>

        <DashPanel>
          <StepTitle n={3} title="Resignation letter" hint="Optional" />
          {letter ? (
            <View style={[styles.file, { backgroundColor: c.mutedBg }]}>
              <Ionicons name="document-attach-outline" size={14} color={c.primary} />
              <Text numberOfLines={1} style={{ color: c.text, fontSize: 12.5, flexShrink: 1 }}>
                {letter.name}
              </Text>
              <Pressable hitSlop={8} onPress={() => setLetter(null)} accessibilityLabel={`Remove ${letter.name}`}>
                <Ionicons name="close" size={15} color={c.muted} />
              </Pressable>
            </View>
          ) : null}
          <Button
            title={letter ? 'Choose another file' : 'Attach letter'}
            variant="outline"
            size="sm"
            icon="attach-outline"
            onPress={pickLetter}
          />
          <Text style={{ color: letterError ? c.danger : c.muted, fontSize: 12 }}>
            {letterError || 'PDF, JPG or PNG · up to 5 MB'}
          </Text>
        </DashPanel>

        <DashPanel title="What happens next">
          <ExitRoute flow={flow.data} />
        </DashPanel>

        <ErrorText>{error}</ErrorText>
        <Button title="Review and submit" icon="paper-plane-outline" disabled={!valid} onPress={openConfirm} />
      </Page>

      <Sheet
        visible={!!mail}
        title="Confirm resignation"
        hint={`This sends your resignation for approval and mails your first approver. Requested last working day ${dayText(lwd)}. You can edit the mail below before it is sent.`}
        action={submit.isPending ? 'Submitting…' : 'Submit resignation'}
        disabled={submit.isPending || !mail?.subject.trim() || !mail?.body.trim()}
        onAction={() => submit.mutate()}
        onClose={() => (submit.isPending ? null : setMail(null))}>
        {mail ? <MailFields mail={mail} onChange={setMail} to={firstApprovers || 'Your first approver'} /> : null}
      </Sheet>
    </>
  );
}

const styles = StyleSheet.create({
  who: { borderRadius: 14, padding: 12 },
  file: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderRadius: 999,
    paddingVertical: 6,
    paddingLeft: 10,
    paddingRight: 8,
    alignSelf: 'flex-start',
    maxWidth: '100%',
  },
});
