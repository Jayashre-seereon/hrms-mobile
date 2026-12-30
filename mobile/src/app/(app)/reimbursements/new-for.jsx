/**
 * New claim for an employee (web Reimbursement Requests → New claim), for a person the server lets raise claims for
 * others (`can_request`). It goes through the same two approval steps; no mail is written here, as on the web.
 */
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Alert, Text } from 'react-native';
import { getClaimOptions, raiseClaimFor } from '@/api/reimbursements';
import { todayIso, useDebounced } from '@/features/exit/exitKit';
import { Check } from '@/features/finance/parts';
import { ProofFiles } from '@/features/requests/requestKit';
import { DashPanel } from '@/features/self/DashboardSections';
import { errorMessage } from '@/lib/api';
import { Button, ErrorText, Field, Loading } from '@/ui/components';
import { DateField, Header, Page, Select } from '@/ui/kit';
import { useColors } from '@/ui/theme';

/** Up to 8 digits and 2 decimals: what the server stores. */
const AMOUNT = /^\d{1,8}(\.\d{1,2})?$/;
const asOptions = (values) => (values ?? []).map((v) => ({ value: v, label: v }));

export default function NewClaimForScreen() {
  const c = useColors();
  const router = useRouter();
  const qc = useQueryClient();
  const [search, setSearch] = useState('');
  const term = useDebounced(search.trim());
  const options = useQuery({
    queryKey: ['reimbursements', 'options', term],
    queryFn: () => getClaimOptions(term),
    placeholderData: keepPreviousData,
  });
  const [person, setPerson] = useState(null); // kept as a whole: another search may leave them out of the list
  const [form, setForm] = useState({
    claim_type: 'Expense Claim',
    category: '',
    amount: '',
    expense_date: '',
    bill_no: '',
    description: '',
  });
  const [files, setFiles] = useState([]);
  const [declared, setDeclared] = useState(false);
  const [error, setError] = useState('');
  const set = (key) => (value) => setForm((f) => ({ ...f, [key]: value }));

  const found = options.data?.employees ?? [];
  const people = person && !found.some((e) => e.id === person.id) ? [person, ...found] : found;
  const amountOk = AMOUNT.test(form.amount) && Number(form.amount) > 0;
  const dateOk = Boolean(form.expense_date) && form.expense_date <= todayIso();
  const missing = [
    !person && 'the employee',
    !form.category && 'the category',
    !amountOk && 'the amount',
    !dateOk && 'the expense date',
    !form.description.trim() && 'the description',
    !declared && 'the declaration',
  ].filter(Boolean);

  const submit = useMutation({
    mutationFn: () =>
      raiseClaimFor({
        ...form,
        employee_id: person.id,
        amount: Number(form.amount),
        description: form.description.trim(),
        bill_no: form.bill_no.trim() || null,
        attachments: files.map((f) => f.name),
      }),
    onSuccess: (saved) => {
      qc.invalidateQueries({ queryKey: ['reimbursements'] });
      Alert.alert('Reimbursement', `${saved.request_no} raised for ${saved.employee.name}. ${saved.status_message}.`);
      if (router.canGoBack()) router.back();
      else router.replace('/reimbursements/approvals');
    },
    onError: (e) => setError(errorMessage(e, 'Could not raise the claim.')),
  });

  return (
    <>
      <Header title="New claim" />
      <Page>
        {options.isLoading ? (
          <Loading />
        ) : !options.data ? (
          <ErrorText>{errorMessage(options.error, 'Could not load the claim form.')}</ErrorText>
        ) : (
          <>
            <DashPanel title="Employee" subtitle="Who the claim is for">
              <Field value={search} onChangeText={setSearch} maxLength={100} placeholder="Search name or code" autoCapitalize="none" />
              <Select
                label="Employee *"
                value={person?.id}
                onChange={(id) => setPerson(people.find((e) => e.id === id))}
                options={people.map((e) => ({ value: e.id, label: `${e.name} (${e.code})` }))}
              />
            </DashPanel>

            <DashPanel title="Expense">
              <Select label="Claim type *" value={form.claim_type} onChange={set('claim_type')} options={asOptions(options.data.claim_types)} />
              <Select label="Category *" value={form.category} onChange={set('category')} options={asOptions(options.data.categories)} />
              <Field
                label="Amount (₹) *"
                value={form.amount}
                onChangeText={(t) => set('amount')(t.replace(/[^\d.]/g, ''))}
                keyboardType="decimal-pad"
                placeholder="0.00"
                error={form.amount && !amountOk ? 'Enter an amount above 0, with at most 2 decimals.' : ''}
              />
              <DateField
                label="Expense date *"
                value={form.expense_date}
                onChange={set('expense_date')}
                maximumDate={new Date()}
                error={form.expense_date && !dateOk ? 'The expense date cannot be in the future.' : ''}
              />
              <Field label="Bill number" value={form.bill_no} onChangeText={set('bill_no')} maxLength={60} placeholder="Optional" />
              <Field
                label="Description *"
                value={form.description}
                onChangeText={set('description')}
                multiline
                maxLength={1000}
                placeholder="What was the expense for?"
              />
            </DashPanel>

            <DashPanel title="Bills / receipts" subtitle="Optional">
              <ProofFiles
                files={files}
                onChange={setFiles}
                hint="Only the file names are recorded with a claim raised for someone else. The files are not uploaded."
              />
            </DashPanel>

            <DashPanel>
              <Check
                value={declared}
                onChange={setDeclared}
                label="I declare that the proof is genuine, the expense was incurred for official purposes, and it has not been claimed elsewhere."
              />
            </DashPanel>

            <ErrorText>{error}</ErrorText>
            {missing.length ? (
              <Text style={{ color: c.muted, fontSize: 12.5, textAlign: 'center' }}>Still needed: {missing.join(', ')}.</Text>
            ) : null}
            <Button
              title="Submit claim"
              icon="paper-plane-outline"
              loading={submit.isPending}
              disabled={missing.length > 0 || submit.isPending}
              onPress={() => {
                setError('');
                submit.mutate();
              }}
            />
          </>
        )}
      </Page>
    </>
  );
}
