import { useRouter } from 'expo-router';
import { View } from 'react-native';
import { useWebAccess } from '@/features/finance/access';
import { ClaimStepper } from '@/features/finance/ClaimDetail';
import { billCount, claimTone } from '@/features/finance/claims';
import { Heading, NoAccess } from '@/features/finance/parts';
import { useTeamQueue } from '@/features/finance/team-claims';
import { Button, Card, Muted } from '@/ui/components';
import { SectionHeader } from '@/ui/dashboard';
import { Badge, Header, ItemCard, Page } from '@/ui/kit';
import { useCurrentUser } from '@/web/features/auth/data/auth-session';
import { useCurrentEmployee } from '@/web/features/auth/data/emp-session';
import { claimPayable, insuranceStore, reimbursementStore } from '@/web/features/finance/data/claims-data';
import { inr } from '@/web/lib/store';

function MyClaims() {
  const router = useRouter();
  const me = useCurrentEmployee();
  const insurance = insuranceStore.use().filter((i) => i.empId === me.id);
  const mine = reimbursementStore.use().filter((r) => r.empId === me.id);
  const teamQueue = useTeamQueue(me);
  const open = (id) => router.push(`/my-claims/${encodeURIComponent(id)}`);

  return (
    <Page>
      <Header title="Claims & Insurance" />
      <Heading style={{ fontSize: 19 }}>Claims & Reimbursements</Heading>
      <Muted>
        Raise a claim with every bill itemised and attached, then track it through Manager → HR → CHRO → CEO → CFO →
        Accounts.
      </Muted>
      <Button title="New Reimbursement" onPress={() => router.push('/my-claims/new')} />

      {teamQueue.length > 0 ? (
        <>
          <SectionHeader title="Team claims awaiting my approval" />
          <Muted style={{ fontSize: 12 }}>Manager stage · {teamQueue.length} pending</Muted>
          {teamQueue.map((r) => (
            <ItemCard
              key={r.id}
              title={r.name}
              lines={[`${r.id} · ${r.date}`, r.employee, `${r.category} · ${inr(r.amount)}`]}
              onPress={() => open(r.id)}>
              <Button title="Review" variant="outline" onPress={() => open(r.id)} />
            </ItemCard>
          ))}
        </>
      ) : null}

      <SectionHeader title="My claims" />
      <Muted style={{ fontSize: 12 }}>Tap a claim to see what you submitted and where it is</Muted>
      {mine.map((r) => (
        <ItemCard
          key={r.id}
          title={r.name}
          badge={<Badge label={r.status} tone={claimTone(r.status)} />}
          lines={[
            `${r.id} · ${r.date} · ${r.type}`,
            r.category,
            `${inr(r.amount)}${r.advanceAdjusted ? ` · net ${inr(claimPayable(r))}` : ''} · ${billCount(r)} bill(s)`,
            r.remarks,
          ]}
          onPress={() => open(r.id)}>
          <View style={{ marginTop: 6 }}>
            <ClaimStepper claim={r} />
          </View>
        </ItemCard>
      ))}
      {mine.length ? null : (
        <Card>
          <Muted>You haven&apos;t raised any claims yet.</Muted>
        </Card>
      )}

      <SectionHeader title="My insurance cover" />
      {insurance.map((i) => (
        <ItemCard
          key={i.id}
          title={i.type}
          lines={[
            `${i.id} · ${i.category}`,
            `Cover ${inr(i.amount)} · Monthly deduction ${inr(i.deduction)}`,
            `Validity ${i.validFrom} → ${i.validTo}`,
          ]}
          onPress={() => router.push(`/my-claims/insurance/${encodeURIComponent(i.id)}`)}
        />
      ))}
      {insurance.length ? null : (
        <Card>
          <Muted>No insurance assigned to you yet.</Muted>
        </Card>
      )}
    </Page>
  );
}

/** Claims & Insurance, self-service (web /emp/reimbursements). */
export default function MyClaimsScreen() {
  const me = useCurrentUser();
  const access = useWebAccess('/emp/reimbursements', 'expense');
  if (!access.ok) return <NoAccess title="Claims & Insurance" reason={access.reason} role={me.role} />;
  return <MyClaims />;
}
