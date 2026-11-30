/** Helpers of the web WorkOrdersTab. */
export const woStatusTone = (s) => ({ Active: 'primary', 'On Hold': 'warning', Completed: 'muted' })[s] ?? 'muted';
export const woPriorityTone = (p) => (p === 'Critical' ? 'danger' : p === 'High' ? 'warning' : 'muted');
export const fmtMoney = (n, c = 'INR') => `${c === 'INR' ? '₹' : c + ' '}${Math.round(n).toLocaleString('en-IN')}`;
