import * as DocumentPicker from 'expo-document-picker';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Alert, Linking, Pressable, Text, View } from 'react-native';
import { getMyRecord } from '@/api/auth';
import { resolveApiUrl } from '@/api/documents';
import {
  applyForResignation,
  getResignation,
  getResignationReasons,
  recalledResignationId,
  rememberResignationId,
} from '@/api/resignation';
import { ActiveExit, ClosedExit, ExitHistory } from '@/features/self/ExitRecords';
import { errorMessage } from '@/lib/api';
import { Button, Card, ErrorText, Field, Loading, Muted, Row } from '@/ui/components';
import { fmtDate } from '@/ui/format';
import { Badge, DateField, Header, Page, Select, toISODate } from '@/ui/kit';
import { Sheet } from '@/ui/Sheet';
import { useColors } from '@/ui/theme';
import { userById, useCurrentUser } from '@/web/features/auth/data/auth-session';
import {
  ACTIVE_STAGES,
  addDays,
  myExit,
  myExitHistory,
  RESIGNATION_REASONS,
  todayISO,
  useExitRequests,
} from '@/web/features/exit/data/exit-data';

const LETTER_TYPES = ['application/pdf', 'image/jpeg', 'image/png'];
const LETTER_MAX_BYTES = 5 * 1024 * 1024;

/** A resignation from the API is "open" until it is rejected, withdrawn or closed (same rule as the web). */
const apiIsOpen = (r) => !!r && !/reject|withdraw|complet|retain|cancel/i.test(r.status);

/** The web's resignationErrorMessage. */
function applyError(e) {
  const status = e?.response?.status;
  if (status === 409 && !e?.response?.data?.detail) return 'You already have an active resignation.';
  return errorMessage(e, 'Could not submit resignation');
}

function ResignationStatus({ r }) {
  const c = useColors();
  const letterUrl = resolveApiUrl(r.letter?.url);
  return (
    <>
      <Card>
        <Text style={{ color: c.text, fontWeight: '700', fontSize: 16 }}>
          My Resignation{r.code ? ` · ${r.code}` : ''}
        </Text>
        <Badge label={r.status} />
      </Card>
      <Card style={{ gap: 0 }}>
        <Row label="Reason" value={r.reason} />
        <Row label="Requested last working day" value={r.requestedLwd ? fmtDate(r.requestedLwd) : undefined} />
        <Row label="Applied on" value={r.submittedAt ? fmtDate(r.submittedAt) : undefined} />
        <Row label="Reporting manager" value={r.managerName} />
        <Row label="Manager approval" value={r.managerStatus} />
        <Row label="Manager remarks" value={r.managerRemarks} />
        <Row label="HR clearance" value={r.hrStatus} />
        <Row label="HR remarks" value={r.hrRemarks} />
        <Row label="Notice period" value={r.noticeDays != null ? `${r.noticeDays} days` : undefined} />
        <Row label="Notice" value={r.noticeStart ? `${fmtDate(r.noticeStart)} → ${fmtDate(r.noticeEnd)}` : undefined} />
        <Row label="Final last working day" value={r.finalLwd ? fmtDate(r.finalLwd) : undefined} />
        <Row label="Letter" value={letterUrl ? r.letter?.name || 'View letter' : 'Not attached'} />
      </Card>
      {r.note ? (
        <Card>
          <Text style={{ color: c.text, fontWeight: '600' }}>Note</Text>
          <Muted>{r.note}</Muted>
        </Card>
      ) : null}
      {letterUrl ? (
        <Pressable onPress={() => Linking.openURL(letterUrl)}>
          <Text style={{ color: c.primary }}>Open resignation letter ({r.letter?.name || 'View letter'})</Text>
        </Pressable>
      ) : null}
    </>
  );
}

function ProcessSteps({ manager }) {
  const c = useColors();
  const steps = [
    ['You submit', 'Your resignation is recorded and routed to your reporting manager.'],
    ['Manager review', `${manager} approves or rejects with a note.`],
    ['HR clearance', 'HR verifies finance dues, documents, project handover and assets.'],
    ['Notice period', 'HR sets your notice period in days — the countdown and your last working day appear here.'],
    ['Exit complete', 'Exit interview and full & final settlement close the record.'],
  ];
  return (
    <Card style={{ gap: 12 }}>
      <Text style={{ color: c.text, fontWeight: '700' }}>How the exit process works</Text>
      {steps.map(([title, text], i) => (
        <View key={title} style={{ flexDirection: 'row', gap: 10 }}>
          <Text style={{ color: c.primary, fontWeight: '800' }}>{i + 1}</Text>
          <View style={{ flex: 1 }}>
            <Text style={{ color: c.text, fontWeight: '600' }}>{title}</Text>
            <Muted style={{ fontSize: 12 }}>{text}</Muted>
          </View>
        </View>
      ))}
    </Card>
  );
}

