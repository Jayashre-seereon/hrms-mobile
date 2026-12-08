/* Claim display helpers (web finance/views/ClaimsView.jsx). */
export const claimTone = (s) => (s === 'Approved' || s === 'Paid' ? 'primary' : s === 'Rejected' ? 'danger' : 'warning');
export const stageTone = (stage, status) =>
  status === 'Rejected' ? 'danger' : stage === 'Settled' ? 'primary' : 'warning';

export const billCount = (r) => r.items?.length ?? (r.document ? 1 : 0);
