import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert, Linking, Pressable, Text, View } from 'react-native';
import { appealGrievance, closeGrievance, getMyGrievanceDetail, withdrawGrievance } from '@/api/complaints';
import { resolveApiUrl } from '@/api/documents';
import { daysLeftToAppeal, isOverdue } from '@/features/self/grievance';
import { Rating } from '@/features/self/parts';
import { errorMessage } from '@/lib/api';
import { ChipRow } from '@/ui/ChipRow';
import { Button, Card, ErrorText, Field, Loading, Muted, Row } from '@/ui/components';
import { Badge, Header, Page } from '@/ui/kit';
import { Sheet } from '@/ui/Sheet';
import { useColors } from '@/ui/theme';

const TABS = [
  { value: 'overview', label: 'Case Overview' },
  { value: 'investigation', label: 'Investigation Progress' },
  { value: 'documents', label: 'Documents' },
  { value: 'history', label: 'Activity Timeline' },
];
const list = (v) => (Array.isArray(v) ? v : []);

export default function ComplaintDetailScreen() {
  const c = useColors();
  const { id } = useLocalSearchParams();
  const qc = useQueryClient();
  const detail = useQuery({ queryKey: ['complaints', 'detail', id], queryFn: () => getMyGrievanceDetail(String(id)) });
  const [tab, setTab] = useState('overview');
  const [dialog, setDialog] = useState(null);
  const [rating, setRating] = useState(5);
  const [text, setText] = useState('');
  const [dialogError, setDialogError] = useState('');
  const done = (message) => {
    qc.invalidateQueries({ queryKey: ['complaints'] });
    setDialog(null);
    setText('');
    Alert.alert('Grievance', message);
  };
  const withdraw = useMutation({
    mutationFn: () => withdrawGrievance(String(id)),
    onSuccess: () => done('Grievance withdrawn successfully.'),
    onError: (e) => Alert.alert('Grievance', errorMessage(e)),
  });
  const close = useMutation({
    mutationFn: () => closeGrievance(String(id), { rating, feedback: text }),
    onSuccess: () => done('Resolution accepted and case closed. Thank you for your feedback!'),
    onError: (e) => setDialogError(errorMessage(e)),
  });
  const appeal = useMutation({
    mutationFn: () => appealGrievance(String(id), text),
    onSuccess: () => done('Appeal lodged. Case escalated to CHRO with a 15-day resolution SLA.'),
    onError: (e) => setDialogError(errorMessage(e)),
  });
  const open = (kind) => {
    setDialogError('');
    setText('');
    setRating(5);
    setDialog(kind);
  };
  // Web MyComplaintsView: the row from the list is shown at once and kept if GET /me/grievances/:id fails.
  const mine = qc.getQueryData(['complaints', 'mine']);
  const listRow = (Array.isArray(mine) ? mine : []).find(
    (x) => String(x?.id ?? '') === String(id) || String(x?.code ?? '') === String(id),
  );
  const g = detail.data ?? listRow;
  if (detail.isLoading && !g) return <Loading />;
  if (!g)
    return (
      <Page>
        <Header title="Grievance" />
        <ErrorText>{errorMessage(detail.error, 'Could not load the grievance.')}</ErrorText>
      </Page>
    );
  const history = list(g.history);
  const notes = list(g.investigation).filter(
    (n) => n?.visibleToEmployee !== false && n?.visible_to_employee !== false,
  );
  const attachments = list(g.attachments);
  const ackOn = g.acknowledgedOn || g.acknowledged_on;
  const resolvedOn = g.resolvedOn || g.resolved_on;
  const stars = g.employeeRating || g.employee_rating;
  const feedback = g.employeeFeedback || g.employee_feedback;
  const heading = { color: c.text, fontWeight: '700' };
  return (
    <Page onRefresh={() => detail.refetch()} refreshing={detail.isRefetching}>
      <Header title={String(g.code || g.id || 'Grievance')} />
      <Card>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
          <Badge label={g.severity} tone={g.severity === 'Critical' ? 'danger' : 'muted'} />
          <Badge label={g.status} />
          {isOverdue(g) ? <Badge label="SLA Breached" tone="danger" /> : null}
        </View>
        <Text style={{ color: c.text, fontWeight: '800', fontSize: 17 }}>{g.subject}</Text>
        <Muted>
          Raised on {g.raisedOn || g.raised_on || '—'} · Handled by {g.committee || '—'}
        </Muted>
      </Card>

      <Card style={{ gap: 0 }}>
        <Row label="Ack SLA Due" value={g.ackDue || g.ack_due} />
        {ackOn ? <Row label="Ack on" value={ackOn} /> : null}
        <Row label="Resolution Due" value={g.resolveDue || g.resolve_due} />
        {resolvedOn ? <Row label="Resolved on" value={resolvedOn} /> : null}
      </Card>

      {g.status === 'Resolved' ? (
        <Card style={{ borderColor: c.primary }}>
          <Text style={heading}>Resolution Provided by Committee</Text>
          <Muted>{typeof g.resolution === 'string' ? g.resolution : JSON.stringify(g.resolution ?? '')}</Muted>
          {g.actionTaken || g.action_taken ? <Muted>Action taken: {g.actionTaken || g.action_taken}</Muted> : null}
          <Muted style={{ fontSize: 12 }}>⏰ {daysLeftToAppeal(resolvedOn)} days remaining in confirmation window</Muted>
          <Button title="Accept & Close Case" onPress={() => open('close')} />
          <Button title="Appeal to CHRO" variant="outline" onPress={() => open('appeal')} />
        </Card>
      ) : g.resolution ? (
        <Card>
          <Text style={heading}>Resolution</Text>
          <Muted>{typeof g.resolution === 'string' ? g.resolution : JSON.stringify(g.resolution)}</Muted>
        </Card>
      ) : null}

      {g.status === 'Closed' && stars ? (
        <Card>
          <Text style={heading}>Case Closed with CSAT Rating</Text>
          <Text style={{ color: c.warning, fontSize: 18 }}>
            {'★'.repeat(Number(stars))}
            {'☆'.repeat(Math.max(0, 5 - Number(stars)))} {stars}/5
          </Text>
          {feedback ? <Muted>&quot;{feedback}&quot;</Muted> : null}
        </Card>
      ) : null}

      {g.status === 'Appealed' ? (
        <Card style={{ borderColor: c.danger }}>
          <Text style={{ color: c.danger, fontWeight: '700' }}>Under CHRO Appeal Review</Text>
          <Muted>Reason for appeal: {g.appealReason || g.appeal_reason || '—'}</Muted>
          <Muted style={{ fontSize: 12 }}>
            Escalated to the Chief Human Resources Officer with a 15-day resolution SLA.
          </Muted>
        </Card>
      ) : null}

      <ChipRow value={tab} onChange={setTab} options={TABS} />

      {tab === 'overview' ? (
        <>
          <Card style={{ gap: 0 }}>
            <Row label="Category" value={g.category} />
            <Row label="Against" value={g.against || 'None specified'} />
            <Row label="Department & Branch" value={g.dept || g.department} />
            <Row label="Anonymity" value={g.anonymous || g.is_anonymous ? 'Confidential (Anonymous)' : 'Disclosed'} />
            <Row label="Committee / Owner" value={[g.committee, g.owner || g.owner_name].filter(Boolean).join(' · ')} />
          </Card>
          <Card>
            <Text style={heading}>Complainant Description</Text>
            <Muted>{g.description}</Muted>
          </Card>
        </>
      ) : null}

      {tab === 'investigation' ? (
        notes.length ? (
          notes.map((n, i) => (
            <Card key={i} style={{ gap: 4 }}>
              <Muted style={{ fontSize: 12 }}>
                {[n.by || n.action_by, n.at || n.action_at || n.date].filter(Boolean).join(' · ')}
              </Muted>
              <Text style={{ color: c.text }}>{n.note || n.text}</Text>
            </Card>
          ))
        ) : (
          <Muted>Investigation notes and committee updates will be logged here as they occur.</Muted>
        )
      ) : null}

      {tab === 'documents' ? (
        attachments.length ? (
          <Card>
            {attachments.map((a, i) => {
              const name =
                typeof a === 'string' ? a : a?.fileName || a?.file_name || a?.name || 'Attachment';
              const url = resolveApiUrl(
                typeof a === 'string' ? (/^https?:|^\//.test(a) ? a : '') : (a?.url ?? a?.file_url),
              );
              return (
                <View key={i} style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                  <Pressable style={{ flex: 1 }} disabled={!url} onPress={() => Linking.openURL(url)}>
                    <Text style={{ color: url ? c.primary : c.text }}>{name}</Text>
                  </Pressable>
                  <Badge label="Attached" tone="muted" />
                </View>
              );
            })}
          </Card>
        ) : (
          <Muted>No documents were attached to this grievance.</Muted>
        )
      ) : null}

      {tab === 'history' ? (
        history.length ? (
          <Card>
            {history.map((h, i) => (
              <View key={i} style={{ borderLeftWidth: 2, borderColor: c.primary, paddingLeft: 10 }}>
                <Muted style={{ fontSize: 12 }}>
                  {[h.at || h.action_at || h.date, h.by || h.action_by || h.actor].filter(Boolean).join(' · ')}
                </Muted>
                <Text style={{ color: c.text, fontWeight: '600' }}>{h.action || h.status || h.event}</Text>
                {h.note ? <Muted>{h.note}</Muted> : null}
              </View>
            ))}
          </Card>
        ) : (
          <Muted>No history entries available.</Muted>
        )
      ) : null}

      {['Submitted', 'Acknowledged'].includes(g.status) ? (
        <Button
          title="Withdraw Grievance"
          variant="danger"
          loading={withdraw.isPending}
          onPress={() =>
            Alert.alert('Withdraw', 'Are you sure you want to withdraw this grievance? This action cannot be undone.', [
              { text: 'Cancel', style: 'cancel' },
              { text: 'Withdraw', style: 'destructive', onPress: () => withdraw.mutate() },
            ])
          }
        />
      ) : null}

      <Sheet
        visible={dialog === 'close'}
        title="Confirm Resolution & Rate CSAT"
        hint="Are you satisfied with how this grievance was resolved? Your rating helps ensure quality redressal."
        action={close.isPending ? 'Submitting…' : 'Confirm & Close'}
        disabled={close.isPending}
        onAction={() => close.mutate()}
        onClose={() => setDialog(null)}>
        <Muted>Your Satisfaction Rating (1 to 5 Stars)</Muted>
        <Rating star value={rating} onChange={setRating} />
        <Field
          label="Feedback (Optional)"
          value={text}
          onChangeText={setText}
          multiline
          placeholder="Share any comments on the resolution speed and support…"
        />
        <ErrorText>{dialogError}</ErrorText>
      </Sheet>
      <Sheet
        visible={dialog === 'appeal'}
        title="Appeal to CHRO"
        hint="If the committee resolution was unsatisfactory or unfulfilled, you can appeal directly to the company CHRO with a 15-day resolution SLA."
        action={appeal.isPending ? 'Submitting Appeal…' : 'Lodge Appeal'}
        disabled={appeal.isPending || !text.trim()}
        onAction={() => {
          if (text.trim().length < 5)
            return setDialogError('Please provide a valid appeal reason (at least 5 characters).');
          appeal.mutate();
        }}
        onClose={() => setDialog(null)}>
        <Field
          label="Reason for Appeal *"
          value={text}
          onChangeText={setText}
          multiline
          placeholder="Explain why the resolution was inadequate and what correction is requested…"
        />
        <ErrorText>{dialogError}</ErrorText>
      </Sheet>
    </Page>
  );
}