function ApplyForm({ name, manager, onDone }) {
  const reasons = useQuery({ queryKey: ['resignation', 'reasons'], queryFn: getResignationReasons });
  const options = reasons.data?.length ? reasons.data : RESIGNATION_REASONS;
  const [reason, setReason] = useState('');
  const [lwd, setLwd] = useState(() => addDays(todayISO(), 30));
  const [note, setNote] = useState('');
  const [letter, setLetter] = useState(null);
  const [error, setError] = useState('');
  const apply = useMutation({
    mutationFn: () => applyForResignation({ reason, requestedLwd: lwd, note, letter }),
    onSuccess: async (r) => {
      if (r.id) await rememberResignationId(r.id);
      Alert.alert('Resignation', `Resignation submitted to ${manager}`);
      onDone(r);
    },
    onError: (e) => setError(applyError(e)),
  });
  const letterError = !letter
    ? ''
    : !LETTER_TYPES.includes(letter.type)
      ? 'Letter must be a PDF, JPG, JPEG or PNG file.'
      : letter.size > LETTER_MAX_BYTES
        ? 'Letter must be 5 MB or smaller.'
        : '';
  const valid = reason && note.trim().length > 10 && lwd && lwd >= todayISO() && !letterError;
  const pickLetter = async () => {
    const res = await DocumentPicker.getDocumentAsync({ type: LETTER_TYPES, copyToCacheDirectory: true });
    if (res.canceled) return;
    const a = res.assets[0];
    setError('');
    setLetter({ uri: a.uri, name: a.name, type: a.mimeType ?? 'application/pdf', size: a.size ?? 0 });
  };
  const submit = () => {
    setError('');
    Alert.alert(
      'Confirm resignation',
      `This sends your resignation to ${manager}. Requested last working day ${fmtDate(lwd)}.`,
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Submit resignation', style: 'destructive', onPress: () => apply.mutate() },
      ],
    );
  };
  return (
    <>
      <Card style={{ gap: 16 }}>
        <Muted>Submitting as {name}</Muted>
        <Select
          label="Reason *"
          value={reason}
          onChange={setReason}
          options={options.map((r) => ({ label: r, value: r }))}
          placeholder={reasons.isLoading ? 'Loading reasons…' : 'Select a reason'}
        />
        <DateField
          label="Requested last working day *"
          value={lwd}
          onChange={setLwd}
          minimumDate={new Date(`${toISODate(new Date())}T00:00:00`)}
        />
        <Field
          label="Resignation note *"
          value={note}
          onChangeText={setNote}
          multiline
          placeholder="Share the context of your decision and your handover plan…"
        />
        <Button
          title={letter ? `Letter: ${letter.name}` : 'Resignation letter (optional · PDF/JPG/PNG, max 5 MB)'}
          variant="outline"
          onPress={pickLetter}
        />
        {letter ? <Button title="Remove letter" variant="outline" onPress={() => setLetter(null)} /> : null}
        <ErrorText>{letterError || error}</ErrorText>
        <Button
          title={`Submit to ${manager}`}
          variant="danger"
          disabled={!valid}
          onPress={submit}
          loading={apply.isPending}
        />
      </Card>
      <ProcessSteps manager={manager} />
    </>
  );
}

/** Resignation & Exit (web /emp/resignation): the server resignation, then the web's exit workflow sections. */
export default function ResignationScreen() {
  const c = useColors();
  const qc = useQueryClient();
  const me = useCurrentUser();
  const all = useExitRequests();
  const active = myExit(all, me.id);
  const history = myExitHistory(all, me.id);
  const [applyOpen, setApplyOpen] = useState(false);
  const query = useQuery({
    queryKey: ['resignation', 'mine'],
    queryFn: async () => {
      const id = await recalledResignationId();
      if (!id) return null;
      try {
        return await getResignation(id);
      } catch (e) {
        if (e?.response?.status === 404) return null;
        throw e;
      }
    },
  });
  const record = useQuery({ queryKey: ['me', 'record'], queryFn: () => getMyRecord() });
  const manager =
    query.data?.managerName ||
    (record.data?.record ?? record.data)?.reporting_manager?.name ||
    userById(me.managerId)?.name ||
    'your reporting manager';
  const apiOpen = apiIsOpen(query.data);
  const openRequest = active && ACTIVE_STAGES.includes(active.stage) ? active : null;
  const closed = active && (active.stage === 'Exit Completed' || active.stage === 'Retained');
  const busy = Boolean(openRequest) || apiOpen;

  return (
    <Page onRefresh={() => query.refetch()} refreshing={query.isRefetching}>
      <Header title="Resignation & Exit" />
      <Muted>
        {openRequest
          ? 'Track your resignation through manager approval, HR clearance and your notice period.'
          : 'Apply for resignation here. It goes to your reporting manager first, then to HR for clearance, then your notice period.'}
      </Muted>
      <Button
        title="Apply for resignation"
        disabled={busy || query.isLoading}
        onPress={() => setApplyOpen(true)}
      />
      {busy ? <Muted style={{ fontSize: 12 }}>A resignation is already in progress.</Muted> : null}

      {query.isLoading ? (
        <Loading />
      ) : query.error ? (
        <ErrorText>{errorMessage(query.error, 'Could not load your resignation.')}</ErrorText>
      ) : query.data ? (
        <ResignationStatus r={query.data} />
      ) : null}

      {query.isLoading || apiOpen ? null : openRequest ? (
        <ActiveExit key={openRequest.id} request={openRequest} me={me} />
      ) : closed ? (
        <ClosedExit request={active} />
      ) : (
        <Card>
          <Text style={{ color: c.text, fontWeight: '700' }}>No resignation in progress</Text>
          <Muted>
            Your reporting manager is {manager}. When you apply, HR may open a retention discussion before the exit
            proceeds; if you complete the exit and return within the continuity window, your original joining date is
            kept.
          </Muted>
          <Button title="Apply for resignation" variant="outline" onPress={() => setApplyOpen(true)} />
        </Card>
      )}

      <ExitHistory rows={history} />

      <Sheet
        visible={applyOpen}
        title="Apply for resignation"
        hint={`Goes to ${manager} for approval, then HR clearance.`}
        onClose={() => setApplyOpen(false)}>
        {applyOpen ? (
          <ApplyForm
            name={me.name}
            manager={manager}
            onDone={(r) => {
              setApplyOpen(false);
              qc.setQueryData(['resignation', 'mine'], r);
            }}
          />
        ) : null}
      </Sheet>
    </Page>
  );
}
