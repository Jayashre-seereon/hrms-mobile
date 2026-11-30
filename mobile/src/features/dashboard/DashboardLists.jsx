/** "Statutory compliance status" and "Pending Approvals" of the web company dashboard. */
import { useRouter } from 'expo-router';
import { Pressable, Text, View } from 'react-native';
import { Muted } from '@/ui/components';
import { SectionHeader } from '@/ui/dashboard';
import { Badge } from '@/ui/kit';
import { useColors } from '@/ui/theme';
import { canOpen } from '@/web/features/auth/data/auth-session';
import { periodLabel } from '@/web/features/payroll/data/payroll-engine';
import { isOverdue } from '@/web/features/payroll/data/statutory-filings';
import { inr } from '@/web/lib/store';
import { dashboardLink } from './links';
import Panel from './Panel';

const filingBadge = (f) =>
  isOverdue(f)
    ? 'danger'
    : ['Paid', 'Filed', 'Approved'].includes(f.status)
      ? 'success'
      : f.status === 'Verified'
        ? 'warning'
        : 'muted';

export function ComplianceStatus({ role, rows }) {
  const c = useColors();
  const router = useRouter();
  const href = dashboardLink(role, '/org/compliance');
  return (
    <>
      <SectionHeader title="Statutory compliance status" />
      <Panel>
        <Muted style={{ fontSize: 12 }}>Latest filings — PF (ECR), ESI and TDS</Muted>
        {rows.map((f) => (
          <Pressable
            key={f.id}
            disabled={!href}
            onPress={() => router.push(href)}
            style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <View
              style={{
                width: 46,
                paddingVertical: 10,
                borderRadius: 8,
                alignItems: 'center',
                backgroundColor: c.primary,
              }}>
              <Text style={{ color: c.primaryText, fontSize: 10, fontWeight: '800' }}>{f.kind}</Text>
            </View>
            <View style={{ flex: 1, gap: 4 }}>
              <Text style={{ color: c.text, fontWeight: '600' }}>
                {periodLabel(f.period)} · {inr(f.totalAmount)}
              </Text>
              <Muted style={{ fontSize: 12 }}>
                {f.memberCount} records · due {f.dueOn}
                {f.referenceNo ? ` · ${f.referenceNo}` : ''}
              </Muted>
              <View style={{ alignSelf: 'flex-start' }}>
                <Badge label={`${f.status}${isOverdue(f) ? ' · overdue' : ''}`} tone={filingBadge(f)} />
              </View>
            </View>
          </Pressable>
        ))}
        {rows.length === 0 ? <Muted>No filings yet.</Muted> : null}
      </Panel>
    </>
  );
}

export function PendingApprovals({ role, items }) {
  const c = useColors();
  const router = useRouter();
  // Only rows whose screen this role may open.
  const rows = items.filter((a) => canOpen(role, a.to));
  const dot = { danger: c.danger, gold: c.gold, primary: c.primary };
  return (
    <>
      <SectionHeader title="Pending Approvals" />
      <Panel>
        {rows.length === 0 ? <Muted>Nothing to approve.</Muted> : null}
        {rows.map((a) => {
          const href = dashboardLink(role, a.to);
          return (
            <Pressable
              key={a.to}
              disabled={!href}
              onPress={() => router.push(href)}
              style={({ pressed }) => ({
                flexDirection: 'row',
                gap: 10,
                borderWidth: 1,
                borderColor: c.border,
                borderRadius: 12,
                padding: 12,
                opacity: pressed ? 0.8 : 1,
              })}>
              <View style={{ width: 8, height: 8, borderRadius: 4, marginTop: 6, backgroundColor: dot[a.tone] }} />
              <View style={{ flex: 1 }}>
                <Text style={{ color: c.text, fontWeight: '600' }}>{a.title}</Text>
                <Muted style={{ fontSize: 12 }}>{a.detail}</Muted>
              </View>
              {href ? <Text style={{ color: c.muted, fontSize: 18 }}>›</Text> : null}
            </Pressable>
          );
        })}
      </Panel>
    </>
  );
}
