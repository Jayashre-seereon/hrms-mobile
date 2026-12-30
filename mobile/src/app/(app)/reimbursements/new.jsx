/**
 * New reimbursement (web MyReimbursementsView → New Reimbursement): the reason, amount and date, at least one proof
 * file, how to be paid and the declaration. Then the mail to the first approvers, prefilled and editable, is sent
 * with the claim (POST /reimbursements/requests/mine/upload).
 */
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Alert, Text } from 'react-native';
import { getMyRecord } from '@/api/auth';
import { PAYMENT_MODES, getReimbursementFlow, submitClaim } from '@/api/reimbursements';
import { MailFields, Notice, StepTitle, dayText, rolesText, todayIso } from '@/features/exit/exitKit';
import { Check } from '@/features/finance/parts';
import { money } from '@/features/reimbursements/claimKit';
import { ProofFiles, RoutePanel } from '@/features/requests/requestKit';
import { DashPanel } from '@/features/self/DashboardSections';
import { FilterChips } from '@/features/self/leaveKit';
import { errorMessage } from '@/lib/api';
import { Button, ErrorText, Field } from '@/ui/components';
import { displayName, useSession } from '@/store/session';
import { DateField, Header, Page } from '@/ui/kit';
import { Sheet } from '@/ui/Sheet';
import { useColors } from '@/ui/theme';

const MIN_REASON = 10;
/** Up to 8 digits and 2 decimals: what the server stores. */
const AMOUNT = /^\d{1,8}(\.\d{1,2})?$/;

export default function NewReimbursementScreen() {
  const c = useColors();
  const router = useRouter();
  const qc = useQueryClient();
  const me = useSession((s) => s.me);
  const flow = useQuery({ queryKey: ['reimbursements', 'flow'], queryFn: getReimbursementFlow, retry: false });
  const record = useQuery({ queryKey: ['me', 'record'], queryFn: () => getMyRecord(), retry: false });
  const rec = record.data?.record ?? record.data;
  const [reason, setReason] = useState('');
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState('');
  const [files, setFiles] = useState([]);
  const [mode, setMode] = useState(PAYMENT_MODES[0]);
  const [declared, setDeclared] = useState(false);
  const [mail, setMail] = useState(null); // the confirm sheet is open while there is a mail draft
  const [error, setError] = useState('');

  const length = reason.trim().length;
  const amountOk = AMOUNT.test(amount) && Number(amount) > 0;
  const dateOk = Boolean(date) && date <= todayIso();
  const missing = [
    length < MIN_REASON && 'the reason',
    !amountOk && 'the amount',
    !dateOk && 'the expense date',
    !files.length && 'a proof file',
    !declared && 'the declaration',
  ].filter(Boolean);
  const account = String(rec?.bank_account_number ?? '');
  const payTo = rec?.bank_name
    ? `${rec.bank_name}${account ? ` · account ending ${account.slice(-4)}` : ''}`
    : 'your bank account on record';
  const approvers = rolesText(flow.data?.steps?.[0]?.roles);

  const submit = useMutation({
    mutationFn: () =>
      submitClaim(
        {
          amount,
          expense_date: date,
          description: reason.trim(),
          payment_mode: mode,
          email_subject: mail.subject.trim(),
          email_message: mail.body.trim(),
        },
        files,
      ),
    onSuccess: (saved) => {
      setMail(null);
      qc.invalidateQueries({ queryKey: ['reimbursements'] });
      Alert.alert('Reimbursement', `${saved.request_no} of ${money(saved.amount)} submitted. ${saved.status_message}.`);
      if (router.canGoBack()) router.back();
      else router.replace('/reimbursements');
    },
    onError: (e) => {
      setMail(null);
      setError(errorMessage(e, 'Could not submit the reimbursement.'));
    },
  });

  const review = () => {
    setError('');
    setMail({
      subject: `Reimbursement claim - ${displayName(me)} (${money(amount)})`,
      body: [
        `I am writing to claim reimbursement of ${money(amount)} for an expense I paid for myself.`,
        `Reason: ${reason.trim()}\nExpense date: ${dayText(date)}\nPreferred payment: ${mode}`,
        'Kindly review my claim and let me know if you need anything more from me.',
      ].join('\n\n'),
    });
  };

  return (
    <>
      <Header title="New reimbursement" />
      <Page>
        {flow.data && !flow.data.configured ? (
          <Notice toneName="gold" icon="warning-outline">
            Your company has not set who approves reimbursements yet, so a claim will wait until it does.
          </Notice>
        ) : null}

        <DashPanel>
          <StepTitle n={1} title="Expense" />
          <Field
            label="Amount (₹) *"
            value={amount}
            onChangeText={(t) => setAmount(t.replace(/[^\d.]/g, ''))}
            keyboardType="decimal-pad"
            placeholder="0.00"
            error={amount && !amountOk ? 'Enter an amount above 0, with at most 2 decimals.' : ''}
          />
          <DateField
            label="Expense date *"
            value={date}
            onChange={setDate}
            maximumDate={new Date()}
            error={date && !dateOk ? 'The expense date cannot be in the future.' : ''}
          />
          <Field
            label="What was it for? *"
            value={reason}
            onChangeText={setReason}
            multiline
            maxLength={1000}
            placeholder="Why you spent this and who asked for it"
          />
          {length < MIN_REASON ? (
            <Text style={{ color: c.muted, fontSize: 12, marginTop: -6 }}>
              At least {MIN_REASON} characters ({length}/{MIN_REASON})
            </Text>
          ) : null}
        </DashPanel>

        <DashPanel>
          <StepTitle n={2} title="Proof" hint={`${files.length}/10 files`} />
          <ProofFiles
            files={files}
            onChange={setFiles}
            hint="Bills, receipts or any supporting document: at least one, 10 MB each. Your approvers get them with your mail."
          />
        </DashPanel>

        <DashPanel>
          <StepTitle n={3} title="Payment" />
          <FilterChips value={mode} onChange={setMode} options={PAYMENT_MODES.map((m) => ({ key: m, label: m }))} />
          {mode === 'Bank transfer' ? <Text style={{ color: c.muted, fontSize: 12.5 }}>Paid to {payTo}.</Text> : null}
        </DashPanel>

        <RoutePanel
          flow={flow.data}
          last={{ title: 'Payment', note: 'Paid to you separately, with a slip you can download here' }}
        />

        <DashPanel>
          <Check
            value={declared}
            onChange={setDeclared}
            label="I declare that the attached proof is genuine, the expense was incurred for official purposes, and it has not been claimed elsewhere."
          />
        </DashPanel>

        <ErrorText>{error}</ErrorText>
        {missing.length ? (
          <Text style={{ color: c.muted, fontSize: 12.5, textAlign: 'center' }}>Still needed: {missing.join(', ')}.</Text>
        ) : null}
        <Button title="Review and submit" icon="paper-plane-outline" disabled={missing.length > 0} onPress={review} />
      </Page>

      <Sheet
        visible={Boolean(mail)}
        title="Send your claim"
        hint="This mail goes to your first approvers with your proof files. You can edit it before it is sent."
        action={submit.isPending ? 'Sending…' : 'Send and submit'}
        disabled={submit.isPending || !mail?.subject.trim() || !mail?.body.trim()}
        onAction={() => submit.mutate()}
        closeLabel="Back"
        onClose={() => (submit.isPending ? null : setMail(null))}>
        {mail ? <MailFields mail={mail} onChange={setMail} to={approvers || 'Your first approvers'} /> : null}
      </Sheet>
    </>
  );
}
