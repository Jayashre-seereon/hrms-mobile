import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Text, View } from 'react-native';
import { getMyGrievances } from '@/api/complaints';
import { isOverdue } from '@/features/self/grievance';
import { ChipRow } from '@/ui/ChipRow';
import { Button, Card, Field, Muted } from '@/ui/components';
import { fmtDate } from '@/ui/format';
import { Badge, Fab, Header, ItemCard, QueryList } from '@/ui/kit';
import { useColors } from '@/ui/theme';

const TABS = [
  { label: 'All Grievances', value: 'all' },
  { label: 'Open', value: 'open' },
  { label: 'Submitted', value: 'Submitted' },
  { label: 'In Investigation', value: 'under_investigation' },
  { label: 'Resolved', value: 'Resolved' },
  { label: 'Closed', value: 'Closed' },
];
const matchTab = (g, tab) =>
  tab === 'all'
    ? true
    : tab === 'open'
      ? !['Closed', 'Withdrawn'].includes(g.status)
      : tab === 'under_investigation'
        ? g.status === 'Under investigation' || g.status === 'Acknowledged'
        : g.status?.toLowerCase() === tab.toLowerCase();

export default function ComplaintsScreen() {
  const c = useColors();
  const router = useRouter();
  const [tab, setTab] = useState('all');
  const [search, setSearch] = useState('');
  const query = useQuery({ queryKey: ['complaints', 'mine'], queryFn: () => getMyGrievances() });
  const rows = (query.data ?? []).filter(
    (g) =>
      matchTab(g, tab) &&
      (!search ||
        [g.code || g.id, g.subject, g.category, g.against, g.status]
          .filter(Boolean)
          .some((v) => String(v).toLowerCase().includes(search.toLowerCase()))),
  );
  return (
    <View style={{ flex: 1 }}>
      <Header title="Raise a Grievance" />
      <QueryList
        query={{ ...query, data: query.data ? rows : undefined }}
        keyOf={(g, i) => String(g.id ?? g.code ?? i)}
        empty={
          search
            ? 'No grievances found. Try clearing your search query.'
            : 'No grievances found. You currently have no raised grievances in this category.'
        }
        header={
          <View style={{ gap: 12 }}>
            <Card>
              <Muted style={{ fontSize: 12, fontWeight: '700' }}>Confidential & Time-Bound Redressal</Muted>
              <Text style={{ color: c.text, fontSize: 18, fontWeight: '800' }}>
                Need Help or Have a Workplace Concern?
              </Text>
              <Muted style={{ fontSize: 13 }}>
                Every employee has the right to a safe, respectful, and transparent workplace. Submit concerns regarding
                harassment, salary, manager conduct, or facilities with guaranteed acknowledgment SLAs and confidential
                committee handling.
              </Muted>
              <Button title="Raise a Grievance" onPress={() => router.push('/complaints/new')} />
            </Card>
            <ChipRow value={tab} onChange={setTab} options={TABS} />
            <Field
              label="Search"
              value={search}
              onChangeText={setSearch}
              placeholder="Search reference, subject, category…"
              autoCapitalize="none"
            />
          </View>
        }
        renderItem={(g) => {
          const submitted = g.status === 'Submitted';
          const due = submitted ? g.ackDue || g.ack_due : g.resolveDue || g.resolve_due;
          const raised = g.raisedOn || g.raised_on || g.created_at || g.createdAt;
          const breached = isOverdue(g);
          return (
            <ItemCard
              title={g.subject || g.category || 'Grievance'}
              badge={<Badge label={g.status} />}
              lines={[
                [g.code || g.id, g.category].filter(Boolean).join(' · '),
                [g.severity && `Severity ${g.severity}`, raised && `Raised ${fmtDate(raised)}`]
                  .filter(Boolean)
                  .join(' · '),
                [g.committee, g.owner || g.owner_name].filter(Boolean).join(' · '),
              ]}
              onPress={() => router.push(`/complaints/${encodeURIComponent(String(g.id ?? g.code))}`)}>
              <Text style={{ color: breached ? c.danger : c.muted, fontSize: 12.5, fontWeight: breached ? '700' : '400' }}>
                {breached ? '⚠ ' : ''}
                {submitted ? 'Ack due' : 'Resolve due'}: {due || '—'}
              </Text>
            </ItemCard>
          );
        }}
      />
      <Fab onPress={() => router.push('/complaints/new')} />
    </View>
  );
}
