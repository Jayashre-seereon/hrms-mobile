/** Pieces of the Reimbursements screens: amounts, the claim card, and the sheet that decides, pays or withdraws one. */
import { useMutation } from '@tanstack/react-query';
import { useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { PAYMENT_MODES, approveClaim, cancelClaim, openClaimSlip, payClaim, rejectClaim } from '@/api/reimbursements';
import { BackLink, MailFields, StatusPill, StepTrack, dayText, inr, todayIso } from '@/features/exit/exitKit';
import { ProofFiles, REQUEST_TONE, statusLabel, useFileAction } from '@/features/requests/requestKit';
import { errorMessage } from '@/lib/api';
import { Button, ErrorText, Field } from '@/ui/components';
import { DateField, Select } from '@/ui/kit';
import { Sheet } from '@/ui/Sheet';
import { useColors } from '@/ui/theme';

/** "₹12,500", with the paise only when there are any. */
export const money = (value) => inr(value).replace(/\.00$/, '');

/**
 * One claim: amount, what for, the approval steps and where it stands. `person`: also whose it is (approvals);
 * `own`: it is the signed-in person's.
 */
export function ClaimCard({ row, person, own, onOpen, onAction }) {
  const c = useColors();
  return (
    <View style={[styles.card, { borderColor: c.border, backgroundColor: c.background }]}>
      <Pressable
        onPress={onOpen}
        accessibilityRole="button"
        accessibilityLabel={`View ${row.request_no}`}
        style={({ pressed }) => ({ gap: 10, opacity: pressed ? 0.8 : 1 })}>
        <View style={styles.line}>
          <Text style={{ color: c.text, fontSize: 19, fontWeight: '800' }}>{money(row.amount)}</Text>
          <StatusPill status={row.status} label={statusLabel(row)} tones={REQUEST_TONE} />
        </View>
        {person ? (
          <Text numberOfLines={1} style={{ color: c.text, fontSize: 13.5, fontWeight: '700' }}>
            {row.employee?.name}
            <Text style={{ color: c.muted, fontWeight: '500' }}> · {row.employee?.code}</Text>
          </Text>
        ) : null}
        <Text numberOfLines={2} style={{ color: c.text, fontSize: 13.5, lineHeight: 19 }}>
          {row.description}
        </Text>
        <View style={styles.line}>
          <Text style={{ color: c.muted, fontSize: 12 }}>
            {row.request_no} · spent {dayText(row.expense_date)}
          </Text>
          <StepTrack steps={row.steps} />
        </View>
        <Text style={{ color: c.muted, fontSize: 12.5, fontWeight: '600' }}>{row.status_message}</Text>
      </Pressable>
      {person && own && row.status === 'Pending' ? (
        <Text style={{ color: c.muted, fontSize: 12 }}>This is your own claim, so another approver has to decide it.</Text>
      ) : null}
      <ClaimButtons row={row} own={own} onAction={onAction} />
    </View>
  );
}

/**
 * Every button the server allows the signed-in person on this claim (`row.actions`), as on a row of the web list.
 * `own`: their own claim, which they withdraw; someone else's is cancelled. `slip={false}`: shown elsewhere already.
 */
export function ClaimButtons({ row, own, slip = true, onAction }) {
  const a = row.actions ?? {};
  const [slipBusy, openSlip] = useFileAction('Reimbursement slip', () => openClaimSlip(row));
  const decide = [
    a.can_reject && { title: 'Reject', variant: 'outline', icon: 'close', onPress: () => onAction('reject') },
    a.can_approve && { title: 'Approve', icon: 'checkmark', onPress: () => onAction('approve') },
    a.can_pay && { title: 'Mark as paid', icon: 'wallet-outline', onPress: () => onAction('pay') },
  ].filter(Boolean);
  const more = [
    slip && a.can_download_slip && {
      title: 'Download slip',
      variant: 'outline',
      icon: 'download-outline',
      loading: slipBusy,
      onPress: openSlip,
    },
    a.can_cancel && {
      title: own ? 'Withdraw claim' : 'Cancel claim',
      variant: 'outline',
      icon: 'arrow-undo-outline',
      onPress: () => onAction(own ? 'withdraw' : 'cancel'),
    },
  ].filter(Boolean);
  return [decide, more]
    .filter((line) => line.length)
    .map((line) => (
      <View key={line[0].title} style={{ flexDirection: 'row', gap: 10 }}>
        {line.map((b) => (
          <View key={b.title} style={{ flex: 1 }}>
            <Button size="sm" {...b} />
          </View>
        ))}
      </View>
    ));
}

const ACTIONS = {
  approve: { title: 'Approve', send: 'Send and approve', remarks: 'Remarks for approving' },
  reject: { title: 'Reject', send: 'Send and reject', remarks: 'Reason for rejecting', danger: true },
  pay: { title: 'Mark as paid', send: 'Send and mark paid', remarks: 'Optional', optional: true },
  withdraw: { title: 'Withdraw', send: 'Send and withdraw', remarks: 'Optional', optional: true, danger: true },
  // someone else's claim, cancelled by an admin: the server mails nobody
  cancel: { title: 'Cancel', send: 'Cancel claim', remarks: 'Optional', optional: true, danger: true, noMail: true },
};

/** The mail that goes with the action, in the web's words. */
function draftMail(row, action, remarks, pay) {
  const no = row.request_no;
  const note = remarks.trim() ? [`Remarks: ${remarks.trim()}`] : [];
  if (action === 'pay')
    return {
      subject: `Reimbursement claim ${no} paid`,
      body: [
        `Your reimbursement claim ${no} of ${inr(row.amount)} has been paid.`,
        `Paid on: ${dayText(pay.on)}\nMethod: ${pay.method}\nReference: ${pay.reference.trim()}`,
        'The proof of payment and your reimbursement slip are attached. You can also open both in the employee portal.',
        ...note,
      ].join('\n\n'),
    };
  if (action === 'withdraw')
    return {
      subject: `Reimbursement claim ${no} withdrawn - ${row.employee?.name}`,
      body: [
        `I am writing to withdraw my reimbursement claim ${no}.`,
        ...note,
        'Kindly treat the claim as cancelled. No further action is needed on it.',
      ].join('\n\n'),
    };
  const step = row.current_step_label ?? '';
  const at = (row.steps ?? []).findIndex((s) => s.key === row.current_step);
  const next = at >= 0 ? row.steps[at + 1]?.label : null;
  if (action === 'approve')
    return {
      subject: `Reimbursement claim ${no} approved${next ? ` - ${step}` : ''}`,
      body: [
        `I have approved your reimbursement claim ${no} at the ${step.toLowerCase()}.`,
        next
          ? `It is now waiting for the ${next.toLowerCase()}.`
          : 'This was the final approval. Your claim is approved and will be paid to you separately.',
        ...note,
      ].join('\n\n'),
    };
  return {
    subject: `Reimbursement claim ${no} rejected - ${step}`,
    body: [
      `I regret to inform you that your reimbursement claim ${no} has been rejected at the ${step.toLowerCase()}.`,
      'The claim is now closed.',
      ...note,
    ].join('\n\n'),
  };
}

/**
 * `acting`: { row, action } or null. Remarks (and the payment details) first, then the mail, editable before it is
 * sent. `onDone(saved)`: the claim as saved, or nothing when someone else acted first (404 / 409).
 */
export function ClaimActionSheet({ acting, onClose, onDone }) {
  return acting ? <ActionForm key={`${acting.row.id}-${acting.action}`} {...acting} onClose={onClose} onDone={onDone} /> : null;
}

function ActionForm({ row, action, onClose, onDone }) {
  const config = ACTIONS[action];
  const paying = action === 'pay';
  const [remarks, setRemarks] = useState('');
  const [pay, setPay] = useState({ on: todayIso(), method: PAYMENT_MODES[0], reference: '' });
  const [files, setFiles] = useState([]);
  const [mail, setMail] = useState(null);
  const [error, setError] = useState('');

  const save = useMutation({
    mutationFn: () => {
      const body = {
        remarks: remarks.trim() || null,
        email_subject: mail?.subject.trim(),
        email_message: mail?.body.trim(),
      };
      if (paying) return payClaim(row.id, { ...body, paid_on: pay.on, method: pay.method, reference: pay.reference.trim() }, files);
      if (action === 'approve') return approveClaim(row.id, { ...body, step: row.current_step });
      if (action === 'reject') return rejectClaim(row.id, { ...body, step: row.current_step });
      return cancelClaim(row.id, body);
    },
    onSuccess: (saved) => {
      Alert.alert('Reimbursement', `${saved.request_no}: ${saved.status_message}.`);
      onDone(saved);
    },
    onError: (e) => {
      const message = errorMessage(e, 'Could not save.');
      if ([404, 409].includes(e?.response?.status)) {
        Alert.alert('Reimbursement', message);
        onDone();
      } else setError(message);
    },
  });

  const ready =
    (config.optional || remarks.trim()) &&
    (!paying || (pay.on && pay.on <= todayIso() && pay.reference.trim() && files.length > 0)) &&
    (!mail || (mail.subject.trim() && mail.body.trim()));
  const mailTo = action === 'withdraw' ? 'your first approvers' : row.employee?.name;
  const sending = mail || config.noMail;

  return (
    <Sheet
      visible
      title={`${config.title} ${row.request_no}`}
      hint={
        mail
          ? `This mail goes to ${mailTo}. You can edit it before it is sent.`
          : [money(row.amount), row.employee?.name, action === 'approve' || action === 'reject' ? row.current_step_label : '']
              .filter(Boolean)
              .join(' · ')
      }
      action={save.isPending ? 'Saving…' : sending ? config.send : 'Next'}
      actionVariant={config.danger ? 'danger' : 'primary'}
      disabled={save.isPending || !ready}
      onAction={() => {
        setError('');
        if (sending) save.mutate();
        else setMail(draftMail(row, action, remarks, pay));
      }}
      closeLabel="Close"
      onClose={() => (save.isPending ? null : onClose())}>
      {mail ? (
        <>
          <BackLink label="Edit details" onPress={() => (save.isPending ? null : setMail(null))} />
          <MailFields mail={mail} onChange={setMail} to={mailTo} />
        </>
      ) : (
        <>
          {paying ? (
            <>
              <DateField label="Paid on *" value={pay.on} onChange={(on) => setPay({ ...pay, on })} maximumDate={new Date()} />
              <Select
                label="Payment method *"
                value={pay.method}
                onChange={(method) => setPay({ ...pay, method })}
                options={PAYMENT_MODES.map((m) => ({ label: m, value: m }))}
              />
              <Field
                label="Reference *"
                value={pay.reference}
                onChangeText={(reference) => setPay({ ...pay, reference })}
                maxLength={120}
                placeholder="UTR, cheque or voucher number"
              />
              <ProofFiles
                files={files}
                onChange={setFiles}
                hint="Proof of payment is required. The employee gets it with the mail."
              />
            </>
          ) : null}
          <Field
            label={config.optional ? 'Remarks' : 'Remarks *'}
            value={remarks}
            onChangeText={setRemarks}
            multiline
            maxLength={500}
            placeholder={config.remarks}
          />
        </>
      )}
      <ErrorText>{error}</ErrorText>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: 1, borderRadius: 16, padding: 14, gap: 12 },
  line: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
});
