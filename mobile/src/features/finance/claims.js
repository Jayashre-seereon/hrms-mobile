import { Alert } from 'react-native';
import {
  approveClaim,
  canActionClaim,
  claimPayable,
  hasActedOn,
  rejectClaim,
} from '@/web/features/finance/data/claims-data';
import { exportCsv, exportReportPdf } from '@/web/lib/export-utils';
import { inr } from '@/web/lib/store';

/* Org claims screen logic (web finance/views/ClaimsView.jsx). */
export const claimTone = (s) => (s === 'Approved' || s === 'Paid' ? 'primary' : s === 'Rejected' ? 'danger' : 'warning');
export const stageTone = (stage, status) =>
  status === 'Rejected' ? 'danger' : stage === 'Settled' ? 'primary' : 'warning';

export const billCount = (r) => r.items?.length ?? (r.document ? 1 : 0);
export const fileCount = (r) => r.attachments?.length ?? (r.document ? 1 : 0);

/** Why the signed-in person has no action on a claim. */
export const claimNote = (r, me) =>
  r.currentStage === 'Settled'
    ? 'Settled'
    : r.status === 'Rejected'
      ? 'Rejected'
      : r.empId === me.id
        ? 'Your own claim'
        : hasActedOn(r, me)
          ? `Signed by you · awaiting ${r.currentStage}`
          : `Awaiting ${r.currentStage}`;

/** Approves (or pays) the current stage; true when done. */
export function approve(me, r, remarks) {
  if (!canActionClaim(me, r)) {
    Alert.alert('Claims', 'This claim is not awaiting your approval.');
    return false;
  }
  if (
    !approveClaim(r.id, me.name, remarks || (r.currentStage === 'Accounts' ? 'Payment processed' : 'Approved'), me.id)
  ) {
    Alert.alert('Claims', 'You already signed an earlier stage of this claim.');
    return false;
  }
  Alert.alert(
    'Claims',
    r.currentStage === 'Accounts'
      ? `Payment processed — ${inr(claimPayable(r))} to ${r.employee}`
      : `Claim approved at ${r.currentStage} stage`,
  );
  return true;
}

export function reject(me, r, reason) {
  if (!canActionClaim(me, r)) {
    Alert.alert('Claims', 'This claim is not awaiting your approval.');
    return false;
  }
  if (!rejectClaim(r.id, me.name, reason, me.id)) {
    Alert.alert('Claims', 'Give a reason for the rejection.');
    return false;
  }
  Alert.alert('Claims', 'Claim rejected — the employee has been informed');
  return true;
}

const COLUMNS = [
  'Claim',
  'Name',
  'Date',
  'Employee',
  'Department',
  'Type',
  'Category',
  'Purpose',
  'Bills',
  'Amount',
  'Advance adj.',
  'Net payable',
  'Payment mode',
  'Status',
  'Current Stage',
  'Remarks',
];

const registerRows = (list) =>
  list.map((r) => [
    r.id,
    r.name,
    r.date,
    r.employee,
    r.department ?? '—',
    r.type,
    r.category,
    r.purpose ?? r.description,
    billCount(r),
    inr(r.amount),
    inr(r.advanceAdjusted ?? 0),
    inr(claimPayable(r)),
    r.paymentMode ?? 'With salary (payroll)',
    r.status,
    r.currentStage,
    r.remarks || '—',
  ]);

export const exportClaimsCsv = (filtered) => exportCsv('reimbursement-claims', COLUMNS, registerRows(filtered));

export const exportClaimsPdf = (filtered, { status, category, totalPending, settled }) =>
  exportReportPdf({
    title: 'Reimbursement Claims Register',
    subtitle: 'Employee expense claims with approval and settlement status',
    filters: [
      { label: 'Status', value: status === 'all' ? 'All statuses' : status },
      { label: 'Category', value: category === 'all' ? 'All' : category },
    ],
    summary: [
      { label: 'Claims', value: String(filtered.length) },
      { label: 'Awaiting approval', value: inr(totalPending) },
      { label: 'Settled', value: inr(settled) },
    ],
    columns: COLUMNS,
    rows: registerRows(filtered),
  });
