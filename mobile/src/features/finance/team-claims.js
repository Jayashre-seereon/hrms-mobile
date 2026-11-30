import { isReportingManagerOf, reimbursementStore } from '@/web/features/finance/data/claims-data';

/** Manager stage of the pipeline: claims of my direct reports awaiting my approval (managers have no /org/claims). */
export function useTeamQueue(me) {
  const approver = { id: me.id, name: me.name };
  return reimbursementStore
    .use()
    .filter(
      (r) =>
        r.empId !== me.id &&
        r.currentStage === 'Manager' &&
        r.status !== 'Rejected' &&
        isReportingManagerOf(approver, r.empId),
    );
}
