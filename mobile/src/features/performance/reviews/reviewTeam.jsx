// Who the signed-in person reviews on Team Reviews: direct reports plus the teams they are covering as substitute.
import { Gate } from '../Gate';
import { Card, Muted } from '@/ui/components';
import { Header, Page } from '@/ui/kit';
import { useCurrentEmployee } from '@/web/features/auth/data/emp-session';
import { EMPLOYEES } from '@/web/features/employees/data/employee-directory';
import { directReports, useManagerMap } from '@/web/features/organization/data/manager-data';
import { Txt } from '../parts';
import { useSubstitutes, useTeamReviews } from '../stores';

export function useReviewTeam() {
  const me = useCurrentEmployee();
  const map = useManagerMap();
  const reviews = useTeamReviews();
  const substitutes = useSubstitutes();
  const reports = directReports(map, me.id);
  const delegated = substitutes.filter((s) => s.substituteId === me.id && s.status === 'Active');
  const ids = new Set([...reports, ...delegated.flatMap((d) => directReports(map, d.managerId))].map((r) => r.id));
  const members = EMPLOYEES.filter((e) => ids.has(e.id));
  return {
    me,
    reviews,
    delegated,
    teamIds: ids,
    isManager: ids.size > 0,
    teamReviews: reviews.filter((r) => ids.has(r.empId)),
    members,
    teamOptions: members.map((e) => ({ id: e.id, name: e.name })),
  };
}

function ManagerOnly({ title, children }) {
  const { isManager } = useReviewTeam();
  if (isManager) return children;
  return (
    <Page>
      <Header title={title} />
      <Card>
        <Txt bold style={{ textAlign: 'center' }}>
          Manager access required
        </Txt>
        <Muted style={{ textAlign: 'center' }}>
          This screen is available to employees who hold the Manager role and have direct reports assigned to them.
        </Muted>
      </Card>
    </Page>
  );
}

/** Module and role guard of /emp/reviews, then the screen's own "has reports" rule. */
export function ReviewsGate({ title, children }) {
  return (
    <Gate path="/emp/reviews" module="performance" title={title}>
      <ManagerOnly title={title}>{children}</ManagerOnly>
    </Gate>
  );
}
