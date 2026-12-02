import { useState } from 'react';
import { Alert } from 'react-native';
import { useScreenAccess } from '@/lib/access';
import { Card, Field, Muted, Row } from '@/ui/components';
import { Badge, Select } from '@/ui/kit';
import { Sheet } from '@/ui/Sheet';
import { useCurrentUser } from '@/web/features/auth/data/auth-session';
import { getEmployeeProfile } from '@/web/features/employees/data/employee-directory';
import { applyLoan, buildSchedule, LOAN_RULES } from '@/web/features/payroll/data/loans-data';
import { inr } from '@/web/lib/store';
import { useScopedEmployees } from './access';
import { LOAN_SCREEN } from './loans';
import { NumberField, Strong, Wrap } from './parts';

const PREVIEW_LIMIT = 36;

/** Loan / salary advance application (web LoansTab ApplyDialog). Stays mounted so entries survive closing. */
export function ApplyLoanSheet({ visible, onClose, mode }) {
  const me = useCurrentUser();
  // Web ApplyDialog: "Submit application" needs Create on loan-requests.
  const canSubmit = useScreenAccess(LOAN_SCREEN).can('Create');
  // Only the active company's people.
  const emps = useScopedEmployees();
  const [empId, setEmpId] = useState(mode === 'employee' ? me.id : '');
  const [kind, setKind] = useState('Loan');
  const [amount, setAmount] = useState(100000);
  const [tenure, setTenure] = useState(6);
  const [purpose, setPurpose] = useState('');
  const [advanceMode, setAdvanceMode] = useState('One-time');
  const id = mode === 'employee' ? me.id : empId;
  const gross = id ? getEmployeeProfile(id).payroll.monthlyGross : 0;
  const maxAmt = kind === 'Loan' ? gross * LOAN_RULES.maxGrossMultiple : gross;
  const effTenure = kind === 'Salary advance' ? (advanceMode === 'One-time' ? 1 : Math.min(tenure, 3)) : tenure;
  const d = new Date();
  const first = `${d.getMonth() === 11 ? d.getFullYear() + 1 : d.getFullYear()}-${String(((d.getMonth() + 1) % 12) + 1).padStart(2, '0')}`;
  // A mistyped tenure (say 100000) must not build thousands of rows on a phone.
  const preview =
    amount > 0 && effTenure > 0 ? buildSchedule(amount, Math.min(effTenure, 600), LOAN_RULES.interestPct, first) : [];

  const submit = () => {
    const e = emps.find((x) => x.id === id);
    const r = applyLoan(
      {
        empId: id,
        employee: e?.name ?? me.name,
        kind,
        amount,
        tenureMonths: effTenure,
        purpose,
        monthlyGross: gross,
      },
      me,
    );
    Alert.alert('Loans & Salary Advances', r.message);
    if (r.ok) onClose();
  };

  return (
    <Sheet
      visible={visible}
      title="Loan / salary advance application"
      hint={'Form fields come from the Doc Master "Loan / Advance Form" template. Policy limits are validated live.'}
      action={canSubmit ? 'Submit application' : null}
      disabled={!id || !purpose.trim()}
      onAction={submit}
      onClose={onClose}>
      {mode === 'finance' ? (
        <Select
          label="Employee"
          placeholder="Choose employee"
          value={empId}
          onChange={setEmpId}
          options={emps.map((e) => ({ value: e.id, label: `${e.name} · ${e.id} · ${e.dept}` }))}
        />
      ) : null}
      <Select
        label="Type"
        value={kind}
        onChange={setKind}
        options={[
          {
            value: 'Loan',
            label: `Loan (≤ ${LOAN_RULES.maxGrossMultiple} × gross, ≤ ${LOAN_RULES.maxTenureMonths} months)`,
          },
          { value: 'Salary advance', label: 'Salary advance (≤ 1 month gross, next month)' },
        ]}
      />
      <NumberField
        label={`Amount (₹) · max ${inr(maxAmt)}`}
        value={amount}
        onChange={setAmount}
        error={amount > maxAmt ? `Above the maximum of ${inr(maxAmt)}` : undefined}
      />
      {kind === 'Loan' ? (
        <NumberField label="Tenure (months)" value={tenure} onChange={setTenure} />
      ) : (
        <>
          <Select
            label="Recovery"
            value={advanceMode}
            onChange={setAdvanceMode}
            options={[
              { value: 'One-time', label: "One-time from next month's salary" },
              { value: 'EMI', label: 'EMI over up to 3 months' },
            ]}
          />
          {advanceMode === 'EMI' ? (
            <NumberField label="EMI months (2–3)" value={Math.min(tenure, 3)} onChange={setTenure} />
          ) : null}
        </>
      )}
      <Row label="Monthly gross (from salary structure)" value={inr(gross)} />
      <Field
        label="Purpose"
        value={purpose}
        onChangeText={setPurpose}
        multiline
        placeholder="e.g., Medical emergency / home renovation / education fee"
      />
      {preview.length > 0 ? (
        <Card style={{ gap: 8 }}>
          <Strong style={{ fontSize: 13 }}>
            Recovery schedule preview · EMI {inr(preview[0].emi)} × {effTenure} from {first} ({LOAN_RULES.interestPct} %
            interest)
          </Strong>
          <Wrap>
            {preview.slice(0, PREVIEW_LIMIT).map((s) => (
              <Badge key={s.period} label={`${s.period} · ${inr(s.emi)}`} tone="muted" />
            ))}
            {effTenure > PREVIEW_LIMIT ? <Muted>+{effTenure - PREVIEW_LIMIT} more</Muted> : null}
          </Wrap>
        </Card>
      ) : null}
    </Sheet>
  );
}
