/**
 * My Warnings (web /emp/warnings, MyWarningsView): the employee's own warnings. They can read each one, download the
 * letter, acknowledge receipt (once) and send HR an explanation with documents while the warning is active.
 */
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Alert, Text, View } from 'react-native';
import { pickPromotionFiles } from '@/api/movements';
import {
  acknowledgeWarning,
  explainWarning,
  getMyWarning,
  getMyWarnings,
  openWarningFile,
  openWarningLetter,
} from '@/api/warnings';
import { Fact, FactBand, Quote, StatusPill, dayText } from '@/features/exit/exitKit';
import { StoredFile, useFileAction } from '@/features/requests/requestKit';
import { DashPanel } from '@/features/self/DashboardSections';
import { EmptyNote, Pill, StatTile, TileGrid } from '@/features/self/leaveKit';
import { errorMessage } from '@/lib/api';
import { Button, ErrorText, Field, Loading } from '@/ui/components';
import { Header, Page } from '@/ui/kit';
import { useColors } from '@/ui/theme';

const FINAL = 'Level 3 (final)';
const STATUS_TONE = { Effective: 'red', Escalated: 'gold', Closed: 'green' };
const FILE_KINDS = [
  { kind: 'evidence', label: 'Evidence' },
  { kind: 'explanation', label: 'Your documents' },
];
const joined = (...parts) => parts.filter(Boolean).join(': ');

function Small({ children, strong }) {
  const c = useColors();
  return (
    <Text style={{ color: strong ? c.text : c.muted, fontSize: strong ? 14 : 12.5, fontWeight: strong ? '700' : '400', lineHeight: 18 }}>
      {children}
    </Text>
  );
}

function WarningDetail({ id }) {
  const qc = useQueryClient();
  const query = useQuery({ queryKey: ['warnings', id], queryFn: () => getMyWarning(id) });
  const [comment, setComment] = useState('');
  const [draft, setDraft] = useState(null); // null: not edited, shows what was sent before
  const [files, setFiles] = useState([]);
  const [problem, setProblem] = useState('');
  const w = query.data;
  const done = (message, after) => {
    qc.setQueryData(['warnings', id], after);
    qc.invalidateQueries({ queryKey: ['warnings', 'mine'] });
    Alert.alert('My Warnings', message);
  };
  const failed = (e) => Alert.alert('My Warnings', errorMessage(e));
  const acknowledge = useMutation({
    mutationFn: () => acknowledgeWarning(id, comment.trim() || null),
    onSuccess: (after) => done('Acknowledgement recorded; HR has been notified.', after),
    onError: failed,
  });
  const text = draft ?? w?.explanation ?? '';
  const explain = useMutation({
    mutationFn: () => explainWarning(id, text.trim(), files),
    onSuccess: (after) => {
      setFiles([]);
      setDraft(null);
      done('Explanation sent to HR.', after);
    },
    onError: failed,
  });
  const send = () => {
    const short = text.trim().length < 10;
    setProblem(short ? 'Write your explanation (at least 10 characters).' : '');
    if (!short) explain.mutate();
  };
  const pick = async () => {
    try {
      setFiles(await pickPromotionFiles(files));
    } catch (e) {
      failed(e);
    }
  };

  if (!w)
    return query.error ? <ErrorText>{errorMessage(query.error, 'Could not load the warning.')}</ErrorText> : <Loading />;
  const busy = acknowledge.isPending || explain.isPending;
  return (
    <View style={{ gap: 14 }}>
      <FactBand>
        <Fact wide label="Incident details" value={w.description} />
        <Fact wide label="Improvement plan" value={w.improvement_plan} />
        <Fact label="Review date" value={dayText(w.review_date)} />
        <Fact label="Valid until" value={dayText(w.expires_on)} />
        <Fact wide label="If it recurs" value={w.escalation_note} />
        <Fact label="Acknowledged" value={w.acknowledged ? dayText(w.acknowledged_at || w.acknowledged_on) : 'Not yet'} />
        <Fact
          wide
          label="Last review"
          value={w.review_outcome ? joined(`${w.review_outcome} (${dayText(w.reviewed_on)})`, w.review_note) : null}
        />
        <Fact wide label="Closed" value={w.closed_on ? joined(dayText(w.closed_on), w.closure_note) : null} />
        <Fact label="Replaced by" value={w.escalated_to_id} />
      </FactBand>

      {FILE_KINDS.map(({ kind, label }) => {
        const list = (w.files ?? []).filter((f) => f.kind === kind);
        return list.length ? (
          <View key={kind} style={{ gap: 6 }}>
            <Small strong>{label}</Small>
            {list.map((f) => (
              <StoredFile key={f.id} file={{ name: f.file_name }} onOpen={() => openWarningFile(id, f)} />
            ))}
          </View>
        ) : null;
      })}

      {!w.acknowledged && w.status !== 'Closed' ? (
        <View style={{ gap: 8 }}>
          <Small strong>Acknowledge receipt</Small>
          <Small>
            Acknowledging confirms you have received and read the letter; it does not mean you agree with it. You can still
            send your explanation below.
          </Small>
          <Field value={comment} onChangeText={setComment} multiline maxLength={2000} placeholder="Comment (optional)" />
          <Button title="Acknowledge" loading={acknowledge.isPending} disabled={busy} onPress={() => acknowledge.mutate()} />
        </View>
      ) : null}

      {w.status === 'Effective' ? (
        <View style={{ gap: 8 }}>
          <Small strong>{w.explanation ? 'Update your explanation' : 'Submit your explanation'}</Small>
          {w.explanation_at ? <Small>Last sent {dayText(w.explanation_at)}</Small> : null}
          <Field
            value={text}
            onChangeText={setDraft}
            multiline
            maxLength={5000}
            placeholder="Your side of what happened, and anything HR should consider"
          />
          <Button
            title={files.length ? `Attach documents · ${files.length} selected` : 'Attach documents'}
            variant="outline"
            icon="attach-outline"
            disabled={busy}
            onPress={pick}
          />
          <Small>PDF, JPG or PNG, 5 MB each, up to 5.</Small>
          {files.map((f) => (
            <Small key={`${f.name}-${f.size}`}>📎 {f.name}</Small>
          ))}
          {files.length ? (
            <Button title="Remove files" size="sm" variant="outline" disabled={busy} onPress={() => setFiles([])} />
          ) : null}
          {problem ? <ErrorText>{problem}</ErrorText> : null}
          <Button title="Send to HR" loading={explain.isPending} disabled={busy} onPress={send} />
        </View>
      ) : w.explanation ? (
        <View style={{ gap: 6 }}>
          <Small strong>Your explanation · {dayText(w.explanation_at)}</Small>
          <Quote>{w.explanation}</Quote>
        </View>
      ) : null}
    </View>
  );
}

