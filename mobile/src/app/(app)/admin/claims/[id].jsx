import { useLocalSearchParams, useRouter } from 'expo-router';
import { useScopedIds, useWebAccess } from '@/features/finance/access';
import { ClaimDetail } from '@/features/finance/ClaimDetail';
import { approve, reject } from '@/features/finance/claims';
import { NoAccess } from '@/features/finance/parts';
import { useScreenAccess } from '@/lib/access';
import { Muted } from '@/ui/components';
import { Header, Page } from '@/ui/kit';
import { useCurrentUser } from '@/web/features/auth/data/auth-session';
import { canActionClaim, reimbursementStore } from '@/web/features/finance/data/claims-data';

/** One claim with the approver's actions (web /org/claims claim popup). */
export default function AdminClaimScreen() {
  const { id } = useLocalSearchParams();
  const router = useRouter();
  const me = useCurrentUser();
  const access = useWebAccess('/org/claims', 'expense');
  const scopedIds = useScopedIds();
  const claimAccess = useScreenAccess('payroll.claims.reimbursements');
  const canApprove = claimAccess.can('Approve');
  const canReject = claimAccess.can('Reject');
  const claim = reimbursementStore.use().find((r) => r.id === String(id) && scopedIds.has(r.empId));
  if (!access.ok) return <NoAccess title="Claim" reason={access.reason} role={me.role} />;
  return (
    <Page>
      <Header title={String(id)} />
      {claim ? (
        <ClaimDetail
          claim={claim}
          canAction={canActionClaim(me, claim) && (canApprove || canReject)}
          canApprove={canApprove}
          canReject={canReject}
          onApprove={
            canApprove
              ? (remarks) => {
                  if (approve(me, claim, remarks)) router.back();
                }
              : undefined
          }
          onReject={
            canReject
              ? (reason) => {
                  if (reject(me, claim, reason)) router.back();
                }
              : undefined
          }
        />
      ) : (
        <Muted>Claim {String(id)} not found.</Muted>
      )}
    </Page>
  );
}
