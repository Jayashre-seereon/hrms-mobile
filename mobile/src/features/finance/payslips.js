import { useScopeMatch } from '@/web/features/organization/data/tenancy';
import { useActiveOrgId } from '@/web/features/organization/data/group-data';
import { DEFAULT_PAYSLIP_CONFIG } from '@/web/features/finance/data/finance-data';
import { rosterEmployee, usePayrollRuns } from '@/web/features/payroll/data/payroll-engine';
import { exportPayslipPdf } from '@/web/lib/export-utils';
import { createPersistentStore } from '@/web/lib/persist';
import { inr } from '@/web/lib/store';

/* Payslip configuration and exports (web payroll/components/PayslipsTab.jsx). */
export const payslipConfigStore = createPersistentStore('seereon.payroll.payslip-config', DEFAULT_PAYSLIP_CONFIG);

/** The payslip export payload (shared by single and bulk downloads). */
export function payslipExportOpts(slip, status, cfg = payslipConfigStore.get()) {
  const show = (key) => cfg.fields.find((f) => f.key === key)?.enabled ?? true;
  const hidden = (label) =>
    (/TDS/i.test(label) && !show('tds')) ||
    (/Loan/i.test(label) && !show('loan')) ||
    (/Professional Tax/i.test(label) && !show('pt')) ||
    (/Provident Fund/i.test(label) && !show('pf'));
  // A field switched off in Payslip Configuration is not itemised, but its amount stays on the slip as
  // "Other deductions" — otherwise earnings − deductions would not equal the net pay printed below.
  const hiddenTotal = slip.deductions.filter((d) => hidden(d.label)).reduce((t, d) => t + d.amount, 0);
  const deductions = [
    ...slip.deductions.filter((d) => !hidden(d.label)),
    ...(hiddenTotal ? [{ label: 'Other deductions', amount: hiddenTotal }] : []),
  ];
  const earnings = [...slip.earnings];
  if (slip.lop.lopAmount > 0)
    earnings.push({
      label: `Loss of Pay (${slip.lop.lopDays} day${slip.lop.lopDays === 1 ? '' : 's'}) — already netted`,
      amount: 0,
    });
  return {
    employee: {
      name: slip.name,
      id: slip.empId,
      role: slip.designation,
      dept: slip.dept,
      branch: `${slip.branch} (${slip.state})`,
    },
    statutory: [
      { label: 'PAN', value: slip.statutory.pan || '—' },
      { label: 'UAN', value: slip.statutory.uan || '—' },
      { label: 'PF No.', value: slip.statutory.pfNo || '—' },
      { label: 'ESI No.', value: slip.statutory.esiNo || '—' },
      { label: 'Bank', value: `${slip.bank.bankName} ${slip.bank.accountNo}` },
      {
        label: 'Payable days',
        value: `${slip.lop.payableDays} / ${slip.lop.pattern.workingDays} (${slip.lop.pattern.name})`,
      },
      { label: 'Tax regime', value: slip.tds.regime },
      // CTC includes employer contributions — use the employee's CTC, not 12 × monthly gross.
      ...(show('ctc')
        ? [{ label: 'Annual CTC', value: inr(rosterEmployee(slip.empId)?.ctc || slip.structureGross * 12) }]
        : []),
    ],
    period: slip.periodLabel,
    earnings,
    deductions,
    net: slip.net,
    status,
  };
}

/** Branded, print-ready payslip built from an engine payslip. */
export const downloadPayslip = (slip, status, cfg = payslipConfigStore.get()) =>
  exportPayslipPdf(payslipExportOpts(slip, status, cfg));

/** Processed or paid runs of the companies in view, newest period first. */
export function usePayslipRuns() {
  const inScope = useScopeMatch();
  const orgId = useActiveOrgId();
  return usePayrollRuns()
    .filter((r) => (inScope(r.orgId) || r.orgId === orgId) && (r.status === 'Processed' || r.status === 'Paid'))
    .sort((a, b) => (a.period < b.period ? 1 : -1));
}
