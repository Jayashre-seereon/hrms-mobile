import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Alert, Linking, Pressable, Text, View } from 'react-native';
import { resolveApiUrl } from '@/api/documents';
import {
  acknowledgeMyPromotion,
  getMyMovements,
  issuedAttachments,
  openPromotionAttachment,
  pickPromotionFiles,
  queryMyPromotion,
  uploadQueryAttachments,
} from '@/api/movements';
import { EmployeeCases } from '@/features/self/EmployeeCases';
import { SampleNote } from '@/features/self/parts';
import { errorMessage } from '@/lib/api';
import { Button, Card, ErrorText, Field, Loading, Muted, Row } from '@/ui/components';
import { fmtDate } from '@/ui/format';
import { Badge, Header, ItemCard, Page } from '@/ui/kit';
import { useColors } from '@/ui/theme';
import { useCurrentEmployee } from '@/web/features/auth/data/emp-session';
const money = (v) => {
  const n = Number(v);
  return v === null || v === undefined || v === '' || !Number.isFinite(n) ? '—' : `₹${n.toLocaleString('en-IN')}`;
};
const accepted = (p) => ['ACCEPTED', 'ACKNOWLEDGED'].includes(p.employee_response);
const terminal = (p) => ['EFFECTIVE', 'CANCELLED'].includes(p.status);
const EMAIL_STATUS = {
  LETTER_SENT: 'Promotion letter emailed to your registered addresses.',
  LETTER_FAILED: 'Promotion letter email failed. Your letter is available above; HR can resend it.',
  SENT: 'Promotion email notification was accepted by the mail server.',
  FAILED: 'Promotion email could not be delivered. Please contact HR to confirm your email address.',
};
function PromotionCard({ p, onChanged }) {
  const c = useColors();
  const [asking, setAsking] = useState(false);
  const [draft, setDraft] = useState('');
  const [files, setFiles] = useState([]);
  const [error, setError] = useState('');
  const [details, setDetails] = useState(false);
  const queryPending = p.status === 'QUERY_RAISED';
  const isAccepted = accepted(p);
  const ack = useMutation({
    mutationFn: () => acknowledgeMyPromotion(String(p.id)),
    onSuccess: (data) => {
      Alert.alert(
        'Promotion',
        data?.email_status === 'LETTER_SENT'
          ? 'Promotion accepted and letter emailed to you'
          : 'Promotion accepted; letter email needs attention',
      );
      onChanged();
    },
    onError: (e) => Alert.alert('Promotion', errorMessage(e)),
  });
  const ask = useMutation({
    mutationFn: async () => {
      let attachments = [];
      if (files.length) {
        try {
          attachments = (await uploadQueryAttachments(String(p.id), files)).attachments ?? [];
        } catch (e) {
          throw new Error(errorMessage(e, 'Could not upload attachments'));
        }
      }
      return queryMyPromotion(String(p.id), { description: draft.trim(), attachments });
    },
    onSuccess: (data) => {
      Alert.alert(
        'Promotion',
        data?.email_status === 'SENT' ? 'Query sent to HR and email notification accepted' : 'Query saved, but email delivery failed',
      );
      setAsking(false);
      setDraft('');
      setFiles([]);
      onChanged();
    },
    onError: (e) => setError(errorMessage(e, 'Could not send the query.')),
  });
  const pickFiles = async () => setFiles(await pickPromotionFiles(files));
  const openFile = async (file) => {
    try {
      await openPromotionAttachment(String(p.id), file);
    } catch (e) {
      Alert.alert('Attachment', errorMessage(e, 'Could not open the file.'));
    }
  };
  const fileLink = (file, i) => (
    <Pressable key={`${file.url ?? file.name}-${i}`} onPress={() => openFile(file)}>
      <Text style={{ color: c.primary }}>📎 {file.name}</Text>
    </Pressable>
  );
  const issued = issuedAttachments(p);
  const letterUrl = resolveApiUrl(p.letter_file_url);
  const history = Array.isArray(p.query_history) ? p.query_history : [];
  return (
    <Card>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8 }}>
        <View style={{ flex: 1 }}>
          <Muted style={{ fontSize: 11 }}>
            {p.id} · Revision {p.revision || 1}
          </Muted>
          <Text style={{ color: c.text, fontWeight: '700', fontSize: 16 }}>
            {p.from_designation || 'Current designation'} → {p.to_designation}
          </Text>
          <Muted>
            {[p.purpose, p.effective_from && `Effective ${fmtDate(p.effective_from)}`].filter(Boolean).join(' · ')}
          </Muted>
        </View>
        <Badge label={queryPending ? 'QUERY_RAISED' : p.status || 'Pending'} />
      </View>
      <View>
        <Row label="New pay grade" value={p.to_grade || 'No change'} />
        <Row label="New annual CTC" value={p.to_ctc == null ? 'Not specified' : money(p.to_ctc)} />
        <Row
          label="Your response"
          value={isAccepted ? 'Accepted' : queryPending ? 'Query sent to HR' : 'Please respond'}
        />
      </View>
      <Muted>
        {queryPending
          ? 'Your query is with HR. We’ll show the reply here.'
          : isAccepted
            ? p.status === 'EFFECTIVE'
              ? 'Promotion is effective. Your profile and salary records have been updated.'
              : `Accepted. Profile and payroll update on ${p.effective_from ?? 'the effective date'}.`
            : 'Choose Accept promotion or Raise a query.'}
      </Muted>

      <Pressable onPress={() => setDetails(!details)} accessibilityState={{ expanded: details }}>
        <Text style={{ color: c.primary, fontWeight: '600' }}>
          {details ? '▾' : '▸'} Promotion letter, supporting files and query conversation
        </Text>
      </Pressable>
      {details ? (
        <View style={{ gap: 8 }}>
          <Muted>Reason: {p.basis || '—'}</Muted>
          {p.letter_body ? <Muted>{p.letter_body}</Muted> : null}
          {letterUrl ? (
            <Pressable onPress={() => Linking.openURL(letterUrl)}>
              <Text style={{ color: c.primary }}>Open attached letter</Text>
            </Pressable>
          ) : null}
          {issued.length ? <View style={{ gap: 4 }}>{issued.map(fileLink)}</View> : null}
          {history.map((q, i) => (
            <View key={i} style={{ borderWidth: 1, borderColor: c.border, borderRadius: 10, padding: 10, gap: 4 }}>
              <Muted style={{ fontSize: 12 }}>
                {q.type === 'QUERY' ? 'Your query' : 'HR response'}
                {q.at ? ` · ${new Date(q.at).toLocaleString()}` : ''}
              </Muted>
              <Text style={{ color: c.text }}>{q.description || q.reply}</Text>
              {Array.isArray(q.attachments) ? q.attachments.map(fileLink) : null}
            </View>
          ))}
          {(Array.isArray(p.history) ? p.history : []).some((h) => h.action === 'REVISED') ? (
            <Muted>HR revised this promotion. You are viewing revision {p.revision || 1}.</Muted>
          ) : null}
        </View>
      ) : null}

      {p.email_status ? (
        <Muted style={{ fontSize: 12 }}>
          {EMAIL_STATUS[p.email_status] ??
            'No successful employee email is recorded yet. HR can check the address and mail settings.'}
        </Muted>
      ) : null}
      {queryPending && history.length ? <Muted>Your query: {history[history.length - 1].description}</Muted> : null}
      {p.status === 'CANCELLED' ? (
        <ErrorText>This promotion was cancelled. Contact HR if you need more information.</ErrorText>
      ) : null}

      {!isAccepted && !queryPending && !terminal(p) ? (
        asking ? (
          <View style={{ gap: 10 }}>
            <Field
              label="What would you like HR to review?"
              value={draft}
              onChangeText={setDraft}
              multiline
              placeholder="Describe the issue or requested correction"
            />
            <Button
              title={files.length ? `Attach files · ${files.length} selected` : 'Attach files'}
              variant="outline"
              onPress={pickFiles}
            />
            <Muted style={{ fontSize: 12 }}>PDF or image files, up to 5 files and 5 MB each.</Muted>
            {files.map((file) => (
              <Muted key={`${file.name}-${file.size}`} style={{ fontSize: 12 }}>
                📎 {file.name}
              </Muted>
            ))}
            <ErrorText>{error}</ErrorText>
            <Button
              title="Submit query to HR"
              onPress={() => ask.mutate()}
              loading={ask.isPending}
              disabled={!draft.trim()}
            />
            <Button
              title="Cancel"
              variant="outline"
              onPress={() => {
                setAsking(false);
                setFiles([]);
              }}
            />
          </View>
        ) : (
          <View style={{ gap: 10 }}>
            <Button title="Accept promotion" onPress={() => ack.mutate()} loading={ack.isPending} />
            <Button
              title="Raise a query"
              variant="outline"
              onPress={() => {
                setError('');
                setAsking(true);
              }}
            />
          </View>
        )
      ) : null}
    </Card>
  );
}
/** Other movement lists returned by /emp/movements (transfers, warnings, …) shown generically. */
function OtherMovements({ data }) {
  const c = useColors();
  const lists = Object.entries(data).filter(([k, v]) => k !== 'promotions' && Array.isArray(v) && v.length);
  if (!lists.length) return null;
  return (
    <>
      {lists.map(([key, rows]) => (
        <View key={key} style={{ gap: 10 }}>
          <Text style={{ color: c.text, fontSize: 16, fontWeight: '600', textTransform: 'capitalize' }}>
            {key.replace(/_/g, ' ')}
          </Text>
          {rows.map((r, i) => (
            <ItemCard
              key={String(r.id ?? i)}
              title={r.title || r.type || r.reason || r.subject || r.to_branch || r.to_department || key}
              badge={<Badge label={r.status} />}
              lines={[
                r.from_branch || r.to_branch ? `${r.from_branch ?? '—'} → ${r.to_branch ?? '—'}` : null,
                r.description || r.remarks || r.note,
                (r.effective_from || r.date || r.created_at) && fmtDate(r.effective_from || r.date || r.created_at),
              ]}
            />
          ))}
        </View>
      ))}
    </>
  );
}
export default function MovementsScreen() {
  const c = useColors();
  const qc = useQueryClient();
  const me = useCurrentEmployee();
  const query = useQuery({ queryKey: ['movements', 'mine'], queryFn: getMyMovements });
  const promotions = query.data?.promotions ?? [];
  const refresh = () => qc.invalidateQueries({ queryKey: ['movements'] });
  const heading = { color: c.text, fontSize: 18, fontWeight: '700' };
  return (
    <Page onRefresh={() => query.refetch()} refreshing={query.isRefetching}>
      <Header title="My movements & letters" />
      <Text style={heading}>My Promotions{query.data ? ` (${promotions.length})` : ''}</Text>
      <Muted>Review your promotion, respond to HR, and follow the effective-date and payroll updates here.</Muted>
      {query.isLoading ? (
        <Loading />
      ) : query.error ? (
        <ErrorText>Could not load promotions: {errorMessage(query.error)}</ErrorText>
      ) : (
        <>
          {promotions.length === 0 ? <Muted>No promotions have been issued to you.</Muted> : null}
          {promotions.map((p) => (
            <PromotionCard key={String(p.id)} p={p} onChanged={refresh} />
          ))}
          <OtherMovements data={query.data ?? {}} />
        </>
      )}
      <Text style={heading}>My Movements & Letters</Text>
      <Muted>
        Your promotion letters, transfers, warnings, and other employee movement records are available below.
      </Muted>
      <SampleNote />
      <EmployeeCases empId={me.id} />
    </Page>
  );
}