function WarningCard({ w }) {
  const [open, setOpen] = useState(false);
  const [busy, openLetter] = useFileAction('Warning letter', () => openWarningLetter(w.id));
  const waiting = w.status === 'Effective' && !w.acknowledged;
  return (
    <DashPanel>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6 }}>
        <Pill toneName={w.severity === FINAL ? 'red' : w.severity === 'Level 2' ? 'gold' : 'slate'}>{w.severity}</Pill>
        <StatusPill status={w.status} label={w.status === 'Effective' ? 'Active' : w.status} tones={STATUS_TONE} />
        {waiting ? <Pill toneName="red">Please acknowledge</Pill> : null}
      </View>
      <Small strong>{[w.type, w.category].filter(Boolean).join(' · ')}</Small>
      <Small>
        {[w.letter_ref, w.incident_date && `Incident ${dayText(w.incident_date)}`].filter(Boolean).join(' · ')}
        {`\nIssued ${dayText(w.issued_on)}${w.issued_by ? ` by ${w.issued_by}` : ''}`}
      </Small>
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <View style={{ flex: 1 }}>
          <Button title="Letter" size="sm" variant="outline" icon="download-outline" loading={busy} onPress={openLetter} />
        </View>
        <View style={{ flex: 1 }}>
          <Button title={open ? 'Hide details' : 'View details'} size="sm" variant="outline" onPress={() => setOpen(!open)} />
        </View>
      </View>
      {open ? <WarningDetail id={w.id} /> : null}
    </DashPanel>
  );
}

export default function MyWarningsScreen() {
  const c = useColors();
  const qc = useQueryClient();
  const query = useQuery({ queryKey: ['warnings', 'mine'], queryFn: getMyWarnings });
  const items = query.data?.items ?? [];
  const summary = query.data?.summary;
  return (
    <>
      <Header title="My Warnings" />
      <Page onRefresh={() => qc.invalidateQueries({ queryKey: ['warnings'] })} refreshing={query.isRefetching}>
        <Text style={{ color: c.muted, fontSize: 13.5, lineHeight: 19 }}>
          Warnings issued to you, with the letter, the improvement plan and the review date. Please acknowledge each warning;
          you may also send HR your explanation.
        </Text>
        {query.isLoading ? (
          <Loading />
        ) : query.error ? (
          <ErrorText>{errorMessage(query.error, 'Could not load your warnings.')}</ErrorText>
        ) : (
          <>
            <TileGrid>
              <StatTile icon="alert-circle-outline" label="Active" value={summary?.active} />
              <StatTile icon="create-outline" label="To acknowledge" value={summary?.pending_acknowledgement} />
              <StatTile icon="warning-outline" label="Final warnings" value={summary?.final} />
            </TileGrid>
            {items.length ? (
              items.map((w) => <WarningCard key={w.id} w={w} />)
            ) : (
              <DashPanel>
                <EmptyNote icon="checkmark-circle-outline" title="No warnings" text="You have no warnings on record." />
              </DashPanel>
            )}
          </>
        )}
      </Page>
    </>
  );
}
