/**
 * Approve or reject a resignation at its current step (web ResignationApprovalRequests ActionDialog). Remarks are
 * required; the final approval also fixes the last working day (today or later, the requested day by default). Then
 * the mail to the employee is shown, prefilled from the decision and editable, and "Send and approve / reject" saves
 * it. When someone else acted first (404 / 409) the list is read again to show the real state.
 */
import { useMutation } from '@tanstack/react-query';
import { useState } from 'react';
import { Alert, Text } from 'react-native';
import { approveResignation, rejectResignation } from '@/api/careerExit';
import { BackLink, FINAL_STEP, MailFields, dayText, todayIso } from '@/features/exit/exitKit';
import { errorMessage } from '@/lib/api';
import { ErrorText, Field } from '@/ui/components';
import { DateField } from '@/ui/kit';
import { Sheet } from '@/ui/Sheet';
import { useColors } from '@/ui/theme';

/** The mail to the employee, in the web's words. */
function draftMail(row, action, remarks, lastDay) {
  const approved = action === 'approve';
  const step = String(row.current_step_label ?? '').toLowerCase();
  const at = (row.steps ?? []).findIndex((s) => s.key === row.current_step);
  const next = at >= 0 ? row.steps[at + 1]?.label : null;
  const parts = approved
    ? [
        `I have approved your resignation request ${row.request_no} at the ${step}.`,
        next
          ? `It is now waiting for the ${next.toLowerCase()}.`
          : `This was the final approval. You are now on your notice period, and your last working day is ${dayText(lastDay)}.`,
      ]
    : [
        `I regret to inform you that your resignation request ${row.request_no} has been rejected at the ${step}.`,
        'The request is now closed.',
      ];
  if (remarks.trim()) parts.push(`Remarks: ${remarks.trim()}`);
  return {
    subject: `Resignation request ${row.request_no} ${approved ? 'approved' : 'rejected'} - ${row.current_step_label}`,
    body: parts.join('\n\n'),
  };
}

/** `decision`: { row, action: "approve" | "reject" } or null. `onDone()` after a save, or when the list must be read again. */
export function DecisionSheet({ decision, onClose, onDone }) {
  // a fresh form for every request opened
  return decision ? <DecisionForm key={`${decision.row.id}-${decision.action}`} {...decision} onClose={onClose} onDone={onDone} /> : null;
}

function DecisionForm({ row, action, onClose, onDone }) {
  const c = useColors();
  const approving = action === 'approve';
  const isFinal = approving && row.current_step === FINAL_STEP;
  const requested = String(row.requested_last_working_day ?? '');
  const [remarks, setRemarks] = useState('');
  const [lastDay, setLastDay] = useState(requested && requested >= todayIso() ? requested : todayIso());
  const [mail, setMail] = useState(null);
  const [error, setError] = useState('');
  const badDate = isFinal && (!lastDay || lastDay < todayIso());

  const save = useMutation({
    mutationFn: () => {
      const body = {
        step: row.current_step,
        remarks: remarks.trim() || null,
        email_subject: mail.subject.trim(),
        email_message: mail.body.trim(),
      };
      return approving
        ? approveResignation(row.id, { ...body, last_working_day: isFinal ? lastDay : null })
        : rejectResignation(row.id, body);
    },
    onSuccess: (saved) => {
      Alert.alert(
        'Resignation',
        approving && saved?.status === 'Approved'
          ? `${saved.request_no}: ${saved.status_message}. ${saved.employee?.name ?? 'The employee'} is now on notice${
              saved.fnf ? `; Full & Final settlement ${saved.fnf.no} generated` : ''
            }.`
          : `${saved?.request_no ?? row.request_no}: ${saved?.status_message ?? (approving ? 'Approved' : 'Rejected')}.`,
      );
      onDone();
    },
    onError: (e) => {
      const message = errorMessage(e, 'Could not save the decision.');
      if ([404, 409].includes(e?.response?.status)) {
        Alert.alert('Resignation', message);
        onDone();
      } else setError(message);
    },
  });

  const verb = approving ? 'approve' : 'reject';
  return (
    <Sheet
      visible
      title={`${approving ? 'Approve' : 'Reject'} ${row.request_no}`}
      hint={
        mail
          ? `This mail goes to ${row.employee?.name ?? 'the employee'}. You can edit it before it is sent.`
          : `Resignation of ${row.employee?.name ?? 'the employee'} — ${row.current_step_label}`
      }
      action={mail ? (save.isPending ? 'Saving…' : `Send and ${verb}`) : approving ? 'Approve' : 'Reject'}
      actionVariant={approving ? 'primary' : 'danger'}
      disabled={save.isPending || badDate || !remarks.trim() || (mail ? !mail.subject.trim() || !mail.body.trim() : false)}
      onAction={
        mail
          ? () => {
              setError('');
              save.mutate();
            }
          : () => setMail(draftMail(row, action, remarks, lastDay))
      }
      onClose={() => (save.isPending ? null : onClose())}>
      {mail ? (
        <>
          <BackLink label="Edit decision" onPress={() => setMail(null)} />
          <MailFields mail={mail} onChange={setMail} to={row.employee?.name} />
        </>
      ) : (
        <>
          {isFinal ? (
            <>
              <DateField
                label="Last working day *"
                value={lastDay}
                onChange={setLastDay}
                minimumDate={new Date(`${todayIso()}T00:00:00`)}
              />
              <Text style={{ color: c.muted, fontSize: 12, marginTop: -6 }}>
                Requested: {dayText(requested) || '—'}. After this approval the employee goes on notice.
              </Text>
            </>
          ) : null}
          <Field
            label="Remarks *"
            value={remarks}
            onChangeText={setRemarks}
            multiline
            maxLength={500}
            placeholder={approving ? 'Approval remarks' : 'Reason for rejecting'}
          />
        </>
      )}
      <ErrorText>{error}</ErrorText>
    </Sheet>
  );
}
