import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Alert } from 'react-native';
import { Button, Card, ErrorText, Field, Muted } from '@/ui/components';
import { DateField, Header, Page, Select } from '@/ui/kit';
import {
  addInsurance,
  insuranceCategoryStore,
  insuranceDeductionFor,
  insuranceStore,
  insuranceTypeStore,
  INSURERS,
} from '@/web/features/finance/data/claims-data';
import { inr } from '@/web/lib/store';
import { useScopedEmployees, useScopedIds } from './access';
import { AttachmentsInput } from './Attachments';
import { Buttons, opt, OptionalDate, Panel, Strong } from './parts';

const RELATIONS = ['Spouse', 'Parent', 'Child', 'Sibling', 'Other'];

const EMPTY = {
  empId: '',
  dateOfBirth: '',
  contact: '',
  insurer: '',
  policyNumber: '',
  tpa: '',
  insurerContact: '',
  type: '',
  category: '',
  amount: '',
  roomRentLimit: '',
  copay: '',
  nominee: '',
  nomineeRelation: '',
  dependents: '',
  validFrom: '',
  validTo: '',
  premium: '',
  deduction: '',
  documents: [],
  remarks: '',
};

/** "Assign insurance" form (web InsuranceTab dialog). */
export function AssignInsurance() {
  const router = useRouter();
  const people = useScopedEmployees();
  const scopedIds = useScopedIds();
  const rows = insuranceStore.use().filter((r) => scopedIds.has(r.empId));
  const types = insuranceTypeStore.use();
  const categories = insuranceCategoryStore.use();
  const [f, setF] = useState(EMPTY);
  const set = (key) => (v) => setF((x) => ({ ...x, [key]: v }));
  const { empId, amount, premium, deduction, validFrom, validTo, policyNumber } = f;

  const emp = people.find((e) => e.id === empId);
  const dateError = validFrom && validTo && validTo <= validFrom ? 'Valid-to must be after valid-from.' : null;
  const amountError =
    [amount, premium, deduction].some((v) => v !== '' && Number(v) < 0) || (amount !== '' && !(Number(amount) > 0))
      ? 'Cover must be greater than zero; premium and deduction cannot be negative.'
      : null;
  const dupPolicy =
    policyNumber.trim() &&
    insuranceStore
      .get()
      .some((r) => r.policyNumber.trim().toLowerCase() === policyNumber.trim().toLowerCase() && r.empId === empId)
      ? 'This policy number is already assigned to the employee.'
      : null;
  const valid =
    !!(empId && f.insurer && policyNumber.trim() && f.type && amount && validFrom && validTo) &&
    !dateError &&
    !amountError &&
    !dupPolicy;

  const submit = () => {
    if (!emp) return;
    addInsurance({
      ...f,
      employee: emp.name,
      department: emp.dept,
      designation: emp.role,
      branch: emp.branch,
      contact: f.contact || emp.phone,
      category: f.category || 'Employee Only',
      amount: Number(amount),
      premium: Number(premium || 0),
      deduction: Number(deduction || 0),
    });
    Alert.alert(
      'Insurance',
      `Insurance assigned to ${emp.name} — ${inr(Number(deduction || 0))}/month added to payroll deductions`,
    );
    router.back();
  };

  const text = (key, label, placeholder, props) => (
    <Field label={label} value={f[key]} onChangeText={set(key)} placeholder={placeholder} {...props} />
  );
  const money = (key, label, placeholder) => text(key, label, placeholder, { keyboardType: 'numeric' });

  return (
    <Page>
      <Header title="Assign insurance" />
      <Muted>Capture the employee, the insurer and the full cover details. Types and categories come from Master Data.</Muted>

      <Panel title="Employee details">
        <Select
          label="Employee *"
          placeholder="Select employee"
          value={empId}
          onChange={(v) => {
            const e = people.find((x) => x.id === v);
            setF((x) => ({ ...x, empId: v, contact: e ? e.phone : x.contact }));
          }}
          options={people.map((e) => ({ value: e.id, label: `${e.name} · ${e.id}` }))}
        />
        <Field label="Department" value={emp?.dept ?? ''} editable={false} placeholder="Auto-filled" />
        <Field label="Designation" value={emp?.role ?? ''} editable={false} placeholder="Auto-filled" />
        <Field label="Branch" value={emp?.branch ?? ''} editable={false} placeholder="Auto-filled" />
        {text('contact', 'Contact number', '+91 …', { keyboardType: 'phone-pad' })}
        <OptionalDate label="Date of birth" value={f.dateOfBirth} onChange={set('dateOfBirth')} />
      </Panel>

      <Panel title="Insurer details">
        <Select
          label="Insurer *"
          placeholder="Select insurer"
          value={f.insurer}
          onChange={set('insurer')}
          options={opt(INSURERS)}
        />
        {text('policyNumber', 'Policy number *', 'GHI/2026/AVN/0142')}
        {text('tpa', 'TPA / administrator', 'Medi Assist')}
        {text('insurerContact', 'Insurer helpline', '1800 …')}
      </Panel>

      <Panel title="Insurance cover">
        <Select
          label="Insurance type *"
          placeholder="Select type"
          value={f.type}
          onChange={set('type')}
          options={opt(types.map((t) => t.name))}
        />
        <Select
          label="Category"
          placeholder="Select category"
          value={f.category}
          onChange={set('category')}
          options={opt(categories.map((c) => c.name))}
        />
        {money('amount', 'Sum insured (cover) *', '800000')}
        {money('premium', 'Annual premium', '21400')}
        {text('roomRentLimit', 'Room rent limit', '1% of sum insured / day')}
        {text('copay', 'Co-pay', 'Nil / 10%')}
        {text('nominee', 'Nominee', 'Full name')}
        <Select
          label="Nominee relation"
          placeholder="Select relation"
          value={f.nomineeRelation}
          onChange={set('nomineeRelation')}
          options={opt(RELATIONS)}
        />
        {text('dependents', 'Dependents covered', 'Spouse, 2 children, parents')}
        <DateField label="Valid from *" value={validFrom} onChange={set('validFrom')} />
        <DateField label="Valid to *" value={validTo} onChange={set('validTo')} />
        {money('deduction', 'Monthly payroll deduction', '1250')}
      </Panel>

      <Panel title="Documents & notes">
        <AttachmentsInput
          label="Upload documents (policy schedule, e-card, endorsements)"
          value={f.documents}
          onChange={set('documents')}
        />
        {text('remarks', 'Remarks', '', { multiline: true })}
      </Panel>

      {empId ? (
        <Card style={{ gap: 4 }}>
          <Muted>Existing insurance deductions for this employee:</Muted>
          <Strong>{inr(insuranceDeductionFor(rows, empId))} / month</Strong>
          {deduction ? (
            <Strong>
              After this policy: {inr(insuranceDeductionFor(rows, empId) + Number(deduction || 0))} / month
            </Strong>
          ) : null}
        </Card>
      ) : null}

      <ErrorText>{dateError ?? amountError ?? dupPolicy}</ErrorText>
      <Buttons>
        <Button title="Cancel" variant="outline" onPress={() => router.back()} />
        <Button title="Assign" disabled={!valid} onPress={submit} />
      </Buttons>
    </Page>
  );
}
