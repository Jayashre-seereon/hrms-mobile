import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Alert, Text, View } from 'react-native';
import { Button, ErrorText, Field, Muted } from '@/ui/components';
import { DateField, Header, Page, Select } from '@/ui/kit';
import { useColors } from '@/ui/theme';
import { useCurrentEmployee } from '@/web/features/auth/data/emp-session';
import { getEmployeeProfile } from '@/web/features/employees/data/employee-directory';
import {
  addReimbursement,
  CLAIM_PAID_VIA,
  CLAIM_PAYMENT_MODES,
  REIMBURSEMENT_TYPES,
  reimbursementCategoryStore,
} from '@/web/features/finance/data/claims-data';
import { inr } from '@/web/lib/store';
import { AttachmentChips, AttachmentsInput } from './Attachments';
import { pickFiles } from './files';
import { Buttons, Check, opt, OptionalDate, Panel, Strong } from './parts';

/* Raise a reimbursement claim (web MyReimbursementsView dialog). */
const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
const stamp = () => {
  const d = new Date();
  return `${today()} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
};
let nextKey = 0;
const blankItem = () => ({
  key: (nextKey += 1),
  date: '',
  vendor: '',
  billNo: '',
  description: '',
  amount: '',
  attachment: '',
  paidVia: 'Own card / UPI',
});

const POLICY_LIMITS = {
  Travel: 15000,
  Medical: 5000,
  'Internet & Telecom': 2000,
  'Client Entertainment': 5000,
};

const EMPTY = {
  name: '',
  type: 'Expense Claim',
  category: '',
  purpose: '',
  project: '',
  client: '',
  costCentre: '',
  periodFrom: '',
  periodTo: '',
  paymentMode: 'With salary (payroll)',
  advanceAdjusted: '',
  advanceRef: '',
  description: '',
};

export function NewClaim() {
  const c = useColors();
  const router = useRouter();
  const me = useCurrentEmployee();
  const profile = getEmployeeProfile(me.id);
  const categories = reimbursementCategoryStore.use();
  const [f, setF] = useState(EMPTY);
  const [items, setItems] = useState(() => [blankItem()]);
  const [attachments, setAttachments] = useState([]);
  const [declaration, setDeclaration] = useState(false);
  const set = (key) => (v) => setF((x) => ({ ...x, [key]: v }));
  const setItem = (key, patch) => setItems((l) => l.map((it) => (it.key === key ? { ...it, ...patch } : it)));
  const { name, category, purpose, periodFrom, periodTo, advanceAdjusted } = f;

  const total = items.reduce((s, i) => s + (Number(i.amount) || 0), 0);
  const periodEnd = periodTo || periodFrom;
  const billDateOk = (d) => !!d && d <= today() && (!periodFrom || (d >= periodFrom && d <= periodEnd));
  // Every bill needs its receipt attached and a date inside the expense period (never in the future).
  const itemsValid =
    items.length > 0 &&
    items.every((i) => billDateOk(i.date) && i.vendor.trim() && Number(i.amount) > 0 && i.attachment);
  const missingReceipt = items.some((i) => !i.attachment);
  const badBillDate = items.some((i) => i.date && !billDateOk(i.date));
  const limit = POLICY_LIMITS[category];
  const advance = Number(advanceAdjusted) || 0;
  const periodOk = (!periodTo || periodTo >= periodFrom) && (!periodFrom || periodFrom <= today());
  const advanceOk = advance >= 0 && advance <= total;
  const valid =
    name.trim() && category && purpose.trim() && periodFrom && periodOk && advanceOk && itemsValid && declaration;
  const formError = !periodOk
    ? "Expense dates must not be in the future, and 'to' cannot be before 'from'."
    : !advanceOk
      ? 'Advance to adjust must be between ₹0 and the claim total.'
      : badBillDate
        ? 'Each bill date must fall within the expense period and not be in the future.'
        : missingReceipt
          ? 'Attach the receipt for every bill.'
          : '';

  const submit = () => {
    // The list key is only for this form.
    const bills = items.map((i) => ({
      date: i.date,
      vendor: i.vendor,
      billNo: i.billNo,
      description: i.description,
      amount: Number(i.amount),
      attachment: i.attachment,
      paidVia: i.paidVia,
    }));
    const files = [...new Set([...attachments, ...bills.map((i) => i.attachment).filter(Boolean)])];
    addReimbursement({
      empId: me.id,
      employee: me.name,
      name: name.trim(),
      type: f.type,
      category,
      amount: total,
      date: periodFrom,
      document: files[0] ?? '',
      description: f.description.trim(),
      purpose: purpose.trim(),
      project: f.project.trim() || undefined,
      client: f.client.trim() || undefined,
      costCentre: f.costCentre.trim() || undefined,
      periodFrom,
      periodTo: periodTo || periodFrom,
      paymentMode: f.paymentMode,
      advanceAdjusted: Number(advanceAdjusted) || 0,
      advanceRef: f.advanceRef.trim() || undefined,
      items: bills,
      attachments: files,
      policyLimit: limit,
      submittedOn: stamp(),
      department: me.dept,
      designation: me.role,
      branch: me.branch,
      bankAccount: `${profile.payroll.bank.bankName} ${profile.payroll.bank.accountNo.slice(-4)}`,
      declaration,
    });
    Alert.alert('Claims & Reimbursements', `Reimbursement ticket raised for ${inr(total)} — sent to your manager`);
    router.back();
  };

  const text = (key, label, placeholder, props) => (
    <Field label={label} value={f[key]} onChangeText={set(key)} placeholder={placeholder} {...props} />
  );

  return (
    <Page>
      <Header title="Raise a reimbursement claim" />
      <Muted>
        Approvers see exactly this — purpose, period, each bill and its attachment. Categories are maintained by HR in
        Masters.
      </Muted>

      <Panel title="1. Claim" subtitle="What the claim is for">
        {text('name', 'Claim title *', 'e.g. Client visit — Chennai')}
        <Select label="Type" value={f.type} onChange={set('type')} options={opt(REIMBURSEMENT_TYPES)} />
        <Select
          label="Category *"
          placeholder="Select category"
          value={category}
          onChange={set('category')}
          options={opt(categories.map((x) => x.name))}
        />
        {limit ? <Muted style={{ fontSize: 12 }}>Policy limit {inr(limit)} per claim</Muted> : null}
        {text('purpose', 'Purpose *', 'Why the expense was incurred — meeting, project, policy benefit…', {
          multiline: true,
        })}
        {text('project', 'Project', 'e.g. Zensar — Managed QA')}
        {text('client', 'Client', 'e.g. Semtech')}
        {text('costCentre', 'Cost centre', 'e.g. CC-ENG-02')}
        <DateField label="Expense from *" value={periodFrom} onChange={set('periodFrom')} />
        <OptionalDate
          label="Expense to"
          value={periodTo}
          onChange={set('periodTo')}
          minimumDate={periodFrom ? new Date(`${periodFrom}T00:00:00`) : undefined}
        />
      </Panel>

      <Panel title="2. Bills" subtitle="One row per bill — attach each receipt">
        {items.map((it, idx) => (
          <View key={it.key} style={{ borderWidth: 1, borderColor: c.border, borderRadius: 12, padding: 10, gap: 10 }}>
            <Strong>Bill {idx + 1}</Strong>
            <DateField label="Date" value={it.date} onChange={(v) => setItem(it.key, { date: v })} />
            <Field
              label="Vendor"
              value={it.vendor}
              onChangeText={(v) => setItem(it.key, { vendor: v })}
              placeholder="IndiGo / Uber / Apollo…"
            />
            <Field label="Bill no." value={it.billNo} onChangeText={(v) => setItem(it.key, { billNo: v })} />
            <Field
              label="Amount (₹)"
              value={it.amount}
              onChangeText={(v) => setItem(it.key, { amount: v.replace(/[^\d.]/g, '') })}
              keyboardType="numeric"
            />
            <Select
              label="Paid via"
              value={it.paidVia}
              onChange={(v) => setItem(it.key, { paidVia: v })}
              options={opt(CLAIM_PAID_VIA)}
            />
            <Field
              label="Description"
              value={it.description}
              onChangeText={(v) => setItem(it.key, { description: v })}
              placeholder="What the bill is for"
            />
            <Strong>Receipt</Strong>
            {it.attachment ? <AttachmentChips names={[it.attachment]} context={`Bill ${it.billNo || ''}`} /> : null}
            <Buttons>
              <Button
                title={it.attachment ? 'Replace bill' : 'Attach bill'}
                variant="outline"
                onPress={async () => {
                  const [file] = await pickFiles();
                  if (file) setItem(it.key, { attachment: file });
                }}
              />
              <Button
                title="Remove"
                variant="outline"
                disabled={items.length === 1}
                onPress={() => setItems((l) => l.filter((x) => x.key !== it.key))}
              />
            </Buttons>
          </View>
        ))}
        <Button title="Add bill" variant="outline" onPress={() => setItems((l) => [...l, blankItem()])} />
        <Strong>Total {inr(total)}</Strong>
        {limit && total > limit ? (
          <Text style={{ color: c.danger, fontSize: 12 }}>
            exceeds policy limit {inr(limit)} — approver justification needed
          </Text>
        ) : null}
      </Panel>

      <Panel title="3. Settlement" subtitle="How you want to be paid">
        <Select
          label="Payment mode"
          value={f.paymentMode}
          onChange={set('paymentMode')}
          options={opt(CLAIM_PAYMENT_MODES)}
        />
        {text('advanceAdjusted', 'Advance to adjust (₹)', '', { keyboardType: 'numeric' })}
        <Muted style={{ fontSize: 12 }}>If you drew a company advance for this</Muted>
        {text('advanceRef', 'Advance reference', 'ADV-2026-…')}
        <Field
          label="Pay to"
          editable={false}
          multiline
          value={`${profile.payroll.bank.bankName} · ${profile.payroll.bank.accountNo} · ${profile.payroll.bank.ifsc}`}
        />
      </Panel>

      <Panel title="4. Supporting documents & declaration">
        <AttachmentsInput
          value={attachments}
          onChange={setAttachments}
          label="Other attachments"
          hint="Approval e-mails, travel authorisation, prescription, policy letter…"
        />
        {text('description', 'Additional notes', '', { multiline: true })}
        <Check
          label="I declare that the bills attached are genuine, were incurred for official purposes, and have not been claimed elsewhere or under any other policy."
          value={declaration}
          onChange={setDeclaration}
        />
      </Panel>

      <ErrorText>{formError}</ErrorText>
      <Button
        title={`Submit claim · ${inr(Math.max(0, total - (Number(advanceAdjusted) || 0)))}`}
        disabled={!valid}
        onPress={submit}
      />
      <Button title="Cancel" variant="outline" onPress={() => router.back()} />
    </Page>
  );
}
