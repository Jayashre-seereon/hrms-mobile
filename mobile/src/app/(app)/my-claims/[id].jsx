import { useLocalSearchParams, useRouter } from 'expo-router';
import { Alert } from 'react-native';
import { useWebAccess } from '@/features/finance/access';
import { ClaimDetail } from '@/features/finance/ClaimDetail';
import { NoAccess } from '@/features/finance/parts';
import { useTeamQueue } from '@/features/finance/team-claims';
import { Muted } from '@/ui/components';
import { Header, Page } from '@/ui/kit';
import { useCurrentUser } from '@/web/features/auth/data/auth-session';
import { useCurrentEmployee } from '@/web/features/auth/data/emp-session';
import { approveClaim, rejectClaim, reimbursementStore } from '@/web/features/finance/data/claims-data';

/** My own claim (read-only) or a report's claim awaiting my approval (web /emp/reimbursements popups). */
export default function MyClaimScreen() {
  const { id } = useLocalSearchParams();
  const router = useRouter();
  const user = useCurrentUser();
  const me = useCurrentEmployee();
  const access = useWebAccess('/emp/reimbursements', 'expense');
  const mine = reimbursementStore.use().find((r) => r.id === String(id) && r.empId === me.id);
  const teamClaim = useTeamQueue(me).find((r) => r.id === String(id));
  if (!access.ok) return <NoAccess title="Claim" reason={access.reason} role={user.role} />;

  return (
    <Page>
      <Header title={String(id)} />
      {mine ? (
        <ClaimDetail claim={mine} />
      ) : teamClaim ? (
        <ClaimDetail
          claim={teamClaim}
          canAction
          onApprove={(remarks) => {
            if (!approveClaim(teamClaim.id, user.name, remarks || 'Approved', user.id)) {
              Alert.alert('Claims', 'This claim can no longer be approved by you.');
              return;
            }
            Alert.alert('Claims', `${teamClaim.id} approved — sent to HR`);
            router.back();
          }}
          onReject={(reason) => {
            if (rejectClaim(teamClaim.id, user.name, reason, user.id)) {
              Alert.alert('Claims', `${teamClaim.id} rejected — ${teamClaim.employee} has been informed`);
              router.back();
            }
          }}
        />
      ) : (
        <Muted>Claim {String(id)} not found.</Muted>
      )}
    </Page>
  );
}
