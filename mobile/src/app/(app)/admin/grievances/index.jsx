import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { getGrievanceStats, GRIEVANCE_STATUSES, listGrievances } from '@/api/admin/grievances';
import { CompanyScopeNotice } from '@/lib/CompanyScopeNotice';
import { COMPLAINTS } from '@/features/employees/screens';
import { useAccess } from '@/lib/access';
import { Button, Card, Field, Muted } from '@/ui/components';
import { fmtDate } from '@/ui/format';
import { Badge, Fab, Header, ItemCard, QueryList, Select } from '@/ui/kit';
import { useColors } from '@/ui/theme';
import { ExportBar } from '@/ui/ExportBar';
const severityTone = (s) => (/high|critical/i.test(s ?? '') ? 'danger' : /medium/i.test(s ?? '') ? 'warning' : 'muted');
/** The web "Grievance Redressal Report". */
function registerExport(rows) {
  const days = (g) =>
    g.resolved_on ? Math.round((+new Date(g.resolved_on) - +new Date(g.raised_on)) / 86400000) : '—';
  return {
    name: 'grievance-register',
    title: 'Grievance Redressal Report',
    subtitle: 'Grievance Redressal',
    columns: ['Ref', 'Employee', 'Dept', 'Category', 'Severity', 'Raised', 'Committee', 'Status', 'Resolved', 'Days'],
    rows: rows.map((g) => [
      g.code ?? g.id,
      g.is_anonymous ? 'Anonymous' : (g.display_name ?? g.employee),
      g.department ?? g.dept,
      g.category,
      g.severity,
      g.raised_on ?? g.raisedOn,
      g.committee,
      g.status,
      g.resolved_on ?? '—',
      days(g),
    ]),
  };
}
export default function GrievancesScreen() {
  const c = useColors();
  const router = useRouter();
  const { isOrgMode, canScreen } = useAccess();
  // Web Complaints tab: View to open it, "Raise" (log on behalf) needs Create.
  const canView = canScreen(COMPLAINTS, 'View');
  const canLog = !isOrgMode && canScreen(COMPLAINTS, 'Create');
  const [status, setStatus] = useState('all');
  const [search, setSearch] = useState('');
  const [overdue, setOverdue] = useState(false);
  const stats = useQuery({ queryKey: ['admin', 'grievances', 'stats'], queryFn: getGrievanceStats, enabled: canView });
  const list = useQuery({
    queryKey: ['admin', 'grievances', status, overdue],
    queryFn: () => listGrievances({ status, overdue }),
    enabled: canView,
  });
  const term = search.trim().toLowerCase();
  const filtered = {
    ...list,
    data: (list.data ?? []).filter(
      (g) =>
        !term ||
        [g.subject, g.code, g.employee, g.display_name, g.category].some((v) =>
          String(v ?? '')
            .toLowerCase()
            .includes(term),
        ),
    ),
  };
  const s = stats.data ?? {};
  if (!canView)
    return (
      <View style={{ flex: 1 }}>
        <Header title="Grievances" />
        <Muted style={{ padding: 16 }}>You do not have access to complaints.</Muted>
      </View>
    );
  return (
    <View style={{ flex: 1 }}>
      <Header title="Grievances" />
      <QueryList
        query={filtered}
        empty="No grievances."
        header={
          <View style={{ gap: 12, marginBottom: 4 }}>
            <CompanyScopeNotice />
            <Card style={{ flexDirection: 'row', justifyContent: 'space-around' }}>
              {[
                ['Open', s.totalOpen],
                ['SLA breached', s.slaBreached],
                ['Appeals', s.appealsCount],
                ['CSAT', s.csatRating],
              ].map(([label, value]) => (
                <View key={String(label)} style={{ alignItems: 'center' }}>
                  <Text style={{ color: c.text, fontSize: 18, fontWeight: '700' }}>{value ?? '—'}</Text>
                  <Muted style={{ fontSize: 12 }}>{label}</Muted>
                </View>
              ))}
            </Card>
            <Button
              title="Routing & SLA table"
              variant="outline"
              onPress={() => router.push('/admin/grievances/routing')}
            />
            <ExportBar formats={['pdf']} disabled={!filtered.data.length} getData={() => registerExport(filtered.data)} />
            <Select
              label="Status"
              value={status}
              onChange={setStatus}
              options={[{ label: 'All', value: 'all' }, ...GRIEVANCE_STATUSES.map((v) => ({ label: v, value: v }))]}
            />
            <Field label="Search" value={search} onChangeText={setSearch} placeholder="Subject, code, employee" />
            <Pressable onPress={() => setOverdue((v) => !v)}>
              <Text style={{ color: overdue ? c.danger : c.muted, fontWeight: '600' }}>
                {overdue ? '☑' : '☐'} Overdue only
              </Text>
            </Pressable>
          </View>
        }
        renderItem={(g) => (
          <ItemCard
            title={g.subject || g.category || 'Grievance'}
            badge={<Badge label={g.status} />}
            lines={[
              [g.code, g.category].filter(Boolean).join(' · '),
              (g.is_anonymous ?? g.anonymous)
                ? 'Anonymous'
                : [g.employee || g.display_name, g.dept || g.department].filter(Boolean).join(' · '),
              `Raised ${fmtDate(g.raisedOn ?? g.raised_on)}${(g.resolve_due ?? g.resolveDue) ? ` · Resolve by ${fmtDate(g.resolve_due ?? g.resolveDue)}` : ''}`,
            ]}
            onPress={() => router.push(`/admin/grievances/${encodeURIComponent(String(g.id ?? g.code))}`)}>
            {g.severity ? (
              <View style={{ flexDirection: 'row', marginTop: 4 }}>
                <Badge label={g.severity} tone={severityTone(g.severity)} />
              </View>
            ) : null}
          </ItemCard>
        )}
      />
      {canLog ? <Fab onPress={() => router.push('/admin/grievances/new')} /> : null}
    </View>
  );
}
