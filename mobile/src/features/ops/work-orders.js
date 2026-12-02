/** Helpers of the web WorkOrdersTab. */
import { useScreenAccess } from '@/lib/access';

/** Role permission screen of Work Orders (web AttendanceView / WorkOrdersTab). */
export const WORK_ORDERS_SCREEN = 'attendance.daily.attendance-work-orders';

/**
 * Web WorkOrdersTab: the tab needs View; report and PDF = Export; New = Create; assign, hold, reactivate, complete and
 * remove an assignee = Edit.
 */
export function useWorkOrderAccess() {
  const access = useScreenAccess(WORK_ORDERS_SCREEN);
  return {
    canView: access.can('View'),
    canCreate: access.can('Create'),
    canEdit: access.can('Edit'),
    canExport: access.can('Export'),
  };
}
export const woStatusTone = (s) => ({ Active: 'primary', 'On Hold': 'warning', Completed: 'muted' })[s] ?? 'muted';
export const woPriorityTone = (p) => (p === 'Critical' ? 'danger' : p === 'High' ? 'warning' : 'muted');
export const fmtMoney = (n, c = 'INR') => `${c === 'INR' ? '₹' : c + ' '}${Math.round(n).toLocaleString('en-IN')}`;
